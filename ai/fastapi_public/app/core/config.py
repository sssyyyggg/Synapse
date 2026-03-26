from __future__ import annotations
import os
from dataclasses import dataclass

@dataclass(frozen=True)
class Settings:
    # Kafka Settings
    KAFKA_BOOTSTRAP_SERVERS: str = os.getenv('KAFKA_BOOTSTRAP_SERVERS', 'synapse_kafka:19092')
    # Spring이 새 Public 노트를 만들었을 때 던져줄 토픽 (예상)
    KAFKA_PUBLIC_EMBEDDING_TOPIC: str = os.getenv('KAFKA_PUBLIC_EMBEDDING_TOPIC', 'public-embedding-generated')
    # Public 서버만의 그룹 아이디
    KAFKA_GROUP_ID: str = os.getenv('KAFKA_GROUP_ID', 'public-service-group')
    
    # DB Settings (기본값 세팅)
    DB_USER: str = os.getenv('DB_USER', 'user')
    DB_PASSWORD: str = os.getenv('DB_PASSWORD', 'password')
    DB_HOST: str = os.getenv('DB_HOST', 'synapse_mysql')
    DB_PORT: str = os.getenv('DB_PORT', '3306')
    DB_NAME: str = os.getenv('DB_NAME', 'synapse_db')

    # backfill
    RUN_BACKFILL_ON_STARTUP: bool = os.getenv("RUN_BACKFILL_ON_STARTUP", "false").lower() == "true"

    @property
    def DATABASE_URL(self) -> str:
        return os.getenv(
            'DATABASE_URL',
            f'mysql+pymysql://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}?charset=utf8mb4'
        )

settings = Settings()