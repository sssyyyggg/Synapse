from __future__ import annotations

import asyncio
import logging

from fastapi import FastAPI

from app.consumers.embedding_generated_consumer import EmbeddingGeneratedConsumer
from app.core.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="personal-calculation-service")

consumer = EmbeddingGeneratedConsumer()
consumer_task: asyncio.Task | None = None


@app.on_event("startup")
async def on_startup() -> None:
    global consumer_task
    consumer_task = asyncio.create_task(consumer.start())
    logger.info("app started")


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
        "consume_topic": settings.KAFKA_EMBEDDING_TOPIC,
        "produce_similarity_topic": settings.KAFKA_SIMILARITY_EDGE_TOPIC,
        "produce_cluster_topic": settings.KAFKA_CLUSTER_SESSION_COMPLETED_TOPIC,
    }