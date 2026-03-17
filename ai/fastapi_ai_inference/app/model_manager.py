from __future__ import annotations

import torch
from sentence_transformers import SentenceTransformer
from transformers import AutoTokenizer, AutoModelForCausalLM
from huggingface_hub import snapshot_download
from vllm import LLM


class ModelManager:
    def __init__(self):
        self.embedding_model = None

        self.summary_tokenizer = None
        self.summary_llm = None
        self.summary_lora_local_path = None

        self.compose_tokenizer = None
        self.compose_model = None

    def load_embedding_model(self, model_name: str):
        if self.embedding_model is None:
            self.embedding_model = SentenceTransformer(model_name)
        return self.embedding_model

    def load_summary_vllm_with_lora(
        self,
        *,
        base_model_name: str,
        lora_adapter_name: str,
        gpu_memory_utilization: float = 0.60,
        max_model_len: int = 3072,
        tensor_parallel_size: int = 1,
        trust_remote_code: bool = True,
        enforce_eager: bool = True,
    ):
        if self.summary_llm is None:
            self.summary_llm = LLM(
                model=base_model_name,
                tensor_parallel_size=tensor_parallel_size,
                gpu_memory_utilization=gpu_memory_utilization,
                max_model_len=max_model_len,
                trust_remote_code=trust_remote_code,
                enforce_eager=enforce_eager,
                enable_lora=True,
                max_loras=1,
            )

        if self.summary_tokenizer is None:
            self.summary_tokenizer = AutoTokenizer.from_pretrained(
                base_model_name,
                trust_remote_code=trust_remote_code,
                use_fast=True,
            )
            if self.summary_tokenizer.pad_token is None:
                self.summary_tokenizer.pad_token = self.summary_tokenizer.eos_token

        if self.summary_lora_local_path is None:
            self.summary_lora_local_path = snapshot_download(
                repo_id=lora_adapter_name
            )

        return self.summary_tokenizer, self.summary_llm, self.summary_lora_local_path

    def load_compose_model(self, model_name: str, device: str = "cuda"):
        if self.compose_model is None or self.compose_tokenizer is None:
            self.compose_tokenizer = AutoTokenizer.from_pretrained(model_name)
            self.compose_model = AutoModelForCausalLM.from_pretrained(
                model_name,
                torch_dtype=torch.float16 if device == "cuda" else torch.float32,
                device_map="auto" if device == "cuda" else None,
            )
        return self.compose_tokenizer, self.compose_model

    @staticmethod
    def clear_cuda_cache():
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()