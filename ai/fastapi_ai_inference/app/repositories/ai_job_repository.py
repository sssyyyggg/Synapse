from sqlalchemy import text
from sqlalchemy.orm import Session


JOB_TYPE = "NOTE_EMBEDDING"


def enqueue_note_embedding_job(
    db: Session,
    *,
    note_id: int,
    user_id: int,
) -> bool:
    query = text("""
        INSERT IGNORE INTO ai_inference_job (
            note_id,
            user_id,
            job_type,
            status,
            retry_count,
            created_at,
            updated_at
        )
        VALUES (
            :note_id,
            :user_id,
            :job_type,
            'PENDING',
            0,
            NOW(),
            NOW()
        )
    """)
    result = db.execute(
        query,
        {
            "note_id": note_id,
            "user_id": user_id,
            "job_type": JOB_TYPE,
        },
    )
    return result.rowcount > 0


def fetch_next_pending_job(db: Session) -> dict | None:
    query = text("""
        SELECT
            job_id,
            note_id,
            user_id,
            job_type,
            status,
            retry_count
        FROM ai_inference_job
        WHERE status = 'PENDING'
          AND job_type = :job_type
        ORDER BY job_id ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
    """)
    row = db.execute(query, {"job_type": JOB_TYPE}).mappings().first()
    if not row:
        return None
    return dict(row)


def mark_job_processing(db: Session, *, job_id: int) -> None:
    query = text("""
        UPDATE ai_inference_job
        SET status = 'PROCESSING',
            started_at = NOW(),
            updated_at = NOW(),
            error_message = NULL
        WHERE job_id = :job_id
    """)
    db.execute(query, {"job_id": job_id})


def mark_job_done(db: Session, *, job_id: int) -> None:
    query = text("""
        UPDATE ai_inference_job
        SET status = 'DONE',
            finished_at = NOW(),
            updated_at = NOW(),
            error_message = NULL
        WHERE job_id = :job_id
    """)
    db.execute(query, {"job_id": job_id})


def mark_job_failed(db: Session, *, job_id: int, error_message: str) -> None:
    query = text("""
        UPDATE ai_inference_job
        SET status = 'FAILED',
            retry_count = retry_count + 1,
            finished_at = NOW(),
            updated_at = NOW(),
            error_message = :error_message
        WHERE job_id = :job_id
    """)
    db.execute(
        query,
        {
            "job_id": job_id,
            "error_message": error_message[:4000],
        },
    )