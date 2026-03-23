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