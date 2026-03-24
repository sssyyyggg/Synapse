from __future__ import annotations

import asyncio
import logging

from fastapi import FastAPI

from app.batch.clustering_batch_service import ClusteringBatchService
from app.consumers.embedding_generated_consumer import EmbeddingGeneratedConsumer
from app.core.config import settings
from app.core.database import SessionLocal

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="personal-calculation-service")

consumer: EmbeddingGeneratedConsumer | None = None
clustering_batch_service = ClusteringBatchService()

consumer_task: asyncio.Task | None = None
batch_task: asyncio.Task | None = None


async def run_clustering_batch_loop() -> None:
    while True:
        db = SessionLocal()
        try:
            result = clustering_batch_service.run_once(db)
            logger.info("clustering batch loop result: %s", result)
        except Exception:
            db.rollback()
            logger.exception("clustering batch loop failed")
        finally:
            db.close()

        await asyncio.sleep(settings.CLUSTER_BATCH_INTERVAL_SECONDS)


@app.on_event("startup")
async def on_startup() -> None:
    global consumer, consumer_task, batch_task

    consumer = EmbeddingGeneratedConsumer()
    consumer_task = asyncio.create_task(consumer.start())
    batch_task = asyncio.create_task(run_clustering_batch_loop())

    logger.info("app started")


@app.on_event("shutdown")
async def on_shutdown() -> None:
    global consumer_task, batch_task

    for task in [consumer_task, batch_task]:
        if task:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                logger.info("task cancelled")


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "personal-calculation-service",
        "consume_topic": settings.KAFKA_EMBEDDING_TOPIC,
        "produce_similarity_topic": settings.KAFKA_SIMILARITY_EDGE_TOPIC,
        "produce_cluster_topic": settings.KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC,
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