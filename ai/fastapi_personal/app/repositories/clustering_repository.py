from __future__ import annotations

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.cluster import Cluster
from app.models.clustering_session import ClusteringSession
from app.models.note_cluster_mapping import NoteClusterMapping


class ClusteringRepository:
    def get_active_session_by_user_id(
        self,
        db: Session,
        user_id: int,
    ) -> ClusteringSession | None:
        stmt = (
            select(ClusteringSession)
            .where(
                ClusteringSession.user_id == user_id,
                ClusteringSession.is_active.is_(True),
            )
            .order_by(ClusteringSession.session_id.desc())
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def get_clusters_by_session_id(
        self,
        db: Session,
        session_id: int,
    ) -> list[Cluster]:
        stmt = (
            select(Cluster)
            .where(Cluster.session_id == session_id)
            .order_by(Cluster.cluster_id.asc())
        )
        return list(db.execute(stmt).scalars().all())

    def deactivate_active_sessions(
        self,
        db: Session,
        user_id: int,
    ) -> None:
        stmt = select(ClusteringSession).where(
            ClusteringSession.user_id == user_id,
            ClusteringSession.is_active.is_(True),
        )
        sessions = db.execute(stmt).scalars().all()

        for session in sessions:
            session.is_active = False
            db.add(session)

    def create_session(
        self,
        db: Session,
        user_id: int,
    ) -> ClusteringSession:
        session = ClusteringSession(
            user_id=user_id,
            is_active=True,
        )
        db.add(session)
        db.flush()
        return session

    def create_clusters(
        self,
        db: Session,
        session_id: int,
        centroids: list[list[float]],
    ) -> list[Cluster]:
        created: list[Cluster] = []

        for cluster_idx, centroid in enumerate(centroids):
            row = Cluster(
                session_id=session_id,
                cluster_idx=cluster_idx,
                centroid_vector=centroid,
            )
            db.add(row)
            created.append(row)

        db.flush()
        return created

    def upsert_note_cluster_mapping(
        self,
        db: Session,
        note_id: int,
        cluster_id: int,
    ) -> NoteClusterMapping:
        stmt = select(NoteClusterMapping).where(
            NoteClusterMapping.note_id == note_id
        )
        row = db.execute(stmt).scalars().first()

        if row is not None:
            row.cluster_id = cluster_id
            db.add(row)
            db.flush()
            return row

        row = NoteClusterMapping(
            note_id=note_id,
            cluster_id=cluster_id,
        )
        db.add(row)
        db.flush()
        return row

    def bulk_insert_note_cluster_mappings(
        self,
        db: Session,
        rows: list[dict],
    ) -> None:
        if not rows:
            return

        objects = [
            NoteClusterMapping(
                note_id=row["note_id"],
                cluster_id=row["cluster_id"],
            )
            for row in rows
        ]
        db.add_all(objects)
        db.flush()

    def delete_user_note_cluster_mappings(
        self,
        db: Session,
        user_id: int,
    ) -> None:
        # 🛡️ [수정 1] DELETE 안에 서브쿼리를 쓰면 데드락이 발생하므로, 먼저 삭제할 대상 ID를 조회합니다.
        stmt_select = (
            select(Cluster.cluster_id)
            .join(
                ClusteringSession,
                Cluster.session_id == ClusteringSession.session_id,
            )
            .where(ClusteringSession.user_id == user_id)
        )
        cluster_ids = db.execute(stmt_select).scalars().all()

        if not cluster_ids:
            return  # 지울 게 없으면 바로 종료

        # 🛡️ [수정 2] 정확한 ID 리스트(list)를 가지고 깔끔하게 DELETE 실행! (자물쇠 범위 최소화)
        stmt_delete = delete(NoteClusterMapping).where(
            NoteClusterMapping.cluster_id.in_(cluster_ids)
        )
        db.execute(stmt_delete)
        db.flush()