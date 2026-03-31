from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8002

    DB_HOST: str = "synapse-mysql"
    DB_PORT: int = 3306
    DB_USER: str
    DB_PASSWORD: str
    DB_NAME: str

    KAFKA_EMBEDDING_TOPIC: str = "embedding-generated"
    KAFKA_BOOTSTRAP_SERVERS: str = "kafka:9092"
    KAFKA_GROUP_ID: str = "personal-service-group"
    KAFKA_SIMILARITY_EDGE_TOPIC: str = "similarity-edge-generated"
    KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC: str = "cluster-session-completed"

    EVENT_WORKER_CONCURRENCY: int = 4
    EVENT_MAX_PENDING_TASKS: int = 32
    STARTUP_BACKFILL_ENABLED: bool = True
    ENABLE_STARTUP_BACKFILL: bool = False
    UNMAPPED_NOTE_RATIO_THRESHOLD: float = 0.15

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )


settings = Settings()