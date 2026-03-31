from __future__ import annotations

from datetime import datetime

from sqlalchemy.orm import Session

from app.repositories.batch_repository import BatchRepository
from app.repositories.clustering_repository import ClusteringRepository
from app.repositories.edge_repository import EdgeRepository
from app.repositories.note_repository import NoteRepository
from app.schemas.events import EmbeddingGeneratedEvent
from app.services.clustering_service import ClusteringService
from app.services.kmeans_service import KMeansService
from app.services.similarity_service import SimilarityService
from app.services.user_private_threshold_service import UserPrivateThresholdService

from app.core.timing import log_execution_time, timed_block

class PersonalAnalysisService:
    def __init__(self) -> None:
        self.note_repo = NoteRepository()
        self.batch_repo = BatchRepository()
        self.clustering_repo = ClusteringRepository()
        self.edge_repo = EdgeRepository()
        self.clustering_service = ClusteringService()
        self.kmeans_service = KMeansService()
        self.similarity_service = SimilarityService()
        self.user_threshold_service = UserPrivateThresholdService()

    def _validate_embedding(self, embedding: list[float], note_id: int) -> None:
        if not isinstance(embedding, list):
            raise ValueError(f"invalid embedding type for note_id={note_id}")
        if len(embedding) == 0:
            raise ValueError(f"empty embedding for note_id={note_id}")
        for x in embedding:
            if not isinstance(x, (int, float)):
                raise ValueError(f"non-numeric embedding value for note_id={note_id}")

    def _create_initial_clustering_session(self, db: Session, user_id: int) -> int | None:
        note_embeddings = self.batch_repo.get_user_note_embeddings(db, user_id)
        if len(note_embeddings) < 1:
            return None

        note_ids = [note_id for note_id, _ in note_embeddings]
        embeddings = [embedding for _, embedding in note_embeddings]

        k = self.kmeans_service.choose_cluster_count(
            n_notes=len(embeddings),
            prev_k=None,
        )

        centroids, labels = self.kmeans_service.fit_kmeans(
            embeddings=embeddings,
            k=k,
            random_state=42,
        )

        self.batch_repo.deactivate_existing_sessions(db, user_id)
        new_session = self.batch_repo.create_clustering_session(db, user_id)

        created_clusters = self.batch_repo.create_clusters(
            db=db,
            session_id=new_session.session_id,
            centroids=centroids.tolist(),
        )

        cluster_idx_to_id = {
            cluster.cluster_idx: cluster.cluster_id
            for cluster in created_clusters
        }

        self.clustering_repo.delete_user_note_cluster_mappings(db, user_id)

        for note_id, label in zip(note_ids, labels):
            cluster_id = cluster_idx_to_id[int(label)]
            self.clustering_repo.upsert_note_cluster_mapping(
                db=db,
                note_id=note_id,
                cluster_id=cluster_id,
                active_session_id=new_session.session_id,
            )

        return new_session.session_id

    def _recluster_user(
        self,
        db: Session,
        user_id: int,
        prev_k: int | None = None,
    ) -> int | None:
        note_embeddings = self.batch_repo.get_user_note_embeddings(db, user_id)
        if len(note_embeddings) < 1:
            return None

        note_ids = [note_id for note_id, _ in note_embeddings]
        embeddings = [embedding for _, embedding in note_embeddings]

        k = self.kmeans_service.choose_cluster_count(
            n_notes=len(embeddings),
            prev_k=prev_k,
        )

        centroids, labels = self.kmeans_service.fit_kmeans(
            embeddings=embeddings,
            k=k,
            random_state=42,
        )

        self.batch_repo.deactivate_existing_sessions(db, user_id)
        new_session = self.batch_repo.create_clustering_session(db, user_id)

        created_clusters = self.batch_repo.create_clusters(
            db=db,
            session_id=new_session.session_id,
            centroids=centroids.tolist(),
        )

        cluster_idx_to_id = {
            cluster.cluster_idx: cluster.cluster_id
            for cluster in created_clusters
        }

        self.clustering_repo.delete_user_note_cluster_mappings(db, user_id)

        for note_id, label in zip(note_ids, labels):
            cluster_id = cluster_idx_to_id[int(label)]
            self.clustering_repo.upsert_note_cluster_mapping(
                db=db,
                note_id=note_id,
                cluster_id=cluster_id,
                active_session_id=new_session.session_id,
            )

        return new_session.session_id

    @log_execution_time("PersonalAnalysisService.process_embedding_generated")
    def process_embedding_generated(self, db: Session, event: EmbeddingGeneratedEvent) -> dict:
        note = self.note_repo.get_note_by_id(db, event.note_id)
        if note is None:
            raise ValueError(f"Note not found: {event.note_id}")

        if note.user_id != event.user_id:
            raise ValueError(
                f"user_id mismatch: note.user_id={note.user_id}, event.user_id={event.user_id}"
            )

        embedding_row = self.note_repo.get_note_embedding_by_note_id(db, event.note_id)
        if embedding_row is None:
            raise ValueError(f"Embedding not found for note_id={event.note_id}")

        new_embedding = embedding_row.embed1
        self._validate_embedding(new_embedding, event.note_id)

        clustering_session = self.clustering_repo.get_active_session_by_user_id(db, event.user_id)

        if clustering_session is None:
            created_session_id = self._create_initial_clustering_session(db, event.user_id)
            if created_session_id is not None:
                clustering_session = self.clustering_repo.get_active_session_by_user_id(
                    db, event.user_id
                )
        else:
            stats = self.batch_repo.get_user_clustering_stats(db, event.user_id)
            cluster_assignment_stats = self.batch_repo.get_user_cluster_assignment_stats(db, event.user_id)
            should_run, _ = self.batch_repo.should_recluster(
                stats=stats,
                now=datetime.now(),
                cluster_assignment_stats=cluster_assignment_stats,
            )
            with timed_block("process_embedding_generated.reclustering"):
                if should_run:
                    rebuilt_session_id = self._recluster_user(
                        db=db,
                        user_id=event.user_id,
                        prev_k=stats.last_session_cluster_count,
                    )
                    if rebuilt_session_id is not None:
                        clustering_session = self.clustering_repo.get_active_session_by_user_id(
                            db, event.user_id
                        )

        assigned_cluster_id = None
        assignment_distance = None

        if clustering_session is not None:
            clusters = self.clustering_repo.get_clusters_by_session_id(
                db, clustering_session.session_id
            )
            if clusters:
                assigned_cluster_id, assignment_distance = self.clustering_service.assign_cluster(
                    note_embedding=new_embedding,
                    clusters=clusters,
                    normalize=False,
                )

                self.clustering_repo.upsert_note_cluster_mapping(
                    db=db,
                    note_id=event.note_id,
                    cluster_id=assigned_cluster_id,
                    active_session_id=clustering_session.session_id,
                )
                
        with timed_block("process_embedding_generated.edge_filter_mutual_knn"):
            # edge는 항상 user 단위 full rebuild
            all_note_embeddings = self.note_repo.get_user_note_embeddings(db, event.user_id)
            for note_id, emb in all_note_embeddings:
                self._validate_embedding(emb, note_id)

            threshold_result = self.user_threshold_service.recompute_and_upsert_for_user(
                db=db,
                user_id=event.user_id,
            )

            floor_similarity = threshold_result["threshold"]
            all_scores = threshold_result["all_scores"]

            selected_edges = self.similarity_service.filter_mutual_knn_edges(
                all_scores=all_scores,
                k=5,
                floor_similarity=floor_similarity,
            )

        with timed_block("process_embedding_generated.edge_insert"):
            self.edge_repo.deactivate_active_edge_sessions(db, event.user_id)
            new_edge_session = self.edge_repo.create_edge_session(db, event.user_id)

            for note1_id, note2_id, score in selected_edges:
                is_auto_connected = self.edge_repo.decide_is_auto_connected(
                    db=db,
                    user_id=event.user_id,
                    note1_id=note1_id,
                    note2_id=note2_id,
                )
                self.edge_repo.upsert_edge(
                    db=db,
                    edge_session_id=new_edge_session.edge_session_id,
                    note1_id=note1_id,
                    note2_id=note2_id,
                    similarity_score=score,
                    is_auto_connected=is_auto_connected,
                )

            edge_session_id = new_edge_session.edge_session_id
            selected_edge_count = len(selected_edges)

        with timed_block("process_embedding_generated.edge_insert"):
            db.commit()

        return {
            "event_id": event.event_id,
            "event_type": "similarity-edge-generated",
            "user_id": event.user_id,
            "note_id": event.note_id,
            "edge_session_id": edge_session_id,
            "mode": "full_filtered",
            "new_edge_count": selected_edge_count,
            "occurred_at": event.occurred_at.isoformat(),
            "assigned_cluster_id": assigned_cluster_id,
            "assignment_distance": assignment_distance,
            "threshold": threshold_result["threshold"],
            "threshold_mean": threshold_result["mean"],  # 실제 median
            "threshold_std": threshold_result["std"],    # 실제 MAD
            "threshold_edge_count": threshold_result["edge_count"],
        }