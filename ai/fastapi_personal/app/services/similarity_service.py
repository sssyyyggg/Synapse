from __future__ import annotations

from collections import defaultdict
from itertools import combinations
from math import sqrt


class SimilarityService:
    def _dot(self, a: list[float], b: list[float]) -> float:
        return float(sum(x * y for x, y in zip(a, b)))

    def _l2_norm(self, v: list[float]) -> float:
        return float(sqrt(sum(x * x for x in v)))

    def _cosine_similarity(self, a: list[float], b: list[float]) -> float:
        denom = self._l2_norm(a) * self._l2_norm(b)
        if denom == 0:
            return 0.0
        return self._dot(a, b) / denom

    def score_all_pairs(
        self,
        note_embeddings: list[tuple[int, list[float]]],
        normalize: bool = True,
    ) -> list[tuple[int, int, float]]:
        scores: list[tuple[int, int, float]] = []

        for (note1_id, emb1), (note2_id, emb2) in combinations(note_embeddings, 2):
            score = self._cosine_similarity(emb1, emb2)
            left, right = sorted((note1_id, note2_id))
            scores.append((left, right, float(score)))

        return scores

    def score_new_note_against_existing(
        self,
        new_note_id: int,
        new_embedding: list[float],
        candidate_embeddings: list[tuple[int, list[float]]],
        normalize: bool = True,
    ) -> list[tuple[int, int, float]]:
        scores: list[tuple[int, int, float]] = []

        for note_id, emb in candidate_embeddings:
            score = self._cosine_similarity(new_embedding, emb)
            left, right = sorted((new_note_id, note_id))
            scores.append((left, right, float(score)))

        return scores

    def filter_mutual_knn_edges(
        self,
        all_scores: list[tuple[int, int, float]],
        k: int,
        floor_similarity: float,
    ) -> list[tuple[int, int, float]]:
        neighbor_map: dict[int, list[tuple[int, float]]] = defaultdict(list)

        for note1_id, note2_id, score in all_scores:
            neighbor_map[note1_id].append((note2_id, score))
            neighbor_map[note2_id].append((note1_id, score))

        topk_neighbors: dict[int, set[int]] = {}
        for note_id, neighbors in neighbor_map.items():
            sorted_neighbors = sorted(
                neighbors,
                key=lambda x: (-x[1], x[0]),
            )
            topk_neighbors[note_id] = {
                neighbor_id for neighbor_id, _ in sorted_neighbors[:k]
            }

        selected: list[tuple[int, int, float]] = []
        for note1_id, note2_id, score in all_scores:
            if score < floor_similarity:
                continue
            if (
                note2_id in topk_neighbors.get(note1_id, set())
                and note1_id in topk_neighbors.get(note2_id, set())
            ):
                selected.append((note1_id, note2_id, score))

        return selected