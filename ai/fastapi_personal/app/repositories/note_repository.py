from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.note import Note
from app.models.note_embedding import NoteEmbedding


class NoteRepository:
    def get_note_by_id(self, db: Session, note_id: int) -> Note | None:
        stmt = select(Note).where(
            Note.note_id == note_id,
            Note.deleted_at.is_(None),
        )
        return db.execute(stmt).scalar_one_or_none()

    def get_note_embedding_by_note_id(self, db: Session, note_id: int) -> NoteEmbedding | None:
        stmt = select(NoteEmbedding).where(NoteEmbedding.note_id == note_id)
        return db.execute(stmt).scalar_one_or_none()

    def get_user_note_embeddings(
        self,
        db: Session,
        user_id: int,
    ) -> list[tuple[int, list[float]]]:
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
        return [(row[0], row[1]) for row in rows]

    def get_user_note_embeddings_excluding_note(
        self,
        db: Session,
        user_id: int,
        exclude_note_id: int,
    ) -> list[tuple[int, list[float]]]:
        stmt = (
            select(Note.note_id, NoteEmbedding.embed1)
            .join(NoteEmbedding, Note.note_id == NoteEmbedding.note_id)
            .where(
                Note.user_id == user_id,
                Note.deleted_at.is_(None),
                Note.note_id != exclude_note_id,
            )
            .order_by(Note.note_id.asc())
        )
        rows = db.execute(stmt).all()
        return [(row[0], row[1]) for row in rows]
