from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from sqlalchemy.orm import Session

from config import settings
from db import SessionLocal
from schemas import (
    NotesAnswerJobCreateRequest,
    NotesAnswerJobCreateResponse,
    NotesAnswerJobStatusResponse,
)
from job_repository import create_job, get_job_by_id, ensure_job_table_exists
from worker import start_worker


@asynccontextmanager
async def lifespan(app: FastAPI):
    db: Session = SessionLocal()
    try:
        ensure_job_table_exists(db)
    finally:
        db.close()

    start_worker()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    debug=settings.APP_DEBUG,
    lifespan=lifespan,
)


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/notes/answer/jobs", response_model=NotesAnswerJobCreateResponse)
def create_answer_job(request: NotesAnswerJobCreateRequest):
    db: Session = SessionLocal()
    try:
        job_id = create_job(
            db=db,
            note_ids=request.note_ids,
            user_prompt=request.user_prompt,
        )
        return NotesAnswerJobCreateResponse(
            job_id=job_id,
            status="queued",
        )
    finally:
        db.close()


@app.get("/api/notes/answer/jobs/{job_id}", response_model=NotesAnswerJobStatusResponse)
def get_answer_job(job_id: int):
    db: Session = SessionLocal()
    try:
        job = get_job_by_id(db, job_id)
        if not job:
            raise HTTPException(status_code=404, detail="job not found")

        return NotesAnswerJobStatusResponse(
            job_id=job["job_id"],
            status=job["status"],
            created_at=job["created_at"].isoformat(sep=" ") if job["created_at"] else None,
            started_at=job["started_at"].isoformat(sep=" ") if job["started_at"] else None,
            finished_at=job["finished_at"].isoformat(sep=" ") if job["finished_at"] else None,
            result=job["result"],
            error_message=job["error_message"],
        )
    finally:
        db.close()
