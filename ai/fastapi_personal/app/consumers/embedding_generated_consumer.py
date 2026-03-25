from __future__ import annotations

import json
import logging

from aiokafka import AIOKafkaConsumer

from app.core.config import settings
from app.core.database import SessionLocal
from app.producers.kafka_producer import KafkaEventProducer
from app.schemas.events import EmbeddingGeneratedEvent
from app.services.personal_analysis_service import PersonalAnalysisService

from app.core.timing import log_execution_time

logger = logging.getLogger(__name__)


class EmbeddingGeneratedConsumer:
    def __init__(self) -> None:
        self.consumer = AIOKafkaConsumer(
            settings.KAFKA_EMBEDDING_TOPIC,
            bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
            group_id=settings.KAFKA_GROUP_ID,
            value_deserializer=lambda m: json.loads(m.decode("utf-8")),
            enable_auto_commit=False,
            auto_offset_reset="latest",
        )
        self.service = PersonalAnalysisService()
        self.producer = KafkaEventProducer()

    async def start(self) -> None:
        await self.consumer.start()
        logger.info("embedding-generated consumer started")

        try:
            async for msg in self.consumer:
                success = await self.handle(msg.value)
                if success:
                    await self.consumer.commit()
        finally:
            await self.consumer.stop()

    @log_execution_time("EmbeddingGeneratedConsumer.handle")
    async def handle(self, payload: dict) -> bool:
        logger.info("Received payload: %s", payload)

        try:
            event = EmbeddingGeneratedEvent.model_validate(payload)
        except Exception:
            logger.exception("Invalid event payload")
            return True  # 잘못된 payload는 재시도해도 의미 없으므로 commit

        db = SessionLocal()
        try:
            result = self.service.process_embedding_generated(db, event)
            logger.info("Processed event result: %s", result)

            await self.producer.publish(
                settings.KAFKA_SIMILARITY_EDGE_TOPIC,
                {
                    "event_id": result["event_id"],
                    "event_type": "similarity-edge-generated",
                    "user_id": result["user_id"],
                    "note_id": result["note_id"],
                    "edge_session_id": result["edge_session_id"],
                    "mode": result["mode"],
                    "new_edge_count": result["new_edge_count"],
                    "occurred_at": result["occurred_at"],
                },
            )
            return True
        except Exception:
            db.rollback()
            logger.exception("Failed to process embedding-generated")
            return False
        finally:
            db.close()