from typing import Dict, Any, List
from transformers import PreTrainedTokenizerBase
from vllm import SamplingParams
from vllm.lora.request import LoRARequest

from app.services.model_manager import ModelManager


SYSTEM_PROMPT = (
    """
        당신은 한국어 문서 요약 전문가다. 
        입력 문서의 핵심 사실만 유지하여 간결하고 자연스러운 한국어 요약을 작성하라.
        입력문서에 없는 내용을 추가하지 말고, 기사체 복사,붙여넣기처럼 쓰지 말고 자연스럽게 정리하라.
        입력 문서가 4문장 이상인 경우에만 요약문을 작성하라. 4문장 미만이면 입력 문서를 그대로 출력하라.
    """
)

def truncate_text(text: str | None, max_len: int, suffix: str = "...") -> str:
    if text is None:
        return ""
    text = str(text)

    if max_len < 0:
        raise ValueError("max_len must be >= 0")

    if len(text) <= max_len:
        return text

    if max_len <= len(suffix):
        return suffix[:max_len]

    return text[: max_len - len(suffix)] + suffix


class SummaryService:
    def __init__(
        self,
        model_manager: ModelManager,
        *,
        base_model_name: str,
        lora_adapter_name: str,
        gpu_memory_utilization: float,
        max_model_len: int,
        max_tokens: int,
        temperature: float,
        top_p: float,
        dtype: str,
        quantization: str,
    ):
        self.model_manager = model_manager
        self.base_model_name = base_model_name
        self.lora_adapter_name = lora_adapter_name
        self.gpu_memory_utilization = gpu_memory_utilization
        self.max_model_len = max_model_len
        self.max_tokens = max_tokens
        self.temperature = temperature
        self.top_p = top_p
        self.dtype = dtype
        self.quantization = quantization
    def _build_messages(self, title: str | None, content: str) -> List[Dict[str, str]]:
        title = (title or "").strip()
        content = content.strip()

        user_prompt = f"""1. 다음 제목과 본문을 바탕으로 핵심 내용을 2~4문장으로 요약하라.
            2. 중요한 인물, 기관, 수치, 일정, 결과가 있으면 유지하라.
            3. 불필요한 수식어는 줄이고, 기사체 복사,붙여넣기처럼 쓰지 말고 자연스럽게 정리하라.
            4. 메타정보는 입력하지 않고 요약문만 출력한다. ex) 다음은 요약된 문장입니다~, [요약], summary: 등 삭제
            5. 본문이 4문장 이상인 경우만 요약문을 작성한다. 4문장 미만이면 본문만 그대로 출력한다.
 
            [제목]
            {title}

            [본문]
            {content}
            """
        return [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ]

    def _build_prompt(
        self,
        tokenizer: PreTrainedTokenizerBase,
        *,
        title: str | None,
        content: str,
    ) -> str:
        messages = self._build_messages(title, content)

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

    def summarize(self, *, title: str | None, content: str) -> str:
        tokenizer, llm, lora_local_path = self.model_manager.load_summary_vllm_with_lora(
            base_model_name=self.base_model_name,
            lora_adapter_name=self.lora_adapter_name,
            gpu_memory_utilization=self.gpu_memory_utilization,
            max_model_len=self.max_model_len,
            dtype=self.dtype,
            quantization=self.quantization,
        )
        
        content = truncate_text(content, max_len=self.max_model_len*2)
        prompt = self._build_prompt(tokenizer, title=title, content=content)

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
            sampling_params=sampling_params,
            lora_request=lora_request,
        )
        return outputs[0].outputs[0].text.strip()