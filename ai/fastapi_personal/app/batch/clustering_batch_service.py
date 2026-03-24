from __future__ import annotations

import asyncio
import logging
from datetime import datetime

from sqlalchemy.orm import Session

from app.core.config import settings
from app.producers.kafka_producer import KafkaEventProducer
from app.repositories.batch_repository import BatchRepository
from app.repositories.clustering_repository import ClusteringRepository
from app.services.kmeans_service import KMeansService

logger = logging.getLogger(__name__)


class ClusteringBatchService:
    def __init__(self) -> None:
        self.batch_repo = BatchRepository()
        self.clustering_repo = ClusteringRepository()
        self.kmeans_service = KMeansService()
        self.producer = KafkaEventProducer()

    def _publish_cluster_completed(self, payload: dict) -> None:
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            asyncio.run(
                self.producer.publish(
                    settings.KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC,
                    payload,
                )
            )
        else:
            loop.create_task(
                self.producer.publish(
                    settings.KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC,
                    payload,
                )
            )

    def run_once(self, db: Session) -> dict:
        now = datetime.now()
        user_ids = self.batch_repo.get_distinct_user_ids_with_embeddings(db)

        scanned_users = 0
        reclustered_users = 0
        skipped_users = 0
        details: list[dict] = []

        for user_id in user_ids:
            scanned_users += 1
            stats = self.batch_repo.get_user_clustering_stats(db, user_id)
            cluster_assignment_stats = self.batch_repo.get_user_cluster_assignment_stats(db, user_id)

            should_run, reason = self.batch_repo.should_recluster(
                stats=stats,
                now=now,
                cluster_assignment_stats=cluster_assignment_stats,
            )

            if cluster_assignment_stats["total_notes_with_embedding"] < 1:
                skipped_users += 1
                details.append(
                    {
                        "user_id": user_id,
                        "status": "skip",
                        "reason": "no_embeddings",
                        **cluster_assignment_stats,
                    }
                )
                continue

            if not should_run:
                skipped_users += 1
                details.append(
                    {
                        "user_id": user_id,
                        "status": "skip",
                        "reason": reason,
                        "total_notes": stats.total_notes,
                        "notes_after_last_session": stats.notes_after_last_session,
                        **cluster_assignment_stats,
                    }
                )
                continue

            try:
                result = self.recluster_user(db, user_id, stats.last_session_cluster_count)
                db.commit()

                self._publish_cluster_completed(
                    {
                        "event_id": f"cluster-session-completed-{user_id}-{result['session_id']}",
                        "event_type": "cluster-session-completed",
                        "user_id": user_id,
                        "session_id": result["session_id"],
                        "cluster_count": result["k"],
                        "assigned_count": result["assigned_count"],
                        "occurred_at": datetime.now().isoformat(),
                    }
                )

                reclustered_users += 1
                details.append(
                    {
                        "user_id": user_id,
                        "status": "reclustered",
                        "reason": reason,
                        **result,
                        **cluster_assignment_stats,
                    }
                )
            except Exception as e:
                db.rollback()
                skipped_users += 1
                logger.exception("Failed to recluster user_id=%s: %s", user_id, e)
                details.append(
                    {
                        "user_id": user_id,
                        "status": "failed",
                        "reason": str(e),
                        "total_notes": stats.total_notes,
                        **cluster_assignment_stats,
                    }
                )

        return {
            "scanned_users": scanned_users,
            "reclustered_users": reclustered_users,
            "skipped_users": skipped_users,
            "details": details,
        }

    def recluster_user(
        self,
        db: Session,
        user_id: int,
        prev_k: int | None = None,
    ) -> dict:
        note_embeddings = self.batch_repo.get_user_note_embeddings(db, user_id)
        if len(note_embeddings) < 1:
            raise ValueError("No embeddings to cluster")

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

        # recluster 직전에 기존 mapping 삭제
        self.clustering_repo.delete_user_note_cluster_mappings(db, user_id)

        mappings_to_insert = []
        for note_id, label in zip(note_ids, labels):
            cluster_id = cluster_idx_to_id[int(label)]
            mappings_to_insert.append({
                "note_id": note_id,
                "cluster_id": cluster_id
            })

        # 🛡️ [수정 3 핵심] 인서트 데드락 방지! 
        # MySQL이 자물쇠를 예쁘게 차례대로 걸 수 있도록 note_id 순서대로 정렬합니다.
        mappings_to_insert.sort(key=lambda x: x["note_id"])
        
        # 레포지토리에 만들어두신 bulk_insert 함수 활용
        self.clustering_repo.bulk_insert_note_cluster_mappings(db, mappings_to_insert)
        assigned_count = len(mappings_to_insert)

        logger.info(
            "Reclustered user_id=%s, notes=%s, k=%s, session_id=%s, assigned_count=%s",
            user_id,
            len(embeddings),
            k,
            new_session.session_id,
            assigned_count,
        )

        return {
            "total_notes": len(embeddings),
            "k": k,
            "session_id": new_session.session_id,
            "assigned_count": assigned_count,
        }