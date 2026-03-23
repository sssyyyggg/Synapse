from __future__ import annotations

import json
import logging

from aiokafka import AIOKafkaConsumer

from app.core.config import settings
from app.core.database import SessionLocal
from app.schemas.events import EmbeddingGeneratedEvent
from app.services.personal_analysis_service import PersonalAnalysisService

logger = logging.getLogger(__name__)


class EmbeddingGeneratedConsumer:
    def __init__(self) -> None:
        self.consumer = AIOKafkaConsumer(
            settings.KAFKA_EMBEDDING_TOPIC,
            bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
            group_id=settings.KAFKA_GROUP_ID,
            value_deserializer=lambda m: json.loads(m.decode('utf-8')),
            enable_auto_commit=True,
            auto_offset_reset='latest',
        )
        self.service = PersonalAnalysisService(
            similarity_threshold=settings.SIMILARITY_THRESHOLD
        )

    async def start(self) -> None:
        await self.consumer.start()
        logger.info('embedding-generated consumer started')

        try:
            async for msg in self.consumer:
                await self.handle(msg.value)
        finally:
            await self.consumer.stop()

    async def handle(self, payload: dict) -> None:
        logger.info('Received payload: %s', payload)

        try:
            event = EmbeddingGeneratedEvent.model_validate(payload)
        except Exception:
            logger.exception('Invalid event payload')
            return

        db = SessionLocal()
        try:
            result = self.service.process_embedding_generated(db, event)
            logger.info('Processed event result: %s', result)
        except Exception:
            db.rollback()
            logger.exception('Failed to process embedding-generated')
        finally:
            db.close()
