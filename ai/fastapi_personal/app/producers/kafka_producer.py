from __future__ import annotations

import asyncio
import json
from typing import Any

from aiokafka import AIOKafkaProducer

from app.core.config import settings


class KafkaEventProducer:
    def __init__(self) -> None:
        self._producer: AIOKafkaProducer | None = None
        self._lock = asyncio.Lock()

    async def start(self) -> None:
        async with self._lock:
            if self._producer is not None:
                return
            self._producer = AIOKafkaProducer(
                bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
                value_serializer=lambda v: json.dumps(v, default=str).encode("utf-8"),
            )
            await self._producer.start()

    async def stop(self) -> None:
        async with self._lock:
            if self._producer is None:
                return
            producer = self._producer
            self._producer = None
            await producer.stop()

    async def publish(self, topic: str, payload: dict[str, Any]) -> None:
        if self._producer is None:
            await self.start()
        assert self._producer is not None
        await self._producer.send_and_wait(topic, payload)
        
    async def publish_once(self, topic: str, payload: dict[str, Any]) -> None:
        await self.start()
        try:
            assert self._producer is not None
            await self._producer.send_and_wait(topic, payload)
        finally:
            await self.stop()
