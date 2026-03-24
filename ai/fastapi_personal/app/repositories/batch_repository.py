from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.cluster import Cluster
from app.models.clustering_session import ClusteringSession
from app.models.note_cluster_mapping import NoteClusterMapping
from app.models.note import Note
from app.models.note_embedding import NoteEmbedding


@dataclass
class UserClusteringStats:
    user_id: int
    total_notes: int
    last_session_id: int | None
    last_session_created_at: datetime | None
    last_session_cluster_count: int | None
    notes_after_last_session: int


class BatchRepository:
    def get_distinct_user_ids_with_embeddings(self, db: Session) -> list[int]:
        stmt = (
            select(Note.user_id)
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(Note.deleted_at.is_(None))
            .distinct()
        )
        return [row[0] for row in db.execute(stmt).all()]

    def get_active_clustering_session_by_user_id(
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
            .order_by(ClusteringSession.created_at.desc(), ClusteringSession.session_id.desc())
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def count_clusters_in_session(self, db: Session, session_id: int) -> int:
        stmt = select(func.count(Cluster.cluster_id)).where(Cluster.session_id == session_id)
        return int(db.execute(stmt).scalar_one() or 0)

    def count_user_notes_with_embeddings(self, db: Session, user_id: int) -> int:
        stmt = (
            select(func.count(Note.note_id))
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
            )
        )
        return int(db.execute(stmt).scalar_one() or 0)

    def count_notes_created_after(
        self,
        db: Session,
        user_id: int,
        기준시각: datetime,
    ) -> int:
        stmt = (
            select(func.count(Note.note_id))
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
                Note.created_at > 기준시각,
            )
        )
        return int(db.execute(stmt).scalar_one() or 0)

    def get_user_clustering_stats(
        self,
        db: Session,
        user_id: int,
    ) -> UserClusteringStats:
        total_notes = self.count_user_notes_with_embeddings(db, user_id)
        active_session = self.get_active_clustering_session_by_user_id(db, user_id)

        if active_session is None:
            return UserClusteringStats(
                user_id=user_id,
                total_notes=total_notes,
                last_session_id=None,
                last_session_created_at=None,
                last_session_cluster_count=None,
                notes_after_last_session=total_notes,
            )

        cluster_count = self.count_clusters_in_session(db, active_session.session_id)
        notes_after_last = self.count_notes_created_after(
            db,
            user_id=user_id,
            기준시각=active_session.created_at,
        )

        return UserClusteringStats(
            user_id=user_id,
            total_notes=total_notes,
            last_session_id=active_session.session_id,
            last_session_created_at=active_session.created_at,
            last_session_cluster_count=cluster_count,
            notes_after_last_session=notes_after_last,
        )

    def should_recluster(
        self,
        stats: UserClusteringStats,
        now: datetime,
        cluster_assignment_stats: dict | None = None,
    ) -> tuple[bool, str]:
        if stats.last_session_created_at is None:
            return True, "no_active_session"

        if cluster_assignment_stats is not None:
            if cluster_assignment_stats["unmapped_notes"] > 0:
                return True, "has_unmapped_notes"

        if stats.total_notes <= 10 and stats.notes_after_last_session >= 2:
            return True, "initial_small_user_2_new_notes"

        if stats.notes_after_last_session >= 5:
            return True, "new_notes_gte_5"

        elapsed = now - stats.last_session_created_at
        if elapsed >= timedelta(hours=6):
            return True, "elapsed_6_hours"

        base_note_count = max(stats.total_notes - stats.notes_after_last_session, 1)
        note_growth_ratio = stats.notes_after_last_session / base_note_count
        if note_growth_ratio >= 0.10:
            return True, "note_growth_ratio_gte_10_percent"

        return False, "skip"

    def get_user_note_embeddings(
        self,
        db: Session,
        user_id: int,
    ) -> list[tuple[int, list[float]]]:
        stmt = (
            select(Note.note_id, NoteEmbedding.embed1)
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
            )
            .order_by(Note.note_id.asc())
        )
        rows = db.execute(stmt).all()
        return [(row[0], row[1]) for row in rows]

    def deactivate_existing_sessions(self, db: Session, user_id: int) -> None:
        sessions = (
            db.execute(
                select(ClusteringSession).where(
                    ClusteringSession.user_id == user_id,
                    ClusteringSession.is_active.is_(True),
                )
            )
            .scalars()
            .all()
        )
        for session in sessions:
            session.is_active = False
            db.add(session)

    def create_clustering_session(self, db: Session, user_id: int) -> ClusteringSession:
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
        clusters: list[Cluster] = []
        for idx, centroid in enumerate(centroids):
            cluster = Cluster(
                session_id=session_id,
                cluster_idx=idx,
                centroid_vector=centroid,
            )
            db.add(cluster)
            clusters.append(cluster)
        db.flush()
        return clusters

    def get_user_cluster_assignment_stats(self, db: Session, user_id: int) -> dict:
        total_stmt = (
            select(func.count(Note.note_id))
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
            )
        )
        total_notes_with_embedding = int(db.execute(total_stmt).scalar() or 0)

        mapped_stmt = (
            select(func.count(func.distinct(Note.note_id)))
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .join(NoteClusterMapping, Note.note_id == NoteClusterMapping.note_id, isouter=True)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
                NoteClusterMapping.cluster_id.is_not(None),
            )
        )
        mapped_notes = int(db.execute(mapped_stmt).scalar() or 0)

        unmapped_notes = max(total_notes_with_embedding - mapped_notes, 0)
        unmapped_ratio = (
            unmapped_notes / total_notes_with_embedding
            if total_notes_with_embedding > 0
            else 0.0
        )

        return {
            "total_notes_with_embedding": total_notes_with_embedding,
            "mapped_notes": mapped_notes,
            "unmapped_notes": unmapped_notes,
            "unmapped_ratio": unmapped_ratio,
        }