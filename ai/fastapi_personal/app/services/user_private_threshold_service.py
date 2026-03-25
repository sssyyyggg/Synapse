from __future__ import annotations

import math

from sqlalchemy.orm import Session

from app.repositories.user_private_threshold_repository import UserPrivateThresholdRepository

DEFAULT_THRESHOLD = 0.6
MIN_EDGE_COUNT_FOR_DYNAMIC_THRESHOLD = 5

# 정규분포에서 하위 20% 절단점 z-score
LOWER_20_PERCENT_Z = -0.8416212335729143


class UserPrivateThresholdService:
    def __init__(self) -> None:
        self.repo = UserPrivateThresholdRepository()

    def _calc_mean(self, values: list[float]) -> float:
        if not values:
            return 0.0
        return float(sum(values) / len(values))

    def _calc_population_std(self, values: list[float], mean: float) -> float:
        if not values:
            return 0.0
        variance = sum((x - mean) ** 2 for x in values) / len(values)
        return float(math.sqrt(variance))

    def recompute_and_upsert_for_user(self, db: Session, user_id: int) -> dict:
        scores = self.repo.get_similarity_scores_for_active_user_edges(db, user_id)
        edge_count = len(scores)

        mean = self._calc_mean(scores)
        std = self._calc_population_std(scores, mean)

        if edge_count < MIN_EDGE_COUNT_FOR_DYNAMIC_THRESHOLD:
            threshold = DEFAULT_THRESHOLD
        else:
            threshold = mean + LOWER_20_PERCENT_Z * std

        row = self.repo.upsert(
            db=db,
            user_id=user_id,
            threshold=threshold,
            mean=mean,
            std=std,
            edge_count=edge_count,
        )

        return {
            "user_id": row.user_id,
            "threshold": row.threshold,
            "mean": row.mean,
            "std": row.std,
            "edge_count": row.edge_count,
        }

    def backfill_missing_for_users(self, db: Session, user_ids: list[int]) -> int:
        missing_user_ids = self.repo.get_user_ids_missing_threshold(db, user_ids)

        created_count = 0
        for user_id in missing_user_ids:
            self.recompute_and_upsert_for_user(db, user_id)
            created_count += 1

        return created_count