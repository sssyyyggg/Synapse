import json
from aiokafka import AIOKafkaConsumer, AIOKafkaProducer

from app.config import settings


def build_kafka_consumer() -> AIOKafkaConsumer:
    return AIOKafkaConsumer(
        settings.KAFKA_NOTE_CREATED_TOPIC,
        bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
        group_id=settings.KAFKA_CONSUMER_GROUP,
        enable_auto_commit=False,
        value_deserializer=lambda m: json.loads(m.decode("utf-8")),
        auto_offset_reset="latest",
        session_timeout_ms=60000,
        heartbeat_interval_ms=15000,
        max_poll_interval_ms=300000,
    )


def build_kafka_producer() -> AIOKafkaProducer:
    return AIOKafkaProducer(
        bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
        value_serializer=lambda v: json.dumps(v, ensure_ascii=False).encode("utf-8"),
    )


async def check_kafka_connection() -> None:
    producer = build_kafka_producer()
    try:
        await producer.start()
        print(
            "[STARTUP][KAFKA] connection success "
            f"bootstrap={settings.KAFKA_BOOTSTRAP_SERVERS}"
        )
    finally:
        await producer.stop()