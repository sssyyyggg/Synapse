from sentence_transformers import SentenceTransformer


class EmbedService:
    def __init__(self, model: SentenceTransformer):
        self.model = model

    def build_embedding_text(self, title: str | None, content: str) -> str:
        title = (title or "").strip()
        content = content.strip()
        # if title:
        #     return f"{title}\n\n{content}"
        return content

    def embed(self, *, title: str | None, content: str) -> list[float]:
        text = self.build_embedding_text(title, content)
        vec = self.model.encode(
            text,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        return vec.tolist()