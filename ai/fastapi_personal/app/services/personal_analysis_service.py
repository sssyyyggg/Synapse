from __future__ import annotations

from sqlalchemy.orm import Session

from app.repositories.clustering_repository import ClusteringRepository
from app.repositories.edge_repository import EdgeRepository
from app.repositories.note_repository import NoteRepository
from app.schemas.events import EmbeddingGeneratedEvent
from app.services.clustering_service import ClusteringService
from app.services.similarity_service import SimilarityService


class PersonalAnalysisService:
    def __init__(self, similarity_threshold: float = 0.8) -> None:
        self.similarity_threshold = similarity_threshold
        self.note_repo = NoteRepository()
        self.clustering_repo = ClusteringRepository()
        self.edge_repo = EdgeRepository()
        self.clustering_service = ClusteringService()
        self.similarity_service = SimilarityService()

    def process_embedding_generated(self, db: Session, event: EmbeddingGeneratedEvent) -> dict:
        note = self.note_repo.get_note_by_id(db, event.note_id)
        if note is None:
            raise ValueError(f'Note not found: {event.note_id}')

        if note.user_id != event.user_id:
            raise ValueError(
                f'user_id mismatch: note.user_id={note.user_id}, event.user_id={event.user_id}'
            )

        embedding_row = self.note_repo.get_note_embedding_by_note_id(db, event.note_id)
        if embedding_row is None:
            raise ValueError(f'Embedding not found for note_id={event.note_id}')

        active_edge_session = self.edge_repo.get_active_edge_session_by_user_id(db, event.user_id)
        new_edge_session = self.edge_repo.create_edge_session(db, event.user_id)

        if active_edge_session is None:
            all_note_embeddings = self.note_repo.get_user_note_embeddings(db, event.user_id)
            pair_scores = self.similarity_service.score_all_pairs(
                note_embeddings=all_note_embeddings,
                normalize=True,
            )
            copied_edge_count = 0
        else:
            existing_embeddings = self.note_repo.get_user_note_embeddings_excluding_note(
                db=db,
                user_id=event.user_id,
                exclude_note_id=event.note_id,
            )
            pair_scores = self.similarity_service.score_new_note_against_existing(
                new_note_id=event.note_id,
                new_embedding=embedding_row.embed1,
                candidate_embeddings=existing_embeddings,
                normalize=True,
            )
            copied_edge_count = self.edge_repo.clone_edges_to_new_session(
                db=db,
                source_edge_session_id=active_edge_session.edge_session_id,
                target_edge_session_id=new_edge_session.edge_session_id,
                user_id=event.user_id,
                similarity_threshold=self.similarity_threshold,
                exclude_note_id=event.note_id,
            )

        inserted_edge_count = 0
        for note1_id, note2_id, score in pair_scores:
            has_manual_override = self.edge_repo.pair_has_manual_override(
                db, event.user_id, note1_id, note2_id
            )
            self.edge_repo.upsert_edge(
                db=db,
                edge_session_id=new_edge_session.edge_session_id,
                note1_id=note1_id,
                note2_id=note2_id,
                similarity_score=score,
                is_auto_connected=(score >= self.similarity_threshold) and not has_manual_override,
            )
            inserted_edge_count += 1

        clustering_session = self.clustering_repo.get_active_session_by_user_id(db, event.user_id)
        assigned_cluster_id: int | None = None
        assignment_score: float | None = None

        if clustering_session is not None:
            clusters = self.clustering_repo.get_clusters_by_session_id(db, clustering_session.session_id)
            if clusters:
                assigned_cluster_id, assignment_score = self.clustering_service.assign_cluster(
                    note_embedding=embedding_row.embed1,
                    clusters=clusters,
                    normalize=True,
                )
                self.clustering_repo.upsert_note_cluster_mapping(
                    db=db,
                    note_id=event.note_id,
                    cluster_id=assigned_cluster_id,
                )

        db.commit()

        return {
            'note_id': event.note_id,
            'user_id': event.user_id,
            'edge_session_id': new_edge_session.edge_session_id,
            'previous_edge_session_id': (
                active_edge_session.edge_session_id if active_edge_session else None
            ),
            'copied_edge_count': copied_edge_count,
            'inserted_edge_count': inserted_edge_count,
            'similarity_threshold': self.similarity_threshold,
            'assigned_cluster_id': assigned_cluster_id,
            'assignment_score': assignment_score,
        }
