import json
import math
from sqlalchemy import text
from sqlalchemy.orm import Session


def validate_embedding(embedding: list[float]) -> None:
    if not isinstance(embedding, list):
        raise ValueError("embedding must be a list")

    if len(embedding) == 0:
        raise ValueError("embedding must not be empty")

    for i, value in enumerate(embedding):
        if not isinstance(value, (int, float)):
            raise ValueError(f"embedding[{i}] is not numeric: {value}")

        if not math.isfinite(value):
            raise ValueError(f"embedding[{i}] is not finite: {value}")


def upsert_note_embedding(
    db: Session,
    *,
    note_id: int,
    summary: str,
    embedding: list[float],
) -> None:
    if not isinstance(summary, str):
        raise ValueError("summary must be a string")

    summary = summary.strip()
    if not summary:
        raise ValueError("summary must not be empty")

    validate_embedding(embedding)

    query = text("""
        INSERT INTO note_embedding (
            note_id,
            summary,
            embed1,
            created_at,
            updated_at
        )
        VALUES (
            :note_id,
            :summary,
            CAST(:embed1 AS JSON),
            NOW(),
            NOW()
        )
        ON DUPLICATE KEY UPDATE
            summary = VALUES(summary),
            embed1 = VALUES(embed1),
            updated_at = NOW()
    """)

    db.execute(
        query,
        {
            "note_id": note_id,
            "summary": summary,
            "embed1": json.dumps(embedding, ensure_ascii=False),
        },
    )