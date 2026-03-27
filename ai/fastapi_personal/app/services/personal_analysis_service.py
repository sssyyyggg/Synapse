from __future__ import annotations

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

        # 우리 personal session에 해당하는 매핑만 교체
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

        # 1) 우리 user의 active cluster_session 없으면 새로 clustering
        if clustering_session is None:
            created_session_id = self._create_initial_clustering_session(db, event.user_id)
            if created_session_id is not None:
                clustering_session = self.clustering_repo.get_active_session_by_user_id(
                    db, event.user_id
                )

        assigned_cluster_id = None
        assignment_distance = None

        # 2) active cluster_session 있으면 그 session 기준으로만 배정/update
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

        active_edge_session = self.edge_repo.get_active_edge_session_by_user_id(db, event.user_id)

        if active_edge_session is None:
            mode = "full"
            all_note_embeddings = self.note_repo.get_user_note_embeddings(db, event.user_id)
            for note_id, emb in all_note_embeddings:
                self._validate_embedding(emb, note_id)

            self.edge_repo.deactivate_active_edge_sessions(db, event.user_id)
            new_edge_session = self.edge_repo.create_edge_session(db, event.user_id)

            all_scores = self.similarity_service.score_all_pairs(
                note_embeddings=all_note_embeddings,
                normalize=True,
            )

            for note1_id, note2_id, score in all_scores:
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
            new_edge_count = len(all_scores)

        else:
            mode = "incremental"
            existing_embeddings = self.note_repo.get_user_note_embeddings_excluding_note(
                db=db,
                user_id=event.user_id,
                exclude_note_id=event.note_id,
            )
            for note_id, emb in existing_embeddings:
                self._validate_embedding(emb, note_id)

            new_scores = self.similarity_service.score_new_note_against_existing(
                new_note_id=event.note_id,
                new_embedding=new_embedding,
                candidate_embeddings=existing_embeddings,
                normalize=True,
            )

            self.edge_repo.deactivate_active_edge_sessions(db, event.user_id)
            new_edge_session = self.edge_repo.create_edge_session(db, event.user_id)

            self.edge_repo.copy_edges_to_new_session(
                db=db,
                source_edge_session_id=active_edge_session.edge_session_id,
                target_edge_session_id=new_edge_session.edge_session_id,
            )

            for note1_id, note2_id, score in new_scores:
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

            self.edge_repo.refresh_auto_connected_flags(
                db=db,
                user_id=event.user_id,
                edge_session_id=new_edge_session.edge_session_id,
            )

            edge_session_id = new_edge_session.edge_session_id
            new_edge_count = len(new_scores)

        threshold_result = self.user_threshold_service.recompute_and_upsert_for_user(
            db=db,
            user_id=event.user_id,
        )

        db.commit()

        return {
            "event_id": event.event_id,
            "event_type": "similarity-edge-generated",
            "user_id": event.user_id,
            "note_id": event.note_id,
            "edge_session_id": edge_session_id,
            "mode": mode,
            "new_edge_count": new_edge_count,
            "occurred_at": event.occurred_at.isoformat(),
            "assigned_cluster_id": assigned_cluster_id,
            "assignment_distance": assignment_distance,
            "threshold": threshold_result["threshold"],
            "threshold_mean": threshold_result["mean"],
            "threshold_std": threshold_result["std"],
            "threshold_edge_count": threshold_result["edge_count"],
        }