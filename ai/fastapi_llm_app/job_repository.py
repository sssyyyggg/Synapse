import json
from typing import Optional, Dict, Any
from sqlalchemy import text
from sqlalchemy.orm import Session


JOB_TABLE_DDL = """
CREATE TABLE IF NOT EXISTS llm_answer_job (
    job_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NULL,
    status VARCHAR(20) NOT NULL,
    note_ids JSON NOT NULL,
    user_prompt TEXT NOT NULL,
    result JSON NULL,
    error_message TEXT NULL,
    retry_count INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    started_at DATETIME NULL,
    finished_at DATETIME NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (job_id),
    INDEX idx_llm_answer_job_status_created (status, created_at),
    INDEX idx_llm_answer_job_created_at (created_at)
)
"""


def ensure_job_table_exists(db: Session) -> None:
    db.execute(text(JOB_TABLE_DDL))
    db.commit()


def create_job(db: Session, note_ids: list[int], user_prompt: str, user_id: int | None = None) -> int:
    query = text("""
        INSERT INTO llm_answer_job (
            user_id, status, note_ids, user_prompt
        ) VALUES (
            :user_id, 'queued', :note_ids, :user_prompt
        )
    """)

    result = db.execute(
        query,
        {
            "user_id": user_id,
            "note_ids": json.dumps(note_ids, ensure_ascii=False),
            "user_prompt": user_prompt,
        },
    )
    db.commit()
    return int(result.lastrowid)


def get_job_by_id(db: Session, job_id: int) -> Optional[Dict[str, Any]]:
    query = text("""
        SELECT
            job_id,
            status,
            created_at,
            started_at,
            finished_at,
            result,
            error_message
        FROM llm_answer_job
        WHERE job_id = :job_id
    """)
    row = db.execute(query, {"job_id": job_id}).mappings().first()
    if not row:
        return None

    job = dict(row)
    raw_result = job.get("result")

    if raw_result is None:
        job["result"] = None
    elif isinstance(raw_result, str):
        job["result"] = json.loads(raw_result)
    else:
        job["result"] = raw_result

    return job


def claim_next_job(db: Session) -> Optional[Dict[str, Any]]:
    # 반드시 명시적 트랜잭션 안에서 점유한다.
    select_query = text("""
        SELECT
            job_id,
            user_id,
            note_ids,
            user_prompt
        FROM llm_answer_job
        WHERE status = 'queued'
        ORDER BY created_at ASC, job_id ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
    """)

    update_query = text("""
        UPDATE llm_answer_job
        SET
            status = 'running',
            started_at = NOW(),
            updated_at = NOW()
        WHERE job_id = :job_id
    """)

    with db.begin():
        row = db.execute(select_query).mappings().first()
        if not row:
            return None

        job_id = row["job_id"]
        db.execute(update_query, {"job_id": job_id})

    job = dict(row)
    raw_note_ids = job["note_ids"]
    job["note_ids"] = json.loads(raw_note_ids) if isinstance(raw_note_ids, str) else raw_note_ids
    return job


def mark_job_done(db: Session, job_id: int, result_payload: dict) -> None:
    query = text("""
        UPDATE llm_answer_job
        SET
            status = 'done',
            result = CAST(:result AS JSON),
            finished_at = NOW(),
            updated_at = NOW()
        WHERE job_id = :job_id
    """)
    db.execute(
        query,
        {
            "job_id": job_id,
            "result": json.dumps(result_payload, ensure_ascii=False),
        },
    )
    db.commit()



def mark_job_failed(db: Session, job_id: int, error_message: str) -> None:
    query = text("""
        UPDATE llm_answer_job
        SET
            status = 'failed',
            error_message = :error_message,
            finished_at = NOW(),
            updated_at = NOW()
        WHERE job_id = :job_id
    """)
    db.execute(query, {"job_id": job_id, "error_message": error_message[:4000]})
    db.commit()
