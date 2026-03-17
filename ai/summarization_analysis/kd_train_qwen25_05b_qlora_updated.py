#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Qwen2.5-0.5B-Instruct QLoRA knowledge distillation training script.

What this script does
- Loads a dataset file (csv / parquet / json / jsonl)
- Splits valid set with stratified_sample_evenly() using (dataset, from, category)
- Trains Qwen2.5-0.5B-Instruct with QLoRA
- Saves trainer checkpoints every epoch
- Runs generation-based validation every epoch
- Computes ROUGE / BLEU / BERTScore every epoch
- Saves the best adapter by ROUGE-L

Recommended usage
python kd_train_qwen25_05b_qlora.py \
  --data_path /path/to/data.csv \
  --output_dir ./outputs/qwen25_05b_kd_run1

Notes
- Update build_user_prompt() / SYSTEM_PROMPT if you later finalize the exact KD prompt rules.
- The dataset is expected to have at least: title, content, summary.
- For stratified split, the columns dataset, from, category are used if present.
"""

from __future__ import annotations

import os
import gc
import re
import json
import math
import random
import argparse
from pathlib import Path
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
import torch
from torch.utils.data import Dataset

import evaluate
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    Trainer,
    TrainingArguments,
    TrainerCallback,
    set_seed,
)
from peft import (
    LoraConfig,
    get_peft_model,
    prepare_model_for_kbit_training,
)


# =========================
# Default prompts
# =========================
SYSTEM_PROMPT = (
    "당신은 한국어 문서 요약 전문가다."
    "입력 문서의 핵심 사실만 유지하여 간결하고 자연스러운 한국어 요약을 작성하라."
)


def build_user_prompt(row: Dict[str, Any]) -> str:
    """
    You can freely revise this later when your KD prompt rules are finalized.
    """
    title = str(row.get("title", "") or "").strip()
    content = str(row.get("content", "") or "").strip()
    category = str(row.get("category", "") or "").strip()
    parts = [
        ("다음 제목과 본문을 바탕으로 핵심 내용을 2~6문장으로 요약하라."
        "중요한 인물, 기관, 수치, 일정, 결과가 있으면 유지하라."
        "불필요한 수식어는 줄이고, 기사체 복사,붙여넣기처럼 쓰지 말고 자연스럽게 정리하라."
        "메타정보는 입력하지 않고 요약문만 출력한다. ex) 다음은 요약된 문장입니다~, [요약], summary: 등")
    ]
    # if category:
    #     parts.append(f"[카테고리]\n{category}")
    if title:
        parts.append(f"[제목]\n{title}")
    parts.append(f"[본문]\n{content}")
    return "\n\n".join(parts)


# =========================
# Utilities
# =========================
def seed_everything(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    set_seed(seed)


def ensure_dir(path: str | Path) -> Path:
    path = Path(path)
    path.mkdir(parents=True, exist_ok=True)
    return path


def save_json(obj: Dict[str, Any], path: str | Path) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)


def append_jsonl(obj: Dict[str, Any], path: str | Path) -> None:
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(obj, ensure_ascii=False) + "\n")


# =========================
# Data split
# =========================
def stratified_sample_evenly(df: pd.DataFrame, target_n: int, random_state: int = 42) -> pd.DataFrame:
    """
    (dataset, from, category) 조합이 최대한 고르게 들어가도록 샘플링.
    각 조합을 하나의 그룹으로 보고 최대한 균등 배정한다.
    """
    group_cols = ["dataset", "from", "category"]

    # 없는 컬럼이 있으면 있는 컬럼만 사용
    group_cols = [c for c in group_cols if c in df.columns]
    if not group_cols:
        if target_n >= len(df):
            return df.sample(frac=1, random_state=random_state).reset_index(drop=True)
        return df.sample(n=target_n, random_state=random_state).reset_index(drop=True)

    counts = (
        df.groupby(group_cols, dropna=False)
        .size()
        .reset_index(name="group_count")
        .sort_values(group_cols)
        .reset_index(drop=True)
    )

    num_groups = len(counts)
    if num_groups == 0:
        return df.iloc[0:0].copy()

    if target_n >= len(df):
        return df.sample(frac=1, random_state=random_state).reset_index(drop=True)

    if num_groups >= target_n:
        selected_groups = counts.sample(n=target_n, random_state=random_state)
        merged = df.merge(selected_groups[group_cols], on=group_cols, how="inner")
        sampled = (
            merged.groupby(group_cols, group_keys=False)
            .apply(lambda x: x.sample(n=1, random_state=random_state), include_groups=False)
            .reset_index(drop=True)
        )
        return sampled.sample(frac=1, random_state=random_state).reset_index(drop=True)

    counts["alloc"] = 1
    remaining = target_n - num_groups

    counts["extra_capacity"] = counts["group_count"] - 1
    total_extra_capacity = counts["extra_capacity"].sum()

    if remaining > 0 and total_extra_capacity > 0:
        counts["extra_ratio"] = counts["extra_capacity"] / total_extra_capacity
        counts["extra_alloc_float"] = counts["extra_ratio"] * remaining
        counts["extra_alloc"] = counts["extra_alloc_float"].apply(math.floor)

        counts["alloc"] += counts["extra_alloc"]
        assigned = counts["extra_alloc"].sum()
        leftover = remaining - assigned

        if leftover > 0:
            counts["fraction"] = counts["extra_alloc_float"] - counts["extra_alloc"]
            counts = counts.sort_values(
                by=["fraction", "extra_capacity"], ascending=[False, False]
            ).reset_index(drop=True)

            for i in range(len(counts)):
                if leftover == 0:
                    break
                if counts.loc[i, "alloc"] < counts.loc[i, "group_count"]:
                    counts.loc[i, "alloc"] += 1
                    leftover -= 1

            counts = counts.sort_values(group_cols).reset_index(drop=True)

    sampled_parts = []
    for _, row in counts.iterrows():
        mask = np.ones(len(df), dtype=bool)
        for c in group_cols:
            mask &= (df[c] == row[c]).fillna(False).to_numpy() if df[c].notna().any() else (df[c] == row[c]).to_numpy()
        group_df = df[mask]
        n = int(row["alloc"])
        sampled_group = group_df.sample(n=n, random_state=random_state)
        sampled_parts.append(sampled_group)

    sampled_df = pd.concat(sampled_parts, axis=0).reset_index(drop=True)

    if len(sampled_df) > target_n:
        sampled_df = sampled_df.sample(n=target_n, random_state=random_state).reset_index(drop=True)
    elif len(sampled_df) < target_n:
        need = target_n - len(sampled_df)
        sampled_ids = set(sampled_df["sample_id"].tolist()) if "sample_id" in sampled_df.columns else set()
        if sampled_ids:
            remain_df = df[~df["sample_id"].isin(sampled_ids)].copy()
        else:
            remain_df = df.copy()
        if len(remain_df) >= need:
            extra_df = remain_df.sample(n=need, random_state=random_state)
            sampled_df = pd.concat([sampled_df, extra_df], axis=0).reset_index(drop=True)

    return sampled_df.sample(frac=1, random_state=random_state).reset_index(drop=True)


# =========================
# Data loading
# =========================
def load_table(path: str | Path) -> pd.DataFrame:
    path = str(path)
    suffix = Path(path).suffix.lower()
    if suffix == ".csv":
        return pd.read_csv(path)
    if suffix == ".parquet":
        return pd.read_parquet(path)
    if suffix == ".json":
        return pd.read_json(path)
    if suffix == ".jsonl":
        return pd.read_json(path, lines=True)
    raise ValueError(f"Unsupported file extension: {suffix}")


# =========================
# Dataset / collator
# =========================
class TrainDataset(Dataset):
    def __init__(
        self,
        df: pd.DataFrame,
        tokenizer,
        max_length: int,
    ):
        self.df = df.reset_index(drop=True)
        self.tokenizer = tokenizer
        self.max_length = max_length

    def __len__(self) -> int:
        return len(self.df)

    def __getitem__(self, idx: int) -> Dict[str, Any]:
        row = self.df.iloc[idx].to_dict()
        prompt = self._build_prompt(row)
        target = str(row["summary"] or "").strip()

        prompt_ids = self.tokenizer(
            prompt,
            add_special_tokens=False,
            truncation=True,
            max_length=max(16, self.max_length // 2),
        )["input_ids"]

        target_ids = self.tokenizer(
            target,
            add_special_tokens=False,
            truncation=True,
            max_length=self.max_length - len(prompt_ids) - 1,
        )["input_ids"]

        input_ids = prompt_ids + target_ids + [self.tokenizer.eos_token_id]
        input_ids = input_ids[: self.max_length]
        attention_mask = [1] * len(input_ids)

        labels = [-100] * len(prompt_ids) + target_ids + [self.tokenizer.eos_token_id]
        labels = labels[: self.max_length]

        return {
            "input_ids": input_ids,
            "attention_mask": attention_mask,
            "labels": labels,
        }

    def _build_prompt(self, row: Dict[str, Any]) -> str:
        user_prompt = build_user_prompt(row)
        if hasattr(self.tokenizer, "apply_chat_template") and self.tokenizer.chat_template:
            messages = [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ]
            prompt = self.tokenizer.apply_chat_template(
                messages,
                tokenize=False,
                add_generation_prompt=True,
            )
            return prompt

        return f"<system>\n{SYSTEM_PROMPT}\n</system>\n<user>\n{user_prompt}\n</user>\n<assistant>\n"


@dataclass
class CausalLMCollator:
    tokenizer: Any
    pad_to_multiple_of: Optional[int] = 8

    def __call__(self, features: List[Dict[str, Any]]) -> Dict[str, torch.Tensor]:
        # tokenizer.pad() cannot safely pad labels for causal LM because labels
        # contain -100 masking values and variable-length sequences. We therefore
        # pad inputs with tokenizer.pad() and pad labels manually with -100.
        label_features = [{"input_ids": f["labels"]} for f in features]
        padded_labels = self.tokenizer.pad(
            label_features,
            padding=True,
            pad_to_multiple_of=self.pad_to_multiple_of,
            return_tensors="pt",
        )["input_ids"]
        padded_labels = padded_labels.masked_fill(
            padded_labels == self.tokenizer.pad_token_id,
            -100,
        )

        input_features = [
            {
                "input_ids": f["input_ids"],
                "attention_mask": f["attention_mask"],
            }
            for f in features
        ]
        batch = self.tokenizer.pad(
            input_features,
            padding=True,
            pad_to_multiple_of=self.pad_to_multiple_of,
            return_tensors="pt",
        )
        batch["labels"] = padded_labels
        return batch


# =========================
# Validation generation + metrics
# =========================
def normalize_text(text: str) -> str:
    text = str(text or "")
    text = re.sub(r"\s+", " ", text).strip()
    return text


class GenerationEvaluator:
    def __init__(
        self,
        model,
        tokenizer,
        eval_df: pd.DataFrame,
        output_dir: Path,
        max_new_tokens: int = 768,
        per_device_eval_batch_size: int = 4,
        bertscore_lang: str = "ko",
        eval_sample_limit: Optional[int] = None,
    ):
        self.model = model
        self.tokenizer = tokenizer
        self.eval_df = eval_df.reset_index(drop=True)
        self.output_dir = output_dir
        self.max_new_tokens = max_new_tokens
        self.per_device_eval_batch_size = per_device_eval_batch_size
        self.bertscore_lang = bertscore_lang
        self.eval_sample_limit = eval_sample_limit

        self.metrics_dir = ensure_dir(output_dir / "metrics")
        self.best_dir = ensure_dir(output_dir / "best_adapter")
        self.history_path = self.metrics_dir / "eval_history.jsonl"

        self.rouge = evaluate.load("rouge")
        self.sacrebleu = evaluate.load("sacrebleu")
        self.bertscore = evaluate.load("bertscore")

        self.best_rougeL = -float("inf")
        self.best_epoch = -1

    def _build_prompt(self, row: Dict[str, Any]) -> str:
        user_prompt = build_user_prompt(row)
        if hasattr(self.tokenizer, "apply_chat_template") and self.tokenizer.chat_template:
            messages = [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ]
            prompt = self.tokenizer.apply_chat_template(
                messages,
                tokenize=False,
                add_generation_prompt=True,
            )
            return prompt
        return f"<system>\n{SYSTEM_PROMPT}\n</system>\n<user>\n{user_prompt}\n</user>\n<assistant>\n"

    @torch.no_grad()
    def evaluate_epoch(self, epoch: int, global_step: int) -> Dict[str, float]:
        was_training = self.model.training
        self.model.eval()

        eval_df = self.eval_df
        if self.eval_sample_limit is not None and self.eval_sample_limit < len(eval_df):
            eval_df = eval_df.iloc[: self.eval_sample_limit].copy()

        prompts = [self._build_prompt(row) for row in eval_df.to_dict("records")]
        refs = [normalize_text(x) for x in eval_df["summary"].tolist()]
        preds: List[str] = []

        device = next(self.model.parameters()).device
        bs = self.per_device_eval_batch_size

        for start in range(0, len(prompts), bs):
            old_padding_side = self.tokenizer.padding_side
            self.tokenizer.padding_side = "left"
            batch_prompts = prompts[start : start + bs]
            enc = self.tokenizer(
                batch_prompts,
                return_tensors="pt",
                padding=True,
                truncation=True,
                max_length=min(getattr(self.tokenizer, "model_max_length", 2048), 2048),
            )
            enc = {k: v.to(device) for k, v in enc.items()}

            gen_ids = self.model.generate(
                **enc,
                max_new_tokens=self.max_new_tokens,
                do_sample=False,
                temperature=None,
                top_p=None,
                eos_token_id=self.tokenizer.eos_token_id,
                pad_token_id=self.tokenizer.pad_token_id,
            )
            
            input_len = enc["input_ids"].shape[1]
            new_tokens = gen_ids[:, input_len:]
            decoded = self.tokenizer.batch_decode(new_tokens, skip_special_tokens=True)
            self.tokenizer.padding_side = old_padding_side
            preds.extend([normalize_text(x) for x in decoded])

        rouge_scores = self.rouge.compute(predictions=preds, references=refs, use_stemmer=False)
        bleu_score = self.sacrebleu.compute(predictions=preds, references=[[r] for r in refs])

        empty_pred_count = sum(1 for p in preds if normalize_text(p) == "")
        empty_ref_count = sum(1 for r in refs if normalize_text(r) == "")
        valid_pairs = [
            (p, r)
            for p, r in zip(preds, refs)
            if normalize_text(p) != "" and normalize_text(r) != ""
        ]

        if valid_pairs:
            bert_preds = [p for p, _ in valid_pairs]
            bert_refs = [r for _, r in valid_pairs]
            bert_scores = self.bertscore.compute(
                predictions=bert_preds,
                references=bert_refs,
                lang=self.bertscore_lang,
                verbose=False,
            )

            precision_scores = list(bert_scores["precision"]) + [0.0] * (len(preds) - len(valid_pairs))
            recall_scores = list(bert_scores["recall"]) + [0.0] * (len(preds) - len(valid_pairs))
            f1_scores = list(bert_scores["f1"]) + [0.0] * (len(preds) - len(valid_pairs))
        else:
            precision_scores = [0.0] * len(preds)
            recall_scores = [0.0] * len(preds)
            f1_scores = [0.0] * len(preds)

        metrics = {
            "epoch": float(epoch),
            "global_step": float(global_step),
            "rouge1": float(rouge_scores["rouge1"]),
            "rouge2": float(rouge_scores["rouge2"]),
            "rougeL": float(rouge_scores["rougeL"]),
            "rougeLsum": float(rouge_scores["rougeLsum"]),
            "bleu": float(bleu_score["score"]),
            "bertscore_precision": float(np.mean(precision_scores)),
            "bertscore_recall": float(np.mean(recall_scores)),
            "bertscore_f1": float(np.mean(f1_scores)),
            "empty_prediction_count": float(empty_pred_count),
            "empty_reference_count": float(empty_ref_count),
        }

        pred_df = eval_df.copy()
        pred_df["summary"] = refs
        pred_df["prediction"] = preds
        pred_df.to_csv(self.metrics_dir / f"predictions_epoch_{epoch}.csv", index=False, encoding="utf-8-sig")
        append_jsonl(metrics, self.history_path)

        if metrics["rougeL"] > self.best_rougeL:
            self.best_rougeL = metrics["rougeL"]
            self.best_epoch = int(epoch)
            self.model.save_pretrained(self.best_dir)
            self.tokenizer.save_pretrained(self.best_dir)
            save_json(
                {
                    "best_epoch": self.best_epoch,
                    "best_rougeL": self.best_rougeL,
                    "selection_metric": "rougeL",
                    "global_step": global_step,
                },
                self.best_dir / "best_info.json",
            )

        print(
            f"[Eval][Epoch {epoch}] "
            f"ROUGE-L={metrics['rougeL']:.6f} | "
            f"ROUGE-1={metrics['rouge1']:.6f} | "
            f"ROUGE-2={metrics['rouge2']:.6f} | "
            f"BLEU={metrics['bleu']:.4f} | "
            f"BERTScore-F1={metrics['bertscore_f1']:.6f}"
        )

        if was_training:
            self.model.train()

        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

        return metrics


class EvalAtEpochEndCallback(TrainerCallback):
    def __init__(self, evaluator: GenerationEvaluator):
        self.evaluator = evaluator

    def on_epoch_end(self, args, state, control, model=None, tokenizer=None, processing_class=None, **kwargs):
        epoch = int(round(state.epoch)) if state.epoch is not None else 0
        self.evaluator.model = model
        active_tokenizer = tokenizer if tokenizer is not None else processing_class
        if active_tokenizer is not None:
            self.evaluator.tokenizer = active_tokenizer
        if self.evaluator.tokenizer is None:
            raise RuntimeError("Evaluator tokenizer is None. Pass tokenizer/processing_class when creating Trainer.")
        self.evaluator.evaluate_epoch(epoch=epoch, global_step=state.global_step)
        return control


# =========================
# Main
# =========================
def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data_path", type=str, required=True, help="Path to csv/parquet/json/jsonl")
    parser.add_argument("--output_dir", type=str, required=True)
    parser.add_argument("--model_name", type=str, default="Qwen/Qwen2.5-0.5B-Instruct")
    parser.add_argument("--valid_size", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--num_train_epochs", type=int, default=4)
    parser.add_argument("--learning_rate", type=float, default=2e-4)
    parser.add_argument("--weight_decay", type=float, default=0.0)
    parser.add_argument("--warmup_ratio", type=float, default=0.03)
    parser.add_argument("--lr_scheduler_type", type=str, default="cosine")
    parser.add_argument("--max_length", type=int, default=2048)
    parser.add_argument("--max_new_tokens", type=int, default=768)
    parser.add_argument("--per_device_train_batch_size", type=int, default=1)
    parser.add_argument("--gradient_accumulation_steps", type=int, default=4)
    parser.add_argument("--logging_steps", type=int, default=20)
    parser.add_argument("--save_total_limit", type=int, default=5)
    parser.add_argument("--lora_r", type=int, default=16)
    parser.add_argument("--lora_alpha", type=int, default=32)
    parser.add_argument("--lora_dropout", type=float, default=0.05)
    parser.add_argument("--eval_batch_size", type=int, default=4)
    parser.add_argument("--eval_sample_limit", type=int, default=None)
    parser.add_argument("--bertscore_lang", type=str, default="ko")
    parser.add_argument("--bf16", action="store_true")
    parser.add_argument("--fp16", action="store_true")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    seed_everything(args.seed)

    output_dir = ensure_dir(args.output_dir)
    ensure_dir(output_dir / "metrics")
    ensure_dir(output_dir / "splits")

    df = load_table(args.data_path).copy()
    required_cols = ["title", "content", "summary"]
    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {missing}")

    df = df.reset_index(drop=True)
    raw_total_rows = int(len(df))
    df["title"] = df["title"].fillna("")
    df["content"] = df["content"].fillna("")
    summary_na_count = int(df["summary"].isna().sum())
    df["summary"] = df["summary"].fillna("").astype(str)
    empty_summary_mask = df["summary"].str.strip().eq("")
    empty_summary_count = int(empty_summary_mask.sum())
    if empty_summary_count > 0:
        df = df.loc[~empty_summary_mask].copy().reset_index(drop=True)

    df["sample_id"] = np.arange(len(df))

    valid_df = stratified_sample_evenly(df, target_n=args.valid_size, random_state=args.seed)
    train_df = df[~df["sample_id"].isin(valid_df["sample_id"])].copy().reset_index(drop=True)
    valid_df = valid_df.reset_index(drop=True)

    train_df.to_csv(output_dir / "splits" / "train.csv", index=False, encoding="utf-8-sig")
    valid_df.to_csv(output_dir / "splits" / "valid.csv", index=False, encoding="utf-8-sig")

    split_info = {
        "raw_total_rows": raw_total_rows,
        "total_rows_after_summary_filter": int(len(df)),
        "dropped_summary_na_rows": summary_na_count,
        "dropped_empty_summary_rows": empty_summary_count,
        "train_rows": int(len(train_df)),
        "valid_rows": int(len(valid_df)),
        "valid_size_requested": int(args.valid_size),
        "seed": int(args.seed),
    }
    save_json(split_info, output_dir / "splits" / "split_info.json")
    print(f"Filtered empty/NaN summary rows: dropped={empty_summary_count} (including NaN={summary_na_count})")
    print(f"Split done: train={len(train_df)}, valid={len(valid_df)}")

    tokenizer = AutoTokenizer.from_pretrained(args.model_name, use_fast=True, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    compute_dtype = torch.bfloat16 if args.bf16 else torch.float16
    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )

    model = AutoModelForCausalLM.from_pretrained(
        args.model_name,
        quantization_config=bnb_config,
        device_map="auto",
        trust_remote_code=True,
    )
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(model)

    lora_config = LoraConfig(
        r=args.lora_r,
        lora_alpha=args.lora_alpha,
        lora_dropout=args.lora_dropout,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=[
            "q_proj",
            "k_proj",
            "v_proj",
            "o_proj",
            "up_proj",
            "gate_proj",
            "down_proj",
        ],
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    train_dataset = TrainDataset(train_df, tokenizer=tokenizer, max_length=args.max_length)
    collator = CausalLMCollator(tokenizer=tokenizer)

    training_args = TrainingArguments(
        output_dir=str(output_dir),
        num_train_epochs=args.num_train_epochs,
        per_device_train_batch_size=args.per_device_train_batch_size,
        gradient_accumulation_steps=args.gradient_accumulation_steps,
        learning_rate=args.learning_rate,
        weight_decay=args.weight_decay,
        warmup_ratio=args.warmup_ratio,
        lr_scheduler_type=args.lr_scheduler_type,
        logging_steps=args.logging_steps,
        save_strategy="epoch",
        eval_strategy="no",
        save_total_limit=args.save_total_limit,
        bf16=args.bf16,
        fp16=args.fp16,
        report_to="none",
        remove_unused_columns=False,
        dataloader_num_workers=0,
        save_safetensors=True,
        optim="paged_adamw_8bit",
    )

    evaluator = GenerationEvaluator(
        model=model,
        tokenizer=tokenizer,
        eval_df=valid_df,
        output_dir=output_dir,
        max_new_tokens=args.max_new_tokens,
        per_device_eval_batch_size=args.eval_batch_size,
        bertscore_lang=args.bertscore_lang,
        eval_sample_limit=args.eval_sample_limit,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        data_collator=collator,
        processing_class=tokenizer,
        callbacks=[EvalAtEpochEndCallback(evaluator)],
    )

    save_json(vars(args), output_dir / "run_config.json")
    trainer.train()

    # Final save (current model)
    final_dir = ensure_dir(output_dir / "final_adapter")
    trainer.model.save_pretrained(final_dir)
    tokenizer.save_pretrained(final_dir)

    # Final summary
    summary = {
        "best_epoch": evaluator.best_epoch,
        "best_rougeL": evaluator.best_rougeL,
        "best_model_dir": str(output_dir / "best_adapter"),
        "final_model_dir": str(final_dir),
        "selection_metric": "rougeL",
    }
    save_json(summary, output_dir / "training_summary.json")

    print("Training finished.")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
