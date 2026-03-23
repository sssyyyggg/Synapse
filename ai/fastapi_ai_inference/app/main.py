import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi import APIRouter

from app.config import settings
from app.kafka_client import build_kafka_consumer, build_kafka_producer, check_kafka_connection
from app.consumer import AIKafkaConsumerWorker
from app.services.model_manager import ModelManager
from app.services.summary_service import SummaryService
from app.services.embed_service import EmbedService
from app.services.warmup_service import WarmupService

from sqlalchemy import text
from app.database import engine, check_mysql_connection


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1) 외부 인프라 연결 확인
    try:
        check_mysql_connection()
    except Exception as e:
        print(f"[STARTUP][MYSQL] connection failed: {e}")
        raise

    try:
        await check_kafka_connection()
    except Exception as e:
        print(f"[STARTUP][KAFKA] connection failed: {e}")
        raise

    model_manager = ModelManager()

    embedding_model = model_manager.load_embedding_model(
        settings.EMBEDDING_MODEL_NAME,
        device=settings.DEVICE,
    )

    summary_service = SummaryService(
        model_manager=model_manager,
        base_model_name=settings.SUMMARY_BASE_MODEL_NAME,
        lora_adapter_name=settings.SUMMARY_LORA_ADAPTER_NAME,
        gpu_memory_utilization=settings.SUMMARY_GPU_MEMORY_UTILIZATION,
        max_model_len=settings.SUMMARY_MAX_MODEL_LEN,
        max_tokens=settings.SUMMARY_MAX_TOKENS,
        temperature=settings.SUMMARY_TEMPERATURE,
        top_p=settings.SUMMARY_TOP_P,
        dtype=settings.SUMMARY_DTYPE,
        quantization=settings.SUMMARY_QUANTIZATIOM,
    )
    embed_service = EmbedService(embedding_model)

    warmup_service = WarmupService(
        summary_service=summary_service,
        embed_service=embed_service,
        runs=settings.WARMUP_RUNS,
    )
    warmup_service.run()

    consumer = build_kafka_consumer()
    producer = build_kafka_producer()

    kafka_worker = AIKafkaConsumerWorker(
        consumer=consumer,
        producer=producer,
        summary_service=summary_service,
        embed_service=embed_service,
    )

    worker_task = asyncio.create_task(kafka_worker.start())

    app.state.model_manager = model_manager
    app.state.summary_service = summary_service
    app.state.embed_service = embed_service
    app.state.kafka_worker = kafka_worker
    app.state.worker_task = worker_task

    try:
        yield
    finally:
        kafka_worker.stop()
        worker_task.cancel()
        try:
            await worker_task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

@app.on_event("startup")
def startup_check():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }


@app.get("/health/ready")
async def ready():
    return {
        "status": "ready",
        "kafka_note_created_topic": settings.KAFKA_NOTE_CREATED_TOPIC,
        "kafka_embedding_generated_topic": settings.KAFKA_EMBEDDING_GENERATED_TOPIC,
        "embedding_model": settings.EMBEDDING_MODEL_NAME,
        "summary_base_model": settings.SUMMARY_BASE_MODEL_NAME,
        "summary_lora_adapter": settings.SUMMARY_LORA_ADAPTER_NAME,
    }


router = APIRouter()

@router.get("/health/db")
def health_db():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ok"}
    except Exception as e:
        return {"status": "fail", "detail": str(e)}