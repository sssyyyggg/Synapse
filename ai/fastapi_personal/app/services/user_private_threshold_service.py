from __future__ import annotations

from statistics import median

from sqlalchemy.orm import Session

from app.repositories.note_repository import NoteRepository
from app.repositories.user_private_threshold_repository import UserPrivateThresholdRepository
from app.services.similarity_service import SimilarityService

from app.core.timing import log_execution_time

DEFAULT_THRESHOLD = 0.6
MIN_EDGE_COUNT_FOR_DYNAMIC_THRESHOLD = 5
HOW_MUCH = 1

class UserPrivateThresholdService:
    def __init__(self) -> None:
        self.note_repo = NoteRepository()
        self.repo = UserPrivateThresholdRepository()
        self.similarity_service = SimilarityService()

    def _calc_median(self, values: list[float]) -> float:
        if not values:
            return 0.0
        return float(median(values))

    def _calc_mad(self, values: list[float], med: float) -> float:
        if not values:
            return 0.0
        abs_devs = [abs(x - med) for x in values]
        return float(median(abs_devs))

    def compute_from_all_pairs(self, db: Session, user_id: int) -> dict:
        note_embeddings = self.note_repo.get_user_note_embeddings(db, user_id)

        all_scores = self.similarity_service.score_all_pairs(
            note_embeddings=note_embeddings,
            normalize=True,
        )
        similarities = [float(score) for _, _, score in all_scores]
        edge_count = len(similarities)

        med = self._calc_median(similarities)
        mad = self._calc_mad(similarities, med)

        if edge_count < MIN_EDGE_COUNT_FOR_DYNAMIC_THRESHOLD:
            threshold = DEFAULT_THRESHOLD
        else:
            threshold = med + HOW_MUCH * mad

        return {
            "threshold": threshold,
            "mean": med,   # mean 컬럼에 median 저장
            "std": mad,    # std 컬럼에 MAD 저장
            "edge_count": edge_count,
            "all_scores": all_scores,
        }
    
    def recompute_and_upsert_for_user(self, db: Session, user_id: int) -> dict:
        result = self.compute_from_all_pairs(db, user_id)

        row = self.repo.upsert(
            db=db,
            user_id=user_id,
            threshold=result["threshold"],
            mean=result["mean"],
            std=result["std"],
            edge_count=result["edge_count"],
        )

        return {
            "user_id": row.user_id,
            "threshold": row.threshold,
            "mean": row.mean,
            "std": row.std,
            "edge_count": row.edge_count,
            "all_scores": result["all_scores"],
        }

    def backfill_missing_for_users(self, db: Session, user_ids: list[int]) -> int:
        missing_user_ids = self.repo.get_user_ids_missing_threshold(db, user_ids)

        created_count = 0
        for user_id in missing_user_ids:
            self.recompute_and_upsert_for_user(db, user_id)
            created_count += 1

        return created_count