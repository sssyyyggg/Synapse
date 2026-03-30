import traceback
from datetime import datetime, timezone
from uuid import uuid4

from app.database import SessionLocal
from app.schemas import NoteCreatedEvent
from app.repositories.note_repository import get_note_by_id
from app.repositories.embedding_repository import upsert_note_embedding
from app.services.summary_service import SummaryService
from app.services.embed_service import EmbedService
from app.config import settings


class AIKafkaConsumerWorker:
    def __init__(self, *, consumer, producer, summary_service: SummaryService, embed_service: EmbedService):
        self.consumer = consumer
        self.producer = producer
        self.summary_service = summary_service
        self.embed_service = embed_service
        self._running = False

    async def start(self):
        self._running = True
        await self.consumer.start()
        await self.producer.start()
        print("[KAFKA] consumer started")
        print("[KAFKA] producer started")
        print(f"[KAFKA] subscribed topics={self.consumer.subscription()}")

        # group join / partition assignment가 끝날 시간을 잠깐 준 뒤
        import asyncio
        await asyncio.sleep(2)
        print(f"[KAFKA] assignment={self.consumer.assignment()}")
        try:
            while self._running:
                print("[KAFKA] waiting for message...")
                msg = await self.consumer.getone()
                print(
                    f"[KAFKA] raw message received: "
                    f"topic={msg.topic}, partition={msg.partition}, offset={msg.offset}, key={msg.key}, value={msg.value}"
                )

                payload = msg.value
                print(f"[KAFKA] value...{payload}")
                try:
                    event = NoteCreatedEvent(**payload)
                    print(f"[KAFKA] parsed NoteCreatedEvent: {event}")
                    await self.process_note_created(event)
                    await self.consumer.commit()
                    print(f"[KAFKA] committed offset for note_id={event.noteId}")
                except Exception as e:
                    print(f"[ERROR] failed to process message: {e}")
                    traceback.print_exc()
        finally:
            await self.consumer.stop()
            await self.producer.stop()
            print("[KAFKA] consumer stopped")
            print("[KAFKA] producer stopped")

    def stop(self):
        self._running = False

    async def process_note_created(self, event: NoteCreatedEvent):
        print(f"[PROCESS] note-created received: note_id={event.noteId}, user_id={event.userId}")

        db = SessionLocal()
        try:
            note = get_note_by_id(db, event.noteId)
            if note is None:
                raise ValueError(f"note not found: note_id={event.noteId}")

            summary = self.summary_service.summarize(
                title=note.title,
                content=note.content,
            )
            embedding = self.embed_service.embed(
                title=note.title,
                content=note.content,
            )

            upsert_note_embedding(
                db,
                note_id=note.note_id,
                summary=summary,
                embedding=embedding,
            )
            db.commit()

            out_event = {
                "eventId": str(uuid4()),
                "eventType": "embedding-generated",
                "noteId": note.note_id,
                "userId": note.user_id,
                "embeddingVersion": settings.EMBEDDING_MODEL_NAME,
                "summaryModelVersion": (
                    f"{settings.SUMMARY_BASE_MODEL_NAME}"
                    f"+{settings.SUMMARY_LORA_ADAPTER_NAME}"
                ),
                "generatedAt": datetime.now(timezone.utc).isoformat(),
            }

            metadata = await self.producer.send_and_wait(
                settings.KAFKA_EMBEDDING_GENERATED_TOPIC,
                value=out_event,
            )

            print(
                "[PROCESS] embedding-generated published: "
                f"note_id={note.note_id}, partition={metadata.partition}, offset={metadata.offset}"
            )

        except Exception:
            db.rollback()
            raise
        finally:
            db.close()