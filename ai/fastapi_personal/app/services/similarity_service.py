from __future__ import annotations

import math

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

    def percentile_cutoff(self, scores: list[float], keep_top_ratio: float = 0.7) -> float:
        if not scores:
            return 1.0

        sorted_scores = sorted(scores)
        drop_ratio = 1.0 - keep_top_ratio
        idx = int(drop_ratio * len(sorted_scores))

        if idx >= len(sorted_scores):
            idx = len(sorted_scores) - 1

        return sorted_scores[idx]