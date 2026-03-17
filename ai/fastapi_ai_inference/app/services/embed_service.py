from typing import Dict, Any
from app.model_manager import ModelManager


def build_embedding_text(title: str | None, content: str) -> str:
    title = (title or "").strip()
    content = content.strip()
    if title:
        return f"[제목]\n{title}\n\n[본문]\n{content}"
    return content


class EmbedService:
    def __init__(self, model_manager: ModelManager, embedding_model_name: str):
        self.model_manager = model_manager
        self.embedding_model_name = embedding_model_name

    def run(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        model = self.model_manager.load_embedding_model(self.embedding_model_name)

        title = payload.get("title")
        content = payload["content"]

        text = build_embedding_text(title, content)
        vector = model.encode(text, normalize_embeddings=True).tolist()

        # 초기 버전: 요약은 간단히 앞부분 사용. 나중에 summary service와 통합 가능
        summary = content[:300].strip()

        return {
            "summary": summary,
            "embedding": vector,
        }