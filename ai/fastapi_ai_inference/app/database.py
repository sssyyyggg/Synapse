from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.config import settings

engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_recycle=3600,
    future=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    future=True,
)


def check_mysql_connection() -> None:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    print(
        "[STARTUP][MYSQL] connection success "
        f"host={settings.MYSQL_HOST} port={settings.MYSQL_PORT} db={settings.MYSQL_DATABASE}"
    )


def ensure_ai_job_table() -> None:
    ddl = """
    CREATE TABLE IF NOT EXISTS ai_inference_job (
        job_id BIGINT AUTO_INCREMENT PRIMARY KEY,
        note_id BIGINT NOT NULL,
        user_id BIGINT NOT NULL,
        job_type VARCHAR(50) NOT NULL DEFAULT 'NOTE_EMBEDDING',
        status VARCHAR(20) NOT NULL,
        retry_count INT NOT NULL DEFAULT 0,
        error_message TEXT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        started_at TIMESTAMP NULL,
        finished_at TIMESTAMP NULL,
        UNIQUE KEY uq_ai_job_note_type (note_id, job_type)
    )
    """
    with engine.begin() as conn:
        conn.execute(text(ddl))
    print("[STARTUP][MYSQL] ensured table ai_inference_job")