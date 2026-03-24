from sqlalchemy import text
from sqlalchemy.orm import Session


JOB_TYPE = "NOTE_EMBEDDING"


def enqueue_note_embedding_job(
    db: Session,
    *,
    note_id: int,
    user_id: int,
) -> bool:
    """
    새 job이면 insert,
    기존 job이면 다시 PENDING 상태로 갱신해서 재처리되게 함.
    반환값:
      - True  -> 새로 insert 됨
      - False -> 기존 row를 재활성화(update) 함
    """
    query = text("""
        INSERT INTO ai_inference_job (
            note_id,
            user_id,
            job_type,
            status,
            retry_count,
            error_message,
            started_at,
            finished_at,
            created_at,
            updated_at
        )
        VALUES (
            :note_id,
            :user_id,
            :job_type,
            'PENDING',
            0,
            NULL,
            NULL,
            NULL,
            NOW(),
            NOW()
        )
        ON DUPLICATE KEY UPDATE
            user_id = VALUES(user_id),
            status = 'PENDING',
            error_message = NULL,
            started_at = NULL,
            finished_at = NULL,
            updated_at = NOW()
    """)

    result = db.execute(
        query,
        {
            "note_id": note_id,
            "user_id": user_id,
            "job_type": JOB_TYPE,
        },
    )

    # MySQL rowcount:
    # 1 = insert
    # 2 = duplicate update
    return result.rowcount == 1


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