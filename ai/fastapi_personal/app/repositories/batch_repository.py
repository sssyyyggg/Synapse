from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.cluster import Cluster
from app.models.clustering_session import ClusteringSession
from app.models.note import Note
from app.models.note_cluster_mapping import NoteClusterMapping
from app.models.note_embedding import NoteEmbedding


@dataclass
class UserClusteringStats:
    total_notes: int
    last_session_at: datetime | None
    last_session_cluster_count: int | None
    notes_after_last_session: int


class BatchRepository:
    def get_distinct_user_ids_with_embeddings(self, db: Session) -> list[int]:
        stmt = (
            select(Note.user_id)
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(Note.deleted_at.is_(None))
            .distinct()
            .order_by(Note.user_id.asc())
        )
        return [int(row[0]) for row in db.execute(stmt).all()]

    def get_user_note_embeddings(self, db: Session, user_id: int) -> list[tuple[int, list[float]]]:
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
        return [(int(note_id), embed1) for note_id, embed1 in rows]

    def get_user_clustering_stats(self, db: Session, user_id: int) -> UserClusteringStats:
        total_notes_stmt = (
            select(func.count(Note.note_id))
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
            )
        )
        total_notes = int(db.execute(total_notes_stmt).scalar() or 0)

        last_session_stmt = (
            select(ClusteringSession)
            .where(
                ClusteringSession.user_id == user_id,
                ClusteringSession.is_active.is_(True),
            )
            .order_by(ClusteringSession.created_at.desc(), ClusteringSession.session_id.desc())
            .limit(1)
        )
        last_session = db.execute(last_session_stmt).scalar_one_or_none()

        if last_session is None or last_session.created_at is None:
            return UserClusteringStats(
                total_notes=total_notes,
                last_session_at=None,
                last_session_cluster_count=None,
                notes_after_last_session=total_notes,
            )

        cluster_count_stmt = (
            select(func.count(Cluster.cluster_id))
            .where(Cluster.session_id == last_session.session_id)
        )
        cluster_count = int(db.execute(cluster_count_stmt).scalar() or 0)

        notes_after_stmt = (
            select(func.count(Note.note_id))
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
                Note.created_at > last_session.created_at,
            )
        )
        notes_after_last_session = int(db.execute(notes_after_stmt).scalar() or 0)

        return UserClusteringStats(
            total_notes=total_notes,
            last_session_at=last_session.created_at,
            last_session_cluster_count=cluster_count,
            notes_after_last_session=notes_after_last_session,
        )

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

        active_session_stmt = (
            select(ClusteringSession.session_id)
            .where(
                ClusteringSession.user_id == user_id,
                ClusteringSession.is_active.is_(True),
            )
            .order_by(ClusteringSession.created_at.desc(), ClusteringSession.session_id.desc())
            .limit(1)
        )
        active_session_id = db.execute(active_session_stmt).scalar_one_or_none()

        if active_session_id is None:
            mapped_notes = 0
        else:
            mapped_stmt = (
                select(func.count(func.distinct(Note.note_id)))
                .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
                .join(NoteClusterMapping, Note.note_id == NoteClusterMapping.note_id)
                .join(Cluster, NoteClusterMapping.cluster_id == Cluster.cluster_id)
                .where(
                    Note.user_id == user_id,
                    Note.deleted_at.is_(None),
                    Cluster.session_id == active_session_id,
                )
            )
            mapped_notes = int(db.execute(mapped_stmt).scalar() or 0)

        unmapped_notes = max(abs(total_notes_with_embedding - mapped_notes), 0)
        unmapped_ratio = (
            unmapped_notes / total_notes_with_embedding if total_notes_with_embedding > 0 else 0.0
        )

        return {
            "total_notes_with_embedding": total_notes_with_embedding,
            "mapped_notes": mapped_notes,
            "unmapped_notes": unmapped_notes,
            "unmapped_ratio": unmapped_ratio,
        }

    def should_recluster(
        self,
        stats: UserClusteringStats,
        now: datetime,
        cluster_assignment_stats: dict | None = None,
    ) -> tuple[bool, str]:
        if stats.last_session_at is None:
            return True, "no_active_session"

        if cluster_assignment_stats is not None:
            if (
                cluster_assignment_stats["total_notes_with_embedding"] > 0
                and cluster_assignment_stats["unmapped_ratio"] >= settings.UNMAPPED_NOTE_RATIO_THRESHOLD
            ):
                return True, "unmapped_ratio_gte_threshold"

        if stats.total_notes <= 10 and stats.notes_after_last_session >= 2:
            return True, "initial_small_user_2_new_notes"

        if stats.notes_after_last_session >= 5:
            return True, "new_notes_gte_5"

        if stats.last_session_at <= now - timedelta(hours=6):
            return True, "elapsed_6_hours"

        growth_ratio = (
            stats.notes_after_last_session / stats.total_notes if stats.total_notes > 0 else 0.0
        )
        if growth_ratio >= 0.10:
            return True, "note_growth_ratio_gte_10_percent"

        return False, "skip"

    def deactivate_existing_sessions(self, db: Session, user_id: int) -> None:
        stmt = (
            select(ClusteringSession)
            .where(
                ClusteringSession.user_id == user_id,
                ClusteringSession.is_active.is_(True),
            )
        )
        rows = db.execute(stmt).scalars().all()
        for row in rows:
            row.is_active = False
            db.add(row)

    def create_clustering_session(self, db: Session, user_id: int) -> ClusteringSession:
        row = ClusteringSession(
            user_id=user_id,
            created_at=datetime.now(),
            is_active=True,
        )
        db.add(row)
        db.flush()
        return row

    def create_clusters(self, db: Session, session_id: int, centroids: list[list[float]]) -> list[Cluster]:
        created: list[Cluster] = []
        for idx, centroid in enumerate(centroids):
            row = Cluster(session_id=session_id, cluster_idx=idx, centroid_vector=centroid)
            db.add(row)
            created.append(row)
        db.flush()
        return created