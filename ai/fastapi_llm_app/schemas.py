from typing import List, Optional, Literal
from pydantic import BaseModel, Field


JobStatus = Literal["queued", "running", "done", "failed"]


class NotesAnswerJobCreateRequest(BaseModel):
    note_ids: List[int] = Field(..., min_length=1)
    user_prompt: str = Field(..., min_length=1, max_length=1000)


class NotesAnswerJobCreateResponse(BaseModel):
    job_id: int
    status: JobStatus

class NotesAnswerResult(BaseModel):
    title: str
    answer: str

class NotesAnswerJobStatusResponse(BaseModel):
    job_id: int
    status: JobStatus
    created_at: str
    started_at: Optional[str] = None
    finished_at: Optional[str] = None
    result: Optional[NotesAnswerResult] = None
    error_message: Optional[str] = None