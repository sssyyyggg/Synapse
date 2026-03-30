from __future__ import annotations

import json
import logging
from dataclasses import dataclass

import numpy as np
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.cluster import Cluster
from app.models.clustering_session import ClusteringSession
from app.models.note import Note
from app.models.note_cluster_mapping import NoteClusterMapping
from app.models.note_embedding import NoteEmbedding
from tqdm import tqdm

from app.core.timing import log_execution_time

logger = logging.getLogger(__name__)


@dataclass
class PublicClusterInfo:
    cluster_id: int
    vector: np.ndarray


class PublicClusterService:
    def _cosine_similarity(self, v1: np.ndarray, v2: np.ndarray) -> float:
        norm1, norm2 = np.linalg.norm(v1), np.linalg.norm(v2)
        if norm1 == 0 or norm2 == 0:
            return 0.0
        return float(np.dot(v1, v2) / (norm1 * norm2))

    def get_active_public_clusters(self, db: Session) -> list[PublicClusterInfo]:
        session_id_row = (
            db.query(ClusteringSession.session_id)
            .filter(ClusteringSession.user_id.is_(None), ClusteringSession.is_active.is_(True))
            .order_by(ClusteringSession.session_id.desc())
            .first()
        )
        if not session_id_row:
            raise RuntimeError('No active public clustering session found')

        session_id = int(session_id_row.session_id)
        rows = (
            db.query(Cluster.cluster_id, Cluster.centroid_vector)
            .filter(Cluster.session_id == session_id)
            .all()
        )
        if not rows:
            raise RuntimeError(f'No active public clusters found for session_id={session_id}')

        clusters: list[PublicClusterInfo] = []
        for cluster_id, centroid_vector in rows:
            if centroid_vector is None:
                raise RuntimeError(f'cluster_id={cluster_id} has null centroid_vector')
            clusters.append(
                PublicClusterInfo(
                    cluster_id=int(cluster_id),
                    vector=np.array(json.loads(centroid_vector), dtype=float),
                )
            )
        return clusters

    def _get_note_embedding_vector(self, db: Session, note_id: int) -> np.ndarray:
        row = (
            db.query(NoteEmbedding.embed1)
            .filter(NoteEmbedding.note_id == note_id)
            .first()
        )
        if not row or not row.embed1:
            raise HTTPException(status_code=404, detail=f'Embedding not found for note_id={note_id}')
        return np.array(json.loads(row.embed1), dtype=float)

    def assign_note_to_nearest_public_cluster(self, db: Session, note_id: int) -> int:
        note_vector = self._get_note_embedding_vector(db, note_id)
        clusters = self.get_active_public_clusters(db)

        best_cluster_id: int | None = None
        best_similarity = -1.0
        for cluster in clusters:
            sim = self._cosine_similarity(note_vector, cluster.vector)
            if sim > best_similarity:
                best_similarity = sim
                best_cluster_id = cluster.cluster_id

        if best_cluster_id is None:
            raise RuntimeError(f'Failed to assign note_id={note_id} to a public cluster')

        mapping = (
            db.query(NoteClusterMapping)
            .filter(NoteClusterMapping.note_id == note_id)
            .first()
        )
        if mapping:
            mapping.cluster_id = best_cluster_id
        else:
            mapping = NoteClusterMapping(cluster_id=best_cluster_id, note_id=note_id)
            db.add(mapping)

        db.flush()
        return best_cluster_id

    def ensure_note_cluster_assigned(self, db: Session, note_id: int) -> int:
        active_clusters = self.get_active_public_clusters(db)
        active_cluster_ids = {c.cluster_id for c in active_clusters}

        mapping = (
            db.query(NoteClusterMapping)
            .filter(NoteClusterMapping.note_id == note_id)
            .first()
        )
        if mapping and int(mapping.cluster_id) in active_cluster_ids:
            return int(mapping.cluster_id)

        return self.assign_note_to_nearest_public_cluster(db, note_id)

    def get_same_cluster_candidates(self, db: Session, cluster_id: int, base_note_id: int) -> list[tuple[int, str, str]]:
        return (
            db.query(Note.note_id, Note.title, NoteEmbedding.embed1)
            .join(NoteClusterMapping, NoteClusterMapping.note_id == Note.note_id)
            .join(NoteEmbedding, NoteEmbedding.note_id == Note.note_id)
            .filter(NoteClusterMapping.cluster_id == cluster_id)
            .filter(Note.note_id != base_note_id)
            .filter(Note.visibility == 'PUBLIC')
            .filter(Note.deleted_at.is_(None))
            .filter(NoteEmbedding.embed1.isnot(None))
            .all()
        )
    @log_execution_time("PublicClusterService.backfill_public_note_cluster_mapping")
    def backfill_public_note_cluster_mapping(self, db: Session) -> dict[str, int]:
        active_clusters = self.get_active_public_clusters(db)
        active_cluster_ids = {c.cluster_id for c in active_clusters}

        rows = (
            db.query(Note.note_id, NoteEmbedding.embed1, NoteClusterMapping.cluster_id)
            .join(NoteEmbedding, NoteEmbedding.note_id == Note.note_id)
            .outerjoin(NoteClusterMapping, NoteClusterMapping.note_id == Note.note_id)
            .filter(Note.visibility == 'PUBLIC')
            .filter(Note.deleted_at.is_(None))
            .all()
        )

        scanned = 0
        assigned = 0
        skipped_no_embedding = 0
        for note_id, embed1, mapped_cluster_id in tqdm(rows, desc="Backfilling public note cluster mappings"):
            scanned += 1
            if not embed1:
                skipped_no_embedding += 1
                logger.warning('Skip public note without embed1: note_id=%s', note_id)
                continue

            if mapped_cluster_id is not None and int(mapped_cluster_id) in active_cluster_ids:
                continue

            self.assign_note_to_nearest_public_cluster(db, int(note_id))
            assigned += 1

        db.commit()
        result = {
            'scanned': scanned,
            'assigned': assigned,
            'skipped_no_embedding': skipped_no_embedding,
            'active_cluster_count': len(active_cluster_ids),
        }
        logger.info('Public note cluster backfill finished: %s', result)
        return result
