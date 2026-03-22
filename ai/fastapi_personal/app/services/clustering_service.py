from __future__ import annotations

from app.models.cluster import Cluster
from app.utils.vector_utils import cosine_similarity, l2_normalize


class ClusteringService:
    def assign_cluster(
        self,
        note_embedding: list[float],
        clusters: list[Cluster],
        normalize: bool = True,
    ) -> tuple[int, float]:
        if not clusters:
            raise ValueError("No clusters found")

        target = l2_normalize(note_embedding) if normalize else note_embedding

        best_cluster_id: int | None = None
        best_score = float("-inf")

        for cluster in clusters:
            centroid = cluster.centroid_vector
            centroid = l2_normalize(centroid) if normalize else centroid
            score = cosine_similarity(target, centroid)

            if score > best_score:
                best_score = score
                best_cluster_id = cluster.cluster_id

        if best_cluster_id is None:
            raise ValueError("Cluster assignment failed")

        return best_cluster_id, best_score