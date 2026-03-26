import asyncio
import traceback
from datetime import datetime, timezone
from uuid import uuid4

from app.config import settings
from app.database import SessionLocal
from app.repositories.ai_job_repository import (
    fetch_next_pending_job,
    mark_job_processing,
    mark_job_done,
    mark_job_failed,
)
from app.repositories.note_repository import get_note_by_id
from app.repositories.embedding_repository import upsert_note_embedding


class GPUJobWorker:
    def __init__(self, *, producer, summary_service, embed_service, poll_interval: float = 1.0):
        self.producer = producer
        self.summary_service = summary_service
        self.embed_service = embed_service
        self.poll_interval = poll_interval
        self._running = False

    async def start(self):
        self._running = True
        await self.producer.start()
        print("[GPU][WORKER] producer started")

        try:
            while self._running:
                job = await asyncio.to_thread(self._claim_next_job)
                if not job:
                    await asyncio.sleep(self.poll_interval)
                    continue

                job_id = job["job_id"]
                note_id = job["note_id"]
                user_id = job["user_id"]

                print(f"[GPU][WORKER] claimed job_id={job_id}, note_id={note_id}, user_id={user_id}")

                try:
                    await self._process_job(job_id=job_id, note_id=note_id, user_id=user_id)
                except Exception as e:
                    print(f"[GPU][WORKER][ERROR] job failed: job_id={job_id}, error={e}")
                    traceback.print_exc()
                    await asyncio.to_thread(self._fail_job, job_id, str(e))

        finally:
            await self.producer.stop()
            print("[GPU][WORKER] producer stopped")

    def stop(self):
        self._running = False

    def _claim_next_job(self):
        db = SessionLocal()
        try:
            with db.begin():
                job = fetch_next_pending_job(db)
                if not job:
                    return None
                mark_job_processing(db, job_id=job["job_id"])
            return job
        finally:
            db.close()

    def _fail_job(self, job_id: int, error_message: str):
        db = SessionLocal()
        try:
            with db.begin():
                mark_job_failed(db, job_id=job_id, error_message=error_message)
        finally:
            db.close()

    async def _process_job(self, *, job_id: int, note_id: int, user_id: int):
        note = await asyncio.to_thread(self._load_note, note_id)
        if note is None:
            print(f"[GPU][WORKER][SKIP] note not found: note_id={note_id}")
            await asyncio.to_thread(self._fail_job, job_id, f"note not found: note_id={note_id}")
            return

        source_content = (note.content or "").strip()

        if len(source_content) < 200:
            summary = source_content
        else:
            summary = await asyncio.to_thread(
                self.summary_service.summarize,
                title=note.title,
                content=source_content,
            )

        embedding = await asyncio.to_thread(
            self.embed_service.embed,
            title=note.title,
            content=summary,
        )

        print(
            "[GPU][SUMMARY] embedding-generated ready: "
            f"user_id={user_id}, note_id={note_id}, \n\n[summary]={summary}\n\n"
            f"[source_content]={source_content}"
        )

        await asyncio.to_thread(
            self._save_embedding,
            note_id,
            summary,
            embedding,
        )

        out_event = {
            "eventId": str(uuid4()),
            "eventType": "embedding-generated",
            "noteId": note_id,
            "userId": user_id,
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
            "[GPU][WORKER] embedding-generated published: "
            f"note_id={note_id}, partition={metadata.partition}, offset={metadata.offset}"
        )
        print("=" * 50)
        print("=" * 50)

        await asyncio.to_thread(self._mark_done, job_id)

    def _load_note(self, note_id: int):
        db = SessionLocal()
        try:
            return get_note_by_id(db, note_id)
        finally:
            db.close()

    def _save_embedding(self, note_id: int, summary: str, embedding: list[float]):
        db = SessionLocal()
        try:
            with db.begin():
                upsert_note_embedding(
                    db,
                    note_id=note_id,
                    summary=summary,
                    embedding=embedding,
                )
        finally:
            db.close()

    def _mark_done(self, job_id: int):
        db = SessionLocal()
        try:
            with db.begin():
                mark_job_done(db, job_id=job_id)
        finally:
            db.close()