from __future__ import annotations

from itertools import combinations

from app.utils.vector_utils import cosine_similarity, l2_normalize


class SimilarityService:
    def score_new_note_against_existing(
        self,
        new_note_id: int,
        new_embedding: list[float],
        candidate_embeddings: list[tuple[int, list[float]]],
        normalize: bool = True,
    ) -> list[tuple[int, int, float]]:
        base = l2_normalize(new_embedding) if normalize else new_embedding

        results: list[tuple[int, int, float]] = []
        for other_note_id, other_embedding in candidate_embeddings:
            vec = l2_normalize(other_embedding) if normalize else other_embedding
            score = cosine_similarity(base, vec)
            results.append((new_note_id, other_note_id, score))

        results.sort(key=lambda x: x[2], reverse=True)
        return results

    def score_all_pairs(
        self,
        note_embeddings: list[tuple[int, list[float]]],
        normalize: bool = True,
    ) -> list[tuple[int, int, float]]:
        if not note_embeddings:
            return []

        prepared: list[tuple[int, list[float]]] = []
        for note_id, embedding in note_embeddings:
            prepared.append((note_id, l2_normalize(embedding) if normalize else embedding))

        results: list[tuple[int, int, float]] = []
        for (note1_id, vec1), (note2_id, vec2) in combinations(prepared, 2):
            score = cosine_similarity(vec1, vec2)
            results.append((note1_id, note2_id, score))

        results.sort(key=lambda x: x[2], reverse=True)
        return results
