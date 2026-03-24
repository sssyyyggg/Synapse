from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    KAFKA_EMBEDDING_TOPIC: str = os.getenv(
        "KAFKA_EMBEDDING_TOPIC",
        os.getenv("KAFKA_EMBEDDING_GENERATED_TOPIC", "embedding-generated"),
    )
    KAFKA_BOOTSTRAP_SERVERS: str = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")
    KAFKA_GROUP_ID: str = os.getenv(
        "KAFKA_GROUP_ID",
        os.getenv("KAFKA_CONSUMER_GROUP", "personal-service-group"),
    )
    SIMILARITY_THRESHOLD: float = float(os.getenv("SIMILARITY_THRESHOLD", "0.6"))
    KAFKA_SIMILARITY_EDGE_TOPIC: str = os.getenv(
        "KAFKA_SIMILARITY_EDGE_TOPIC",
        "similarity-edge-generated",
    )
    KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC: str = os.getenv(
        "KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC",
        "cluster-session-completed",
    )
    CLUSTER_BATCH_INTERVAL_SECONDS: int = int(os.getenv("CLUSTER_BATCH_INTERVAL_SECONDS", "300"))


settings = Settings()