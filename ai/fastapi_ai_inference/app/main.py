from contextlib import asynccontextmanager
from fastapi import FastAPI
import asyncio

from app.config import settings
from app.job_store import InMemoryJobStore
from app.model_manager import ModelManager
from app.gpu_worker import GPUJobWorker
from app.callback_client import CallbackClient
from app.services.embed_service import EmbedService
from app.services.summary_service import SummaryService
from app.services.compose_service import ComposeService
from app.routers.inference import router as inference_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    job_store = InMemoryJobStore()
    model_manager = ModelManager()
    callback_client = CallbackClient()

    embed_service = EmbedService(model_manager, settings.EMBEDDING_MODEL_NAME)

    summary_service = SummaryService(
    model_manager=model_manager,
    base_model_name=settings.SUMMARY_BASE_MODEL_NAME,
    lora_adapter_name=settings.SUMMARY_LORA_ADAPTER_NAME,
    gpu_memory_utilization=settings.SUMMARY_GPU_MEMORY_UTILIZATION,
    max_model_len=settings.SUMMARY_MAX_MODEL_LEN,
    max_tokens=settings.SUMMARY_MAX_TOKENS,
    temperature=settings.SUMMARY_TEMPERATURE,
    top_p=settings.SUMMARY_TOP_P,
)

    compose_service = ComposeService(
        model_manager,
        settings.COMPOSE_MODEL_NAME,
        settings.DEVICE,
    )

    gpu_worker = GPUJobWorker(
        job_store=job_store,
        model_manager=model_manager,
        embed_service=embed_service,
        summary_service=summary_service,
        compose_service=compose_service,
        callback_client=callback_client,
        max_queue_size=settings.MAX_QUEUE_SIZE,
    )

    app.state.job_store = job_store
    app.state.model_manager = model_manager
    app.state.gpu_worker = gpu_worker

    await gpu_worker.start()
    cleanup_task = asyncio.create_task(periodic_cleanup(job_store))

    try:
        yield
    finally:
        cleanup_task.cancel()
        await gpu_worker.stop()


async def periodic_cleanup(job_store: InMemoryJobStore):
    while True:
        await asyncio.sleep(300)
        job_store.cleanup(settings.JOB_RETENTION_SECONDS)


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.include_router(inference_router)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/health/ready")
async def ready():
    return {"status": "ready"}