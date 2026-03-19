from __future__ import annotations
from typing import Dict, Optional, Any
from datetime import datetime, timedelta
from threading import Lock
import uuid

from app.schemas import JobResponse


class InMemoryJobStore:
    def __init__(self):
        self._jobs: Dict[str, JobResponse] = {}
        self._lock = Lock()

    def create_job(self, job_type: str, input_payload: Dict[str, Any]) -> JobResponse:
        job_id = str(uuid.uuid4())
        job = JobResponse(
            job_id=job_id,
            job_type=job_type,  # type: ignore
            status="queued",
            created_at=datetime.utcnow(),
            input_payload=input_payload,
            result=None,
        )
        with self._lock:
            self._jobs[job_id] = job
        return job

    def get_job(self, job_id: str) -> Optional[JobResponse]:
        with self._lock:
            return self._jobs.get(job_id)

    def update_status(
        self,
        job_id: str,
        status: str,
        *,
        error: Optional[str] = None,
        result: Optional[dict] = None,
        started_at: Optional[datetime] = None,
        finished_at: Optional[datetime] = None,
    ) -> Optional[JobResponse]:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return None

            job.status = status  # type: ignore
            if error is not None:
                job.error = error
            if result is not None:
                from app.schemas import JobResult
                job.result = JobResult(**result)
            if started_at is not None:
                job.started_at = started_at
            if finished_at is not None:
                job.finished_at = finished_at
            return job

    def cleanup(self, retention_seconds: int) -> None:
        cutoff = datetime.utcnow() - timedelta(seconds=retention_seconds)
        with self._lock:
            delete_ids = [
                job_id for job_id, job in self._jobs.items()
                if job.finished_at is not None and job.finished_at < cutoff
            ]
            for job_id in delete_ids:
                del self._jobs[job_id]