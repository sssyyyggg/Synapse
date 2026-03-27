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

    def upsert_note_cluster_mapping(
        self,
        db: Session,
        note_id: int,
        cluster_id: int,
        active_session_id: int,
    ) -> NoteClusterMapping:
        # 전달된 cluster_id가 정말 active_session_id 소속인지 검증
        cluster_stmt = (
            select(Cluster)
            .where(
                Cluster.cluster_id == cluster_id,
                Cluster.session_id == active_session_id,
            )
            .limit(1)
        )
        cluster = db.execute(cluster_stmt).scalar_one_or_none()
        if cluster is None:
            raise ValueError(
                f"cluster_id={cluster_id} does not belong to active_session_id={active_session_id}"
            )

        # 같은 note_id라도 public 쪽 mapping은 건드리면 안 됨
        # 오직 active_session_id 소속 mapping만 조회
        stmt = (
            select(NoteClusterMapping)
            .join(Cluster, NoteClusterMapping.cluster_id == Cluster.cluster_id)
            .where(
                NoteClusterMapping.note_id == note_id,
                Cluster.session_id == active_session_id,
            )
            .limit(1)
        )
        row = db.execute(stmt).scalar_one_or_none()

        if row is None:
            row = NoteClusterMapping(
                note_id=note_id,
                cluster_id=cluster_id,
            )
        else:
            row.cluster_id = cluster_id

        db.add(row)
        db.flush()
        return row

    def delete_user_note_cluster_mappings(self, db: Session, user_id: int) -> None:
        # public(session.user_id is null) 매핑은 지우면 안 됨
        target_cluster_ids_stmt = (
            select(Cluster.cluster_id)
            .join(ClusteringSession, Cluster.session_id == ClusteringSession.session_id)
            .where(ClusteringSession.user_id == user_id)
        )

        db.execute(
            delete(NoteClusterMapping).where(
                NoteClusterMapping.cluster_id.in_(target_cluster_ids_stmt)
            )
        )