import traceback

from app.database import SessionLocal
from app.schemas import NoteCreatedEvent
from app.repositories.ai_job_repository import enqueue_note_embedding_job


class KafkaIngestWorker:
    def __init__(self, *, consumer):
        self.consumer = consumer
        self._running = False

    async def start(self):
        self._running = True
        await self.consumer.start()
        print("[KAFKA][INGEST] consumer started")
        print(f"[KAFKA][INGEST] subscribed topics={self.consumer.subscription()}")

        try:
            while self._running:
                print("[KAFKA][INGEST] waiting for message...")
                msg = await self.consumer.getone()
                print(
                    f"[KAFKA][INGEST] raw message received: "
                    f"topic={msg.topic}, partition={msg.partition}, offset={msg.offset}, "
                    f"key={msg.key}, value={msg.value}"
                )

                try:
                    event = NoteCreatedEvent(**msg.value)
                    print(f"[KAFKA][INGEST] parsed NoteCreatedEvent: {event}")

                    db = SessionLocal()
                    try:
                        inserted = enqueue_note_embedding_job(
                            db,
                            note_id=event.noteId,
                            user_id=event.userId,
                        )
                        db.commit()
                    except Exception:
                        db.rollback()
                        raise
                    finally:
                        db.close()

                    if inserted:
                        print(
                            f"[KAFKA][INGEST] job enqueued: "
                            f"note_id={event.noteId}, user_id={event.userId}"
                        )
                    else:
                        print(
                            f"[KAFKA][INGEST] duplicate job ignored: "
                            f"note_id={event.noteId}, user_id={event.userId}"
                        )

                    await self.consumer.commit()
                    print(f"[KAFKA][INGEST] committed offset for note_id={event.noteId}")

                except Exception as e:
                    print(f"[KAFKA][INGEST][ERROR] failed to process message: {e}")
                    traceback.print_exc()

        finally:
            await self.consumer.stop()
            print("[KAFKA][INGEST] consumer stopped")

    def stop(self):
        self._running = False