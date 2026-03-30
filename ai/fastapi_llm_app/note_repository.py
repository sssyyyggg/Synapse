from typing import List, Dict, Any
from sqlalchemy import text
from sqlalchemy.orm import Session
from config import settings



def get_notes_by_ids(db: Session, note_ids: List[int]) -> List[Dict[str, Any]]:
    if not note_ids:
        return []

    placeholders = ", ".join([f":id_{i}" for i in range(len(note_ids))])
    params = {f"id_{i}": note_id for i, note_id in enumerate(note_ids)}

    order_clause = ", ".join([f":id_{i}" for i in range(len(note_ids))])

    query = text(
        f"""
        SELECT
            {settings.NOTE_ID_COLUMN} AS note_id,
            {settings.NOTE_CONTENT_COLUMN} AS content,
            {settings.NOTE_TITLE_COLUMN} AS title

        FROM {settings.NOTE_TABLE}
        WHERE {settings.NOTE_ID_COLUMN} IN ({placeholders})
        ORDER BY FIELD({settings.NOTE_ID_COLUMN}, {order_clause})
        """
    )

    rows = db.execute(query, params).mappings().all()
    return [dict(row) for row in rows]
