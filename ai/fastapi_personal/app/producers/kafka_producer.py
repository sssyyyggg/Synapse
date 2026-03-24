from __future__ import annotations

import json
from aiokafka import AIOKafkaProducer

from app.core.config import settings


class KafkaEventProducer:
    async def publish(self, topic: str, payload: dict) -> None:
        producer = AIOKafkaProducer(
            bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
            value_serializer=lambda v: json.dumps(v, default=str).encode("utf-8"),
        )
        await producer.start()
        try:
            await producer.send_and_wait(topic, payload)
        finally:
            await producer.stop()