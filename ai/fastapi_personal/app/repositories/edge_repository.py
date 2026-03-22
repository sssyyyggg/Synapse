from __future__ import annotations

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.edge import Edge
from app.models.edge_session import EdgeSession


class EdgeRepository:
    def get_active_edge_session_by_user_id(self, db: Session, user_id: int) -> EdgeSession | None:
        stmt = (
            select(EdgeSession)
            .where(
                EdgeSession.user_id == user_id,
                EdgeSession.is_active.is_(True),
            )
            .order_by(EdgeSession.created_at.desc())
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def get_edges_by_session_id(self, db: Session, edge_session_id: int) -> list[Edge]:
        stmt = select(Edge).where(Edge.edge_session_id == edge_session_id)
        return list(db.execute(stmt).scalars().all())

    def get_similarity_scores_by_session_id(self, db: Session, edge_session_id: int) -> list[float]:
        stmt = select(Edge.similarity_score).where(Edge.edge_session_id == edge_session_id)
        rows = db.execute(stmt).all()
        return [row[0] for row in rows]

    def upsert_edge(
        self,
        db: Session,
        edge_session_id: int,
        note1_id: int,
        note2_id: int,
        similarity_score: float,
        is_auto_connected: bool,
    ) -> Edge:
        left, right = sorted([note1_id, note2_id])

        stmt = select(Edge).where(
            Edge.edge_session_id == edge_session_id,
            Edge.note1_id == left,
            Edge.note2_id == right,
        )
        edge = db.execute(stmt).scalar_one_or_none()

        if edge:
            edge.similarity_score = similarity_score
            edge.is_auto_connected = is_auto_connected
            db.add(edge)
            return edge

        edge = Edge(
            edge_session_id=edge_session_id,
            note1_id=left,
            note2_id=right,
            similarity_score=similarity_score,
            is_auto_connected=is_auto_connected,
        )
        db.add(edge)
        return edge

    def update_auto_connected_by_cutoff(
        self,
        db: Session,
        edge_session_id: int,
        cutoff: float,
    ) -> None:
        stmt = (
            update(Edge)
            .where(Edge.edge_session_id == edge_session_id)
            .values(is_auto_connected=(Edge.similarity_score >= cutoff))
        )
        db.execute(stmt)