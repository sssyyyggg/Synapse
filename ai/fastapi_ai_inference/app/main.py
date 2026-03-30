import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import settings
from app.database import check_mysql_connection, ensure_ai_job_table
from app.backfill_jobs import backfill_missing_only, backfill_stale_only, backfill_all
from app.kafka_client import build_kafka_consumer, build_kafka_producer, check_kafka_connection
from app.kafka_ingest_worker import KafkaIngestWorker
from app.gpu_job_worker import GPUJobWorker
from app.services.model_manager import ModelManager
from app.services.summary_service import SummaryService
from app.services.embed_service import EmbedService
from app.services.warmup_service import WarmupService


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        check_mysql_connection()
        ensure_ai_job_table()
    except Exception as e:
        print(f"[STARTUP][MYSQL] failed: {e}")
        raise

    try:
        await check_kafka_connection()
    except Exception as e:
        print(f"[STARTUP][KAFKA] failed: {e}")
        raise

    if settings.RUN_BACKFILL_ON_STARTUP:
        print(
            "[STARTUP][BACKFILL] start "
            f"mode={settings.BACKFILL_MODE}, limit={settings.BACKFILL_LIMIT}"
        )

        if settings.BACKFILL_MODE == "missing":
            backfill_missing_only(limit=settings.BACKFILL_LIMIT)
        elif settings.BACKFILL_MODE == "stale":
            backfill_stale_only(limit=settings.BACKFILL_LIMIT)
        elif settings.BACKFILL_MODE == "all":
            backfill_all(limit=settings.BACKFILL_LIMIT)
        else:
            raise ValueError(f"Invalid BACKFILL_MODE: {settings.BACKFILL_MODE}")

        print("[STARTUP][BACKFILL] done")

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
        quantization=settings.SUMMARY_QUANTIZATION,
    )
    embed_service = EmbedService(embedding_model)

    warmup_service = WarmupService(
        summary_service=summary_service,
        embed_service=embed_service,
        runs=settings.WARMUP_RUNS,
    )
    warmup_service.run()

    ingest_consumer = build_kafka_consumer()
    ingest_worker = KafkaIngestWorker(consumer=ingest_consumer)

    gpu_producer = build_kafka_producer()
    gpu_worker = GPUJobWorker(
        producer=gpu_producer,
        summary_service=summary_service,
        embed_service=embed_service,
        poll_interval=1.0,
    )

    ingest_task = asyncio.create_task(ingest_worker.start())
    gpu_task = asyncio.create_task(gpu_worker.start())

    app.state.ingest_worker = ingest_worker
    app.state.gpu_worker = gpu_worker
    app.state.ingest_task = ingest_task
    app.state.gpu_task = gpu_task

    try:
        yield
    finally:
        ingest_worker.stop()
        gpu_worker.stop()

        ingest_task.cancel()
        gpu_task.cancel()

        for task in (ingest_task, gpu_task):
            try:
                await task
            except asyncio.CancelledError:
                pass


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)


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