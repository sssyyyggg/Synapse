from __future__ import annotations

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user_private_threshold import UserPrivateThreshold


class UserPrivateThresholdRepository:
    def get_by_user_id(self, db: Session, user_id: int) -> UserPrivateThreshold | None:
        stmt = (
            select(UserPrivateThreshold)
            .where(UserPrivateThreshold.user_id == user_id)
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def exists_by_user_id(self, db: Session, user_id: int) -> bool:
        stmt = (
            select(UserPrivateThreshold.id)
            .where(UserPrivateThreshold.user_id == user_id)
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none() is not None

    def upsert(
        self,
        db: Session,
        user_id: int,
        threshold: float,
        mean: float,   # 실제로는 median 저장
        std: float,    # 실제로는 MAD 저장
        edge_count: int,
    ) -> UserPrivateThreshold:
        row = self.get_by_user_id(db, user_id)

        if row is None:
            row = UserPrivateThreshold(
                user_id=user_id,
                threshold=threshold,
                mean=mean,
                std=std,
                edge_count=edge_count,
                updated_at=datetime.now(),
            )
        else:
            row.threshold = threshold
            row.mean = mean
            row.std = std
            row.edge_count = edge_count
            row.updated_at = datetime.now()

        db.add(row)
        db.flush()
        return row

    def get_user_ids_missing_threshold(self, db: Session, candidate_user_ids: list[int]) -> list[int]:
        if not candidate_user_ids:
            return []

        stmt = select(UserPrivateThreshold.user_id).where(
            UserPrivateThreshold.user_id.in_(candidate_user_ids)
        )
        existing = {int(row[0]) for row in db.execute(stmt).all()}
        return [user_id for user_id in candidate_user_ids if user_id not in existing]