from __future__ import annotations

from datetime import datetime

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.edge import Edge
from app.models.edge_session import EdgeSession
from app.models.manual_connect import ManualConnect
from app.models.manual_disconnect import ManualDisconnect


class EdgeRepository:
    def _normalize_pair(self, note1_id: int, note2_id: int) -> tuple[int, int]:
        return tuple(sorted([note1_id, note2_id]))

    def get_active_edge_session_by_user_id(self, db: Session, user_id: int) -> EdgeSession | None:
        stmt = (
            select(EdgeSession)
            .where(
                EdgeSession.user_id == user_id,
                EdgeSession.is_active.is_(True),
            )
            .order_by(
                EdgeSession.created_at.desc(),
                EdgeSession.edge_session_id.desc(),
            )
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none()

    def deactivate_active_edge_sessions(self, db: Session, user_id: int) -> None:
        stmt = select(EdgeSession).where(
            EdgeSession.user_id == user_id,
            EdgeSession.is_active.is_(True),
        )
        rows = db.execute(stmt).scalars().all()
        for row in rows:
            row.is_active = False
            db.add(row)

    def create_edge_session(self, db: Session, user_id: int) -> EdgeSession:
        row = EdgeSession(
            user_id=user_id,
            created_at=datetime.now(),
            is_active=True,
        )
        db.add(row)
        db.flush()
        return row

    def get_edges_by_session_id(self, db: Session, edge_session_id: int) -> list[Edge]:
        stmt = (
            select(Edge)
            .where(Edge.edge_session_id == edge_session_id)
            .order_by(Edge.edge_id.asc())
        )
        return list(db.execute(stmt).scalars().all())

    def exists_manual_connect_pair(self, db: Session, user_id: int, note1_id: int, note2_id: int) -> bool:
        left, right = self._normalize_pair(note1_id, note2_id)
        stmt = (
            select(ManualConnect.manual_connect_id)
            .where(
                ManualConnect.user_id == user_id,
                or_(
                    (ManualConnect.note1_id == left) & (ManualConnect.note2_id == right),
                    (ManualConnect.note1_id == right) & (ManualConnect.note2_id == left),
                ),
            )
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none() is not None

    def exists_manual_disconnect_pair(self, db: Session, user_id: int, note1_id: int, note2_id: int) -> bool:
        left, right = self._normalize_pair(note1_id, note2_id)
        stmt = (
            select(ManualDisconnect.manual_disconnect_id)
            .where(
                ManualDisconnect.user_id == user_id,
                or_(
                    (ManualDisconnect.note1_id == left) & (ManualDisconnect.note2_id == right),
                    (ManualDisconnect.note1_id == right) & (ManualDisconnect.note2_id == left),
                ),
            )
            .limit(1)
        )
        return db.execute(stmt).scalar_one_or_none() is not None

    def decide_is_auto_connected(self, db: Session, user_id: int, note1_id: int, note2_id: int) -> bool:
        if self.exists_manual_connect_pair(db, user_id, note1_id, note2_id):
            return False
        if self.exists_manual_disconnect_pair(db, user_id, note1_id, note2_id):
            return False
        return True

    def upsert_edge(
        self,
        db: Session,
        edge_session_id: int,
        note1_id: int,
        note2_id: int,
        similarity_score: float,
        is_auto_connected: bool,
    ) -> Edge:
        left, right = self._normalize_pair(note1_id, note2_id)

        stmt = select(Edge).where(
            Edge.edge_session_id == edge_session_id,
            Edge.note1_id == left,
            Edge.note2_id == right,
        )
        row = db.execute(stmt).scalar_one_or_none()

        if row is None:
            row = Edge(
                edge_session_id=edge_session_id,
                note1_id=left,
                note2_id=right,
                similarity_score=similarity_score,
                is_auto_connected=is_auto_connected,
            )
        else:
            row.similarity_score = similarity_score
            row.is_auto_connected = is_auto_connected

        db.add(row)
        return row

    def copy_edges_to_new_session(self, db: Session, source_edge_session_id: int, target_edge_session_id: int) -> int:
        source_edges = self.get_edges_by_session_id(db, source_edge_session_id)

        for edge in source_edges:
            db.add(
                Edge(
                    edge_session_id=target_edge_session_id,
                    note1_id=edge.note1_id,
                    note2_id=edge.note2_id,
                    similarity_score=edge.similarity_score,
                    is_auto_connected=edge.is_auto_connected,
                )
            )

        db.flush()
        return len(source_edges)

    def refresh_auto_connected_flags(self, db: Session, user_id: int, edge_session_id: int) -> None:
        edges = self.get_edges_by_session_id(db, edge_session_id)
        for edge in edges:
            edge.is_auto_connected = self.decide_is_auto_connected(
                db=db,
                user_id=user_id,
                note1_id=edge.note1_id,
                note2_id=edge.note2_id,
            )
            db.add(edge)