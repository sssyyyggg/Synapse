from typing import Dict, Any
import torch

from app.model_manager import ModelManager


SYSTEM_PROMPT = (
    "당신은 사용자가 고른 여러 노트를 바탕으로 새로운 마크다운 문서를 합성하는 도우미입니다. "
    "입력 노트의 내용을 근거로 구조화된 결과를 작성하세요. "
    "과장하거나 없는 내용을 만들지 마세요."
)


class ComposeService:
    def __init__(self, model_manager: ModelManager, model_name: str, device: str = "cuda"):
        self.model_manager = model_manager
        self.model_name = model_name
        self.device = device

    def run(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        tokenizer, model = self.model_manager.load_compose_model(self.model_name, self.device)

        prompt = payload["prompt"]
        notes = payload.get("notes", [])

        note_blocks = []
        for idx, note in enumerate(notes, start=1):
            title = note.get("title") or f"노트 {idx}"
            content = note.get("content") or ""
            note_blocks.append(f"## 참고 노트 {idx}\n제목: {title}\n내용:\n{content}")

        joined_notes = "\n\n".join(note_blocks)

        user_prompt = f"""아래 노트들을 참고해서 사용자의 요청에 맞는 새로운 마크다운 문서를 작성하세요.

[사용자 요청]
{prompt}

[참고 노트들]
{joined_notes}

출력은 반드시 마크다운으로 작성하세요.
"""

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ]

        text = tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True
        )
        inputs = tokenizer(text, return_tensors="pt", truncation=True, max_length=4096).to(model.device)

        with torch.no_grad():
            outputs = model.generate(
                **inputs,
                max_new_tokens=512,
                do_sample=False,
                temperature=None,
                top_p=None,
                eos_token_id=tokenizer.eos_token_id,
                pad_token_id=tokenizer.eos_token_id,
            )

        generated_ids = outputs[0][inputs["input_ids"].shape[1]:]
        markdown = tokenizer.decode(generated_ids, skip_special_tokens=True).strip()

        return {
            "generated_markdown": markdown
        }