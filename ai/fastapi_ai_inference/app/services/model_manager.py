from __future__ import annotations

import torch
from huggingface_hub import snapshot_download
from sentence_transformers import SentenceTransformer
from transformers import AutoTokenizer
from vllm import LLM


class ModelManager:
    def __init__(self):
        self.embedding_model = None
        self.summary_tokenizer = None
        self.summary_llm = None
        self.summary_lora_local_path = None

    def load_embedding_model(self, model_name: str, device: str = "cuda"):
        if self.embedding_model is None:
            self.embedding_model = SentenceTransformer(model_name, device=device)
        return self.embedding_model

    def load_summary_vllm_with_lora(
        self,
        *,
        base_model_name: str,
        lora_adapter_name: str,
        gpu_memory_utilization: float,
        max_model_len: int,
        trust_remote_code: bool = True,
        dtype: str = None,
        quantization: str = None,
    ):
        if self.summary_llm is None:
            self.summary_llm = LLM(
                model=base_model_name,
                trust_remote_code=trust_remote_code,
                gpu_memory_utilization=gpu_memory_utilization,
                max_model_len=max_model_len,
                tensor_parallel_size=1,
                enforce_eager=True,
                enable_lora=True,
                max_loras=1,
                dtype=dtype,
                quantization=quantization,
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

    @staticmethod
    def clear_cuda_cache():
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()