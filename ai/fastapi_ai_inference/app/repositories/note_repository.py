from sqlalchemy import text
from sqlalchemy.orm import Session

from app.schemas import NoteRow


def get_note_by_id(db: Session, note_id: int) -> NoteRow | None:
    query = text("""
        SELECT
            note_id,
            user_id,
            title,
            content,
            visibility
        FROM note
        WHERE note_id = :note_id
          AND deleted_at IS NULL
        LIMIT 1
    """)

    row = db.execute(query, {"note_id": note_id}).mappings().first()
    if not row:
        return None

    return NoteRow(
        note_id=row["note_id"],
        user_id=row["user_id"],
        title=row["title"],
        content=row["content"],
        visibility=row["visibility"],
    )