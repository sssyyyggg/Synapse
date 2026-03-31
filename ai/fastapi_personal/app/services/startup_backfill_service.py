from __future__ import annotations

import logging
from datetime import datetime

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.producers.kafka_producer import KafkaEventProducer
from app.repositories.batch_repository import BatchRepository
from app.repositories.clustering_repository import ClusteringRepository
from app.repositories.edge_repository import EdgeRepository
from app.repositories.note_repository import NoteRepository
from app.services.kmeans_service import KMeansService
from app.services.similarity_service import SimilarityService
from app.services.user_private_threshold_service import UserPrivateThresholdService

from app.core.timing import log_execution_time

logger = logging.getLogger(__name__)


class StartupBackfillService:
    def __init__(self) -> None:
        self.batch_repo = BatchRepository()
        self.note_repo = NoteRepository()
        self.edge_repo = EdgeRepository()
        self.cluster_repo = ClusteringRepository()
        self.kmeans_service = KMeansService()
        self.similarity_service = SimilarityService()
        self.user_threshold_service = UserPrivateThresholdService()
        self.producer = KafkaEventProducer()

    @log_execution_time("StartupBackfillService.run")
    async def run(self) -> dict:
        if not settings.ENABLE_STARTUP_BACKFILL:
            logger.info("startup backfill skipped: ENABLE_STARTUP_BACKFILL=false")
            return {
                "cluster_backfilled_users": 0,
                "edge_backfilled_users": 0,
                "threshold_backfilled_users": 0,
                "cluster_event_published": 0,
                "edge_event_published": 0,
                "skipped": True,
            }

        db = SessionLocal()
        cluster_backfilled_users = 0
        edge_backfilled_users = 0
        threshold_backfilled_users = 0
        cluster_event_published = 0
        edge_event_published = 0

        try:
            user_ids = self.batch_repo.get_distinct_user_ids_with_embeddings(db)

            for user_id in user_ids:
                active_session = self.cluster_repo.get_active_session_by_user_id(db, user_id)
                if active_session is not None:
                    continue

                result = self._backfill_cluster_for_user(db, user_id)
                db.commit()
                cluster_backfilled_users += 1

                await self.producer.publish_once(
                    settings.KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC,
                    {
                        "event_id": f"cluster-session-completed-startup-{user_id}-{result['session_id']}",
                        "event_type": "cluster-session-completed",
                        "user_id": user_id,
                        "session_id": result["session_id"],
                        "cluster_count": result["k"],
                        "assigned_count": result["assigned_count"],
                        "occurred_at": datetime.now().isoformat(),
                    },
                )
                cluster_event_published += 1

            for user_id in user_ids:
                active_edge_session = self.edge_repo.get_active_edge_session_by_user_id(db, user_id)
                if active_edge_session is not None:
                    continue

                result = self._backfill_edge_for_user(db, user_id)
                db.commit()
                edge_backfilled_users += 1

                await self.producer.publish_once(
                    settings.KAFKA_SIMILARITY_EDGE_TOPIC,
                    {
                        "event_id": f"similarity-edge-generated-startup-{user_id}-{result['edge_session_id']}",
                        "event_type": "similarity-edge-generated",
                        "user_id": user_id,
                        "note_id": None,
                        "edge_session_id": result["edge_session_id"],
                        "mode": "startup_full_filtered",
                        "new_edge_count": result["new_edge_count"],
                        "occurred_at": datetime.now().isoformat(),
                    },
                )
                edge_event_published += 1

            threshold_backfilled_users = self.user_threshold_service.backfill_missing_for_users(
                db=db,
                user_ids=user_ids,
            )
            db.commit()

            return {
                "cluster_backfilled_users": cluster_backfilled_users,
                "edge_backfilled_users": edge_backfilled_users,
                "threshold_backfilled_users": threshold_backfilled_users,
                "cluster_event_published": cluster_event_published,
                "edge_event_published": edge_event_published,
                "skipped": False,
            }
        except Exception:
            db.rollback()
            logger.exception("startup backfill failed")
            raise
        finally:
            db.close()

    @log_execution_time("StartupBackfillService.run")
    def _backfill_cluster_for_user(self, db: Session, user_id: int) -> dict:
        note_embeddings = self.batch_repo.get_user_note_embeddings(db, user_id)
        if len(note_embeddings) < 1:
            raise ValueError(f"no embeddings for user_id={user_id}")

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

        self.cluster_repo.delete_user_note_cluster_mappings(db, user_id)

        assigned_count = 0
        for note_id, label in zip(note_ids, labels):
            cluster_id = cluster_idx_to_id[int(label)]
            self.cluster_repo.upsert_note_cluster_mapping(
                db=db,
                note_id=note_id,
                cluster_id=cluster_id,
                active_session_id=new_session.session_id,
            )
            assigned_count += 1

        return {
            "session_id": new_session.session_id,
            "k": k,
            "assigned_count": assigned_count,
        }

    @log_execution_time("StartupBackfillService._backfill_edge_for_user")
    def _backfill_edge_for_user(self, db: Session, user_id: int) -> dict:
        threshold_result = self.user_threshold_service.recompute_and_upsert_for_user(
            db=db,
            user_id=user_id,
        )

        selected_edges = self.similarity_service.filter_mutual_knn_edges(
            all_scores=threshold_result["all_scores"],
            k=5,
            floor_similarity=threshold_result["threshold"],
        )

        self.edge_repo.deactivate_active_edge_sessions(db, user_id)
        new_edge_session = self.edge_repo.create_edge_session(db, user_id)

        for note1_id, note2_id, score in selected_edges:
            is_auto_connected = self.edge_repo.decide_is_auto_connected(
                db=db,
                user_id=user_id,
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

        return {
            "edge_session_id": new_edge_session.edge_session_id,
            "new_edge_count": len(selected_edges),
        }