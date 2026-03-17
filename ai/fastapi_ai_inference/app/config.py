from pydantic import BaseModel
from pathlib import Path
from dotenv import load_dotenv
import os

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

class Settings(BaseModel):
    APP_NAME: str = "Synapse AI Inference Server"
    APP_VERSION: str = "0.4.0"
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", 8001))

    MAX_QUEUE_SIZE: int = int(os.getenv("MAX_QUEUE_SIZE", 100))
    JOB_RETENTION_SECONDS: int = int(os.getenv("JOB_RETENTION_SECONDS", 3600))

    EMBEDDING_MODEL_NAME: str = os.getenv(
        "EMBEDDING_MODEL_NAME",
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    )

    SUMMARY_BASE_MODEL_NAME: str = os.getenv(
        "SUMMARY_BASE_MODEL_NAME",
        "Qwen/Qwen2.5-0.5B-Instruct"
    )
    SUMMARY_LORA_ADAPTER_NAME: str = os.getenv(
        "SUMMARY_LORA_ADAPTER_NAME",
        "aetin/qwen25-05b-kd-summarization-adapter"
    )

    COMPOSE_MODEL_NAME: str = os.getenv(
        "COMPOSE_MODEL_NAME",
        "Qwen/Qwen2.5-0.5B-Instruct"
    )

    DEVICE: str = os.getenv("DEVICE", "cuda")
    CALLBACK_SECRET: str = os.getenv("CALLBACK_SECRET", "change-me")
    CALLBACK_TIMEOUT_SECONDS: float = float(os.getenv("CALLBACK_TIMEOUT_SECONDS", 10.0))

    SUMMARY_GPU_MEMORY_UTILIZATION: float = float(
        os.getenv("SUMMARY_GPU_MEMORY_UTILIZATION", 0.60)
    )
    SUMMARY_MAX_MODEL_LEN: int = int(
        os.getenv("SUMMARY_MAX_MODEL_LEN", 3072)
    )
    SUMMARY_MAX_TOKENS: int = int(
        os.getenv("SUMMARY_MAX_TOKENS", 160)
    )
    SUMMARY_TEMPERATURE: float = float(
        os.getenv("SUMMARY_TEMPERATURE", 0.0)
    )
    SUMMARY_TOP_P: float = float(
        os.getenv("SUMMARY_TOP_P", 1.0)
    )


settings = Settings()