from __future__ import annotations
import asyncio
from datetime import datetime
from typing import Any, Dict, Tuple

from app.job_store import InMemoryJobStore
from app.model_manager import ModelManager
from app.services.embed_service import EmbedService
from app.services.summary_service import SummaryService
from fastapi_ai_inference.app.services.warmup_service import ComposeService
from app.callback_client import CallbackClient


class GPUJobWorker:
    def __init__(
        self,
        job_store: InMemoryJobStore,
        model_manager: ModelManager,
        embed_service: EmbedService,
        summary_service: SummaryService,
        compose_service: ComposeService,
        callback_client: CallbackClient,
        max_queue_size: int = 100,
    ):
        self.job_store = job_store
        self.model_manager = model_manager
        self.embed_service = embed_service
        self.summary_service = summary_service
        self.compose_service = compose_service
        self.callback_client = callback_client
        self.queue: asyncio.Queue[Tuple[str, str, Dict[str, Any]]] = asyncio.Queue(maxsize=max_queue_size)
        self.worker_task: asyncio.Task | None = None
        self._stopped = False

    async def start(self):
        self.worker_task = asyncio.create_task(self._worker_loop())

    async def stop(self):
        self._stopped = True
        if self.worker_task:
            self.worker_task.cancel()
            try:
                await self.worker_task
            except asyncio.CancelledError:
                pass

    async def enqueue(self, job_id: str, job_type: str, payload: Dict[str, Any]):
        await self.queue.put((job_id, job_type, payload))

    async def _worker_loop(self):
        while not self._stopped:
            job_id, job_type, payload = await self.queue.get()
            callback_url = payload.get("callback_url")

            try:
                self.job_store.update_status(
                    job_id,
                    "running",
                    started_at=datetime.utcnow(),
                )

                if job_type == "embed":
                    result = self.embed_service.run(payload)
                elif job_type == "summarize":
                    result = self.summary_service.run(payload)
                elif job_type == "compose":
                    result = self.compose_service.run(payload)
                else:
                    raise ValueError(f"Unsupported job type: {job_type}")

                finished_at = datetime.utcnow()

                self.job_store.update_status(
                    job_id,
                    "completed",
                    result=result,
                    finished_at=finished_at,
                )

                if callback_url:
                    callback_payload = {
                        "job_id": job_id,
                        "job_type": job_type,
                        "status": "completed",
                        "note_id": payload.get("note_id"),
                        "user_id": payload.get("user_id"),
                        "metadata": payload.get("metadata"),
                        "result": result,
                        "error": None,
                        "finished_at": finished_at.isoformat(),
                    }
                    await self._safe_callback(callback_url, callback_payload)

            except Exception as e:
                finished_at = datetime.utcnow()

                self.job_store.update_status(
                    job_id,
                    "failed",
                    error=str(e),
                    finished_at=finished_at,
                )

                if callback_url:
                    callback_payload = {
                        "job_id": job_id,
                        "job_type": job_type,
                        "status": "failed",
                        "note_id": payload.get("note_id"),
                        "user_id": payload.get("user_id"),
                        "metadata": payload.get("metadata"),
                        "result": None,
                        "error": str(e),
                        "finished_at": finished_at.isoformat(),
                    }
                    await self._safe_callback(callback_url, callback_payload)

            finally:
                self.model_manager.clear_cuda_cache()
                self.queue.task_done()

    async def _safe_callback(self, callback_url: str, payload: Dict[str, Any]):
        try:
            await self.callback_client.post_callback(callback_url, payload)
        except Exception as callback_error:
            # callback 실패가 본 작업 자체를 실패로 뒤집지 않도록 로그만 남김
            print(f"[WARN] callback failed: url={callback_url}, error={callback_error}")