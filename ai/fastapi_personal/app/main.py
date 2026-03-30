from __future__ import annotations

import asyncio
import logging

from fastapi import FastAPI

from app.batch.clustering_batch_service import ClusteringBatchService
from app.consumers.embedding_generated_consumer import EmbeddingGeneratedConsumer
from app.core.database import SessionLocal, engine
from app.models.user_private_threshold import UserPrivateThreshold
from app.services.startup_backfill_service import StartupBackfillService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="personal-calculation-service")

consumer: EmbeddingGeneratedConsumer | None = None
startup_backfill_service = StartupBackfillService()
clustering_batch_service = ClusteringBatchService()
consumer_task: asyncio.Task | None = None
startup_backfill_result: dict | None = None


@app.on_event("startup")
async def on_startup() -> None:
    global consumer, consumer_task, startup_backfill_result

    # threshold table 없으면 생성
    UserPrivateThreshold.__table__.create(bind=engine, checkfirst=True)

    startup_backfill_result = await startup_backfill_service.run()

    consumer = EmbeddingGeneratedConsumer()
    consumer_task = asyncio.create_task(consumer.start())
    logger.info("app started with startup_backfill_result=%s", startup_backfill_result)


@app.on_event("shutdown")
async def on_shutdown() -> None:
    global consumer_task

    if consumer_task:
        consumer_task.cancel()
        try:
            await consumer_task
        except asyncio.CancelledError:
            logger.info("consumer task cancelled")


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "personal-calculation-service",
        "startup_backfill": startup_backfill_result,
    }


@app.post("/admin/clustering/users/{user_id}/rebuild")
def rebuild_user_clustering(user_id: int) -> dict:
    db = SessionLocal()
    try:
        result = clustering_batch_service.recluster_user(db, user_id)
        db.commit()
        return {
            "status": "ok",
            "user_id": user_id,
            **result,
        }
    except Exception:
        db.rollback()
        logger.exception("failed to rebuild clustering for user_id=%s", user_id)
        raise
    finally:
        db.close()
