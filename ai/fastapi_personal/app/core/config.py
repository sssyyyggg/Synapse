from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_HOST: str = os.getenv("APP_HOST", "0.0.0.0")
    APP_PORT: int = int(os.getenv("APP_PORT", 8002))

    DB_HOST: str = os.getenv("DB_HOST", "synapse-mysql")
    DB_PORT: int = int(os.getenv("DB_PORT", 3306))
    DB_USER: str = os.getenv("DB_USER")
    DB_PASSWORD: str = os.getenv("DB_PASSWORD")
    DB_NAME: str = os.getenv("DB_NAME")
    

    KAFKA_EMBEDDING_TOPIC: str = os.getenv(
        "KAFKA_EMBEDDING_TOPIC",
        os.getenv("KAFKA_EMBEDDING_GENERATED_TOPIC", "embedding-generated"),
    )
    KAFKA_BOOTSTRAP_SERVERS: str = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")
    KAFKA_GROUP_ID: str = os.getenv(
        "KAFKA_GROUP_ID",
        os.getenv("KAFKA_CONSUMER_GROUP", "personal-service-group"),
    )
    KAFKA_SIMILARITY_EDGE_TOPIC: str = os.getenv(
        "KAFKA_SIMILARITY_EDGE_TOPIC",
        "similarity-edge-generated",
    )
    KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC: str = os.getenv(
        "KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC",
        "cluster-session-completed",
    )
    KAFKA_GROUP_ID: str = os.getenv(
        "KAFKA_GROUP_ID",
        "personal-service-group",
    )

    EVENT_WORKER_CONCURRENCY: int = int(os.getenv("EVENT_WORKER_CONCURRENCY", "4"))
    EVENT_MAX_PENDING_TASKS: int = int(os.getenv("EVENT_MAX_PENDING_TASKS", "32"))
    STARTUP_BACKFILL_ENABLED: bool = os.getenv("STARTUP_BACKFILL_ENABLED", "true").lower() in {
        "1",
        "true",
        "yes",
        "on",
    }

    # startup backfill 단일 실행 제어
    ENABLE_STARTUP_BACKFILL: bool = bool(os.getenv("ENABLE_STARTUP_BACKFILL", False))

    # 배치 판단 기준
    UNMAPPED_NOTE_RATIO_THRESHOLD: float = float(os.getenv("UNMAPPED_NOTE_RATIO_THRESHOLD", "0.10"))

    model_config = {
        "env_file": ".env",
        "extra": "ignore",
    }


settings = Settings()
