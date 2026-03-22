from __future__ import annotations

import math
from typing import Optional

import numpy as np
from sklearn.cluster import KMeans


class KMeansService:
    def choose_cluster_count(self, n_notes: int, prev_k: Optional[int] = None) -> int:
        if n_notes <= 3:
            k = 1
        elif n_notes <= 10:
            k = 2
        else:
            k = round(math.sqrt(n_notes / 2))
            k = max(2, min(k, 12))

        if prev_k is not None and abs(prev_k - k) <= 1:
            return prev_k

        return k

    def fit_kmeans(
        self,
        embeddings: list[list[float]],
        k: int,
        random_state: int = 42,
    ) -> tuple[np.ndarray, np.ndarray]:
        if not embeddings:
            raise ValueError("No embeddings provided")

        x = np.array(embeddings, dtype=np.float32)

        if len(x) < k:
            k = len(x)

        if k <= 0:
            raise ValueError("Invalid k")

        if k == 1:
            centroid = np.mean(x, axis=0, keepdims=True)
            labels = np.zeros(len(x), dtype=np.int32)
            return centroid, labels

        model = KMeans(
            n_clusters=k,
            random_state=random_state,
            n_init=10,
        )
        labels = model.fit_predict(x)
        centroids = model.cluster_centers_
        return centroids, labels