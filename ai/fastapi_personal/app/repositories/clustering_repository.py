from __future__ import annotations

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.cluster import Cluster
from app.models.clustering_session import ClusteringSession
from app.models.note_cluster_mapping import NoteClusterMapping


class ClusteringRepository:
    def get_active_session_by_user_id(self, db: Session, user_id: int) -> ClusteringSession | None:
        stmt = (
            select(ClusteringSession)
            .where(
                ClusteringSession.user_id == user_id,
                ClusteringSession.is_active.is_(True),
            )
            .order_by(ClusteringSession.created_at.desc())
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def get_clusters_by_session_id(self, db: Session, session_id: int) -> list[Cluster]:
        stmt = (
            select(Cluster)
            .where(Cluster.session_id == session_id)
            .order_by(Cluster.cluster_idx.asc())
        )
        return list(db.execute(stmt).scalars().all())

    def get_mapping_by_note_id(self, db: Session, note_id: int) -> NoteClusterMapping | None:
        stmt = select(NoteClusterMapping).where(NoteClusterMapping.note_id == note_id)
        return db.execute(stmt).scalar_one_or_none()

    def upsert_note_cluster_mapping(self, db: Session, note_id: int, cluster_id: int) -> NoteClusterMapping:
        mapping = self.get_mapping_by_note_id(db, note_id)
        if mapping:
            mapping.cluster_id = cluster_id
            db.add(mapping)
            return mapping

        mapping = NoteClusterMapping(note_id=note_id, cluster_id=cluster_id)
        db.add(mapping)
        return mapping

    def delete_user_note_cluster_mappings_by_session(
        self,
        db: Session,
        session_id: int,
    ) -> None:
        """
        특정 session의 cluster들에 연결된 mapping 삭제
        """
        cluster_ids_stmt = select(Cluster.cluster_id).where(Cluster.session_id == session_id)
        cluster_ids = [row[0] for row in db.execute(cluster_ids_stmt).all()]
        if not cluster_ids:
            return

        stmt = delete(NoteClusterMapping).where(NoteClusterMapping.cluster_id.in_(cluster_ids))
        db.execute(stmt)

    def get_clusters_as_dict_by_session_id(
        self,
        db: Session,
        session_id: int,
    ) -> dict[int, Cluster]:
        clusters = self.get_clusters_by_session_id(db, session_id)
        return {cluster.cluster_idx: cluster for cluster in clusters}