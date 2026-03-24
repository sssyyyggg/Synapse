from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel
import os

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings(BaseModel):
    APP_NAME: str = os.getenv("APP_NAME", "Synapse AI Worker")
    APP_VERSION: str = os.getenv("APP_VERSION", "0.5.0")
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", 8001))
    DEVICE: str = os.getenv("DEVICE", "cuda")

    MYSQL_HOST: str = os.getenv("MYSQL_HOST", "127.0.0.1")
    MYSQL_PORT: int = int(os.getenv("MYSQL_PORT", 3306))
    MYSQL_USER: str = os.getenv("MYSQL_USER", "root")
    MYSQL_PASSWORD: str = os.getenv("MYSQL_PASSWORD", "")
    MYSQL_DATABASE: str = os.getenv("MYSQL_DATABASE", "synapse")

    KAFKA_BOOTSTRAP_SERVERS: str = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
    KAFKA_NOTE_CREATED_TOPIC: str = os.getenv("KAFKA_NOTE_CREATED_TOPIC", "note-created")
    KAFKA_EMBEDDING_GENERATED_TOPIC: str = os.getenv(
        "KAFKA_EMBEDDING_GENERATED_TOPIC",
        "embedding-generated",
    )
    KAFKA_CONSUMER_GROUP: str = os.getenv("KAFKA_CONSUMER_GROUP", "ai-worker-group")

    EMBEDDING_MODEL_NAME: str = os.getenv(
        "EMBEDDING_MODEL_NAME",
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
    )

    SUMMARY_BASE_MODEL_NAME: str = os.getenv(
        "SUMMARY_BASE_MODEL_NAME",
        "Qwen/Qwen2.5-0.5B-Instruct",
    )
    SUMMARY_LORA_ADAPTER_NAME: str = os.getenv(
        "SUMMARY_LORA_ADAPTER_NAME",
        "aetin/qwen25-05b-kd-summarization-adapter",
    )

    SUMMARY_GPU_MEMORY_UTILIZATION: float = float(
        os.getenv("SUMMARY_GPU_MEMORY_UTILIZATION", 0.95)
    )
    SUMMARY_MAX_MODEL_LEN: int = int(os.getenv("SUMMARY_MAX_MODEL_LEN", 2048))
    SUMMARY_MAX_TOKENS: int = int(os.getenv("SUMMARY_MAX_TOKENS", 160))
    SUMMARY_TEMPERATURE: float = float(os.getenv("SUMMARY_TEMPERATURE", 0.0))
    SUMMARY_TOP_P: float = float(os.getenv("SUMMARY_TOP_P", 1.0))
    SUMMARY_DTYPE: str = os.getenv("SUMMARY_DTYPE", None)
    SUMMARY_QUANTIZATION: str = os.getenv("SUMMARY_QUANTIZATION", None)

    WARMUP_RUNS: int = int(os.getenv("WARMUP_RUNS", 10))

    RUN_BACKFILL_ON_STARTUP: bool = os.getenv("RUN_BACKFILL_ON_STARTUP", "false").lower() == "true"
    BACKFILL_MODE: str = os.getenv("BACKFILL_MODE", "missing")
    BACKFILL_LIMIT: int | None = (
        int(os.getenv("BACKFILL_LIMIT"))
        if os.getenv("BACKFILL_LIMIT")
        else None
    )

    @property
    def database_url(self) -> str:
        return (
            f"mysql+pymysql://{self.MYSQL_USER}:{self.MYSQL_PASSWORD}"
            f"@{self.MYSQL_HOST}:{self.MYSQL_PORT}/{self.MYSQL_DATABASE}"
            f"?charset=utf8mb4"
        )


settings = Settings()