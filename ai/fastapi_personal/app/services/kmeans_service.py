from __future__ import annotations

import numpy as np
from sklearn.cluster import KMeans
import math

class KMeansService:
    def choose_cluster_count(self, n_notes: int, prev_k: int | None = None) -> int:
        if n_notes <= 1:
            return 1

        k = math.floor(math.sqrt(n_notes)) - 1
        return max(1, min(k, n_notes))

    def fit_kmeans(
        self,
        embeddings: list[list[float]],
        k: int,
        random_state: int = 42,
    ):
        if len(embeddings) == 1:
            arr = np.array(embeddings, dtype=float)
            centroids = arr.copy()
            labels = np.array([0], dtype=int)
            return centroids, labels

        arr = np.array(embeddings, dtype=float)
        model = KMeans(n_clusters=k, random_state=random_state, n_init="auto")
        labels = model.fit_predict(arr)
        return model.cluster_centers_, labels