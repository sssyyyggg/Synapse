from __future__ import annotations

import math

from app.models.cluster import Cluster


class ClusteringService:
    def assign_cluster(
        self,
        note_embedding: list[float],
        clusters: list[Cluster],
        normalize: bool = False,
    ) -> tuple[int, float]:
        if not clusters:
            raise ValueError("No clusters found")

        best_cluster_id: int | None = None
        best_distance = float("inf")

        for cluster in clusters:
            centroid = cluster.centroid_vector
            distance = math.sqrt(
                sum((float(a) - float(b)) ** 2 for a, b in zip(note_embedding, centroid))
            )

            if distance < best_distance:
                best_distance = distance
                best_cluster_id = cluster.cluster_id

        if best_cluster_id is None:
            raise ValueError("Cluster assignment failed")

        return best_cluster_id, best_distance