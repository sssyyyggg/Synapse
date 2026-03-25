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
            .order_by(
                ClusteringSession.created_at.desc(),
                ClusteringSession.session_id.desc(),
            )
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def get_clusters_by_session_id(self, db: Session, session_id: int) -> list[Cluster]:
        stmt = (
            select(Cluster)
            .where(Cluster.session_id == session_id)
            .order_by(Cluster.cluster_idx.asc(), Cluster.cluster_id.asc())
        )
        return list(db.execute(stmt).scalars().all())

    def upsert_note_cluster_mapping(self, db: Session, note_id: int, cluster_id: int) -> None:
        stmt = select(NoteClusterMapping).where(NoteClusterMapping.note_id == note_id)
        row = db.execute(stmt).scalar_one_or_none()

        if row is None:
            row = NoteClusterMapping(note_id=note_id, cluster_id=cluster_id)
        else:
            row.cluster_id = cluster_id

        db.add(row)

    def delete_user_note_cluster_mappings(self, db: Session, user_id: int) -> None:
        cluster_ids_stmt = (
            select(Cluster.cluster_id)
            .join(ClusteringSession, Cluster.session_id == ClusteringSession.session_id)
            .where(ClusteringSession.user_id == user_id)
        )

        db.execute(
            delete(NoteClusterMapping).where(
                NoteClusterMapping.cluster_id.in_(cluster_ids_stmt)
            )
        )