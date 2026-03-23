from __future__ import annotations

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.edge import Edge
from app.models.edge_session import EdgeSession
from app.models.manual_connect import ManualConnect
from app.models.manual_disconnect import ManualDisconnect


class EdgeRepository:
    @staticmethod
    def normalize_pair(note1_id: int, note2_id: int) -> tuple[int, int]:
        return tuple(sorted((note1_id, note2_id)))

    def get_active_edge_session_by_user_id(self, db: Session, user_id: int) -> EdgeSession | None:
        stmt = (
            select(EdgeSession)
            .where(
                EdgeSession.user_id == user_id,
                EdgeSession.is_active.is_(True),
            )
            .order_by(EdgeSession.created_at.desc(), EdgeSession.edge_session_id.desc())
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def deactivate_existing_sessions(self, db: Session, user_id: int) -> None:
        stmt = (
            update(EdgeSession)
            .where(
                EdgeSession.user_id == user_id,
                EdgeSession.is_active.is_(True),
            )
            .values(is_active=False)
        )
        db.execute(stmt)

    def create_edge_session(self, db: Session, user_id: int) -> EdgeSession:
        self.deactivate_existing_sessions(db, user_id)
        session = EdgeSession(user_id=user_id, is_active=True)
        db.add(session)
        db.flush()
        return session

    def get_edges_by_session_id(self, db: Session, edge_session_id: int) -> list[Edge]:
        stmt = select(Edge).where(Edge.edge_session_id == edge_session_id)
        return list(db.execute(stmt).scalars().all())

    def get_similarity_scores_by_session_id(self, db: Session, edge_session_id: int) -> list[float]:
        stmt = select(Edge.similarity_score).where(Edge.edge_session_id == edge_session_id)
        rows = db.execute(stmt).all()
        return [row[0] for row in rows]

    def pair_has_manual_override(self, db: Session, user_id: int, note1_id: int, note2_id: int) -> bool:
        left, right = self.normalize_pair(note1_id, note2_id)

        connect_stmt = select(ManualConnect.manual_connect_id).where(
            ManualConnect.user_id == user_id,
            (
                ((ManualConnect.note1_id == left) & (ManualConnect.note2_id == right))
                | ((ManualConnect.note1_id == right) & (ManualConnect.note2_id == left))
            ),
        ).limit(1)
        if db.execute(connect_stmt).scalar_one_or_none() is not None:
            return True

        disconnect_stmt = select(ManualDisconnect.manual_disconnect_id).where(
            ManualDisconnect.user_id == user_id,
            (
                ((ManualDisconnect.note1_id == left) & (ManualDisconnect.note2_id == right))
                | ((ManualDisconnect.note1_id == right) & (ManualDisconnect.note2_id == left))
            ),
        ).limit(1)
        return db.execute(disconnect_stmt).scalar_one_or_none() is not None

    def upsert_edge(
        self,
        db: Session,
        edge_session_id: int,
        note1_id: int,
        note2_id: int,
        similarity_score: float,
        is_auto_connected: bool,
    ) -> Edge:
        left, right = self.normalize_pair(note1_id, note2_id)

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

    def clone_edges_to_new_session(
        self,
        db: Session,
        source_edge_session_id: int,
        target_edge_session_id: int,
        user_id: int,
        similarity_threshold: float,
        exclude_note_id: int | None = None,
    ) -> int:
        source_edges = self.get_edges_by_session_id(db, source_edge_session_id)
        copied = 0

        for edge in source_edges:
            if exclude_note_id is not None and exclude_note_id in (edge.note1_id, edge.note2_id):
                continue

            has_manual_override = self.pair_has_manual_override(
                db, user_id, edge.note1_id, edge.note2_id
            )
            self.upsert_edge(
                db=db,
                edge_session_id=target_edge_session_id,
                note1_id=edge.note1_id,
                note2_id=edge.note2_id,
                similarity_score=edge.similarity_score,
                is_auto_connected=(
                    (edge.similarity_score >= similarity_threshold) and not has_manual_override
                ),
            )
            copied += 1

        return copied
