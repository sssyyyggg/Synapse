from __future__ import annotations

from sqlalchemy.orm import Session

from app.repositories.clustering_repository import ClusteringRepository
from app.repositories.edge_repository import EdgeRepository
from app.repositories.note_repository import NoteRepository
from app.schemas.events import EmbeddingGeneratedEvent
from app.services.clustering_service import ClusteringService
from app.services.similarity_service import SimilarityService


class PersonalAnalysisService:
    def __init__(self, keep_top_ratio: float = 0.7) -> None:
        self.keep_top_ratio = keep_top_ratio
        self.note_repo = NoteRepository()
        self.clustering_repo = ClusteringRepository()
        self.edge_repo = EdgeRepository()
        self.clustering_service = ClusteringService()
        self.similarity_service = SimilarityService()

    def process_embedding_generated(self, db: Session, event: EmbeddingGeneratedEvent) -> dict:
        note = self.note_repo.get_note_by_id(db, event.note_id)
        if note is None:
            raise ValueError(f"Note not found: {event.note_id}")

        if note.user_id != event.user_id:
            raise ValueError(
                f"user_id mismatch: note.user_id={note.user_id}, event.user_id={event.user_id}"
            )

        embedding_row = self.note_repo.get_note_embedding_by_note_id(db, event.note_id)
        if embedding_row is None:
            raise ValueError(f"Embedding not found for note_id={event.note_id}")

        new_embedding = embedding_row.embed1

        # 1) 기존 edge session 조회
        edge_session = self.edge_repo.get_active_edge_session_by_user_id(db, event.user_id)
        if edge_session is None:
            raise ValueError(f"Active edge session not found for user_id={event.user_id}")

        # 2) 새 노트 vs 기존 노트만 계산
        existing_embeddings = self.note_repo.get_user_note_embeddings_excluding_note(
            db=db,
            user_id=event.user_id,
            exclude_note_id=event.note_id,
        )

        new_scores = self.similarity_service.score_new_note_against_existing(
            new_note_id=event.note_id,
            new_embedding=new_embedding,
            candidate_embeddings=existing_embeddings,
            normalize=True,
        )

        # 3) 기존 similarity + 신규 similarity 합쳐서 cutoff 계산
        existing_scores = self.edge_repo.get_similarity_scores_by_session_id(
            db=db,
            edge_session_id=edge_session.edge_session_id,
        )
        merged_scores = existing_scores + [score for _, _, score in new_scores]

        cutoff = self.similarity_service.percentile_cutoff(
            scores=merged_scores,
            keep_top_ratio=self.keep_top_ratio,
        )

        # 4) 신규 edge 저장
        for note1_id, note2_id, score in new_scores:
            self.edge_repo.upsert_edge(
                db=db,
                edge_session_id=edge_session.edge_session_id,
                note1_id=note1_id,
                note2_id=note2_id,
                similarity_score=score,
                is_auto_connected=(score >= cutoff),
            )

        # 5) 기존 edge들의 auto flag 재판정
        self.edge_repo.refresh_auto_connected_flags(
            db=db,
            edge_session_id=edge_session.edge_session_id,
            cutoff=cutoff,
        )

        # 6) cluster assign
        clustering_session = self.clustering_repo.get_active_session_by_user_id(db, event.user_id)
        if clustering_session is None:
            raise ValueError(f"Active clustering session not found for user_id={event.user_id}")

        clusters = self.clustering_repo.get_clusters_by_session_id(db, clustering_session.session_id)
        if not clusters:
            raise ValueError(f"No clusters found for session_id={clustering_session.session_id}")

        assigned_cluster_id, assignment_score = self.clustering_service.assign_cluster(
            note_embedding=new_embedding,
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
            "note_id": event.note_id,
            "user_id": event.user_id,
            "edge_session_id": edge_session.edge_session_id,
            "cutoff": cutoff,
            "new_edge_count": len(new_scores),
            "assigned_cluster_id": assigned_cluster_id,
            "assignment_score": assignment_score,
        }