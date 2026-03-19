from typing import Dict, Any, List
from transformers import PreTrainedTokenizerBase
from vllm import SamplingParams
from vllm.lora.request import LoRARequest

from app.model_manager import ModelManager


SYSTEM_PROMPT = (
    "당신은 한국어 노트 요약 모델입니다. "
    "입력 내용의 핵심만 간결하고 명확하게 정리하세요. "
    "없는 사실을 만들지 말고, 입력에 근거한 내용만 요약하세요."
)


class SummaryService:
    def __init__(
        self,
        model_manager: ModelManager,
        *,
        base_model_name: str,
        lora_adapter_name: str,
        gpu_memory_utilization: float = 0.60,
        max_model_len: int = 3072,
        max_tokens: int = 160,
        temperature: float = 0.0,
        top_p: float = 1.0,
    ):
        self.model_manager = model_manager
        self.base_model_name = base_model_name
        self.lora_adapter_name = lora_adapter_name
        self.gpu_memory_utilization = gpu_memory_utilization
        self.max_model_len = max_model_len
        self.max_tokens = max_tokens
        self.temperature = temperature
        self.top_p = top_p

    def _build_messages(self, payload: Dict[str, Any]) -> List[Dict[str, str]]:
        title = (payload.get("title") or "").strip()
        content = payload["content"].strip()

        user_prompt = f"""[제목]
{title}

[본문]
{content}

위 내용을 3~6문장 정도의 한국어 요약으로 작성하세요.
핵심 사실 위주로 정리하고, 추측은 하지 마세요.
"""

        return [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ]

    def _build_prompt(self, tokenizer: PreTrainedTokenizerBase, payload: Dict[str, Any]) -> str:
        messages = self._build_messages(payload)

        if getattr(tokenizer, "chat_template", None):
            return tokenizer.apply_chat_template(
                messages,
                tokenize=False,
                add_generation_prompt=True,
            )

        prompt_parts = []
        for msg in messages:
            role = msg["role"].upper()
            prompt_parts.append(f"[{role}]\n{msg['content']}")
        prompt_parts.append("[ASSISTANT]\n")
        return "\n\n".join(prompt_parts)

    def run(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        tokenizer, llm, lora_local_path = self.model_manager.load_summary_vllm_with_lora(
            base_model_name=self.base_model_name,
            lora_adapter_name=self.lora_adapter_name,
            gpu_memory_utilization=self.gpu_memory_utilization,
            max_model_len=self.max_model_len,
            tensor_parallel_size=1,
            trust_remote_code=True,
            enforce_eager=True,
        )

        prompt = self._build_prompt(tokenizer, payload)

        sampling_params = SamplingParams(
            max_tokens=self.max_tokens,
            temperature=self.temperature,
            top_p=self.top_p,
        )

        lora_request = LoRARequest(
            lora_name="summary-kd-adapter",
            lora_int_id=1,
            lora_path=lora_local_path,
        )

        outputs = llm.generate(
            [prompt],
            sampling_params,
            lora_request=lora_request,
        )
        summary = outputs[0].outputs[0].text.strip()

        return {
            "summary": summary
        }