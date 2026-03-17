from typing import List, Optional, Literal, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


JobType = Literal["embed", "summarize", "compose"]
JobStatus = Literal["queued", "running", "completed", "failed"]


class EmbedRequest(BaseModel):
    note_id: Optional[int] = None
    title: Optional[str] = None
    content: str
    user_id: Optional[int] = None
    visibility: Optional[Literal["PRIVATE", "PUBLIC"]] = None
    callback_url: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class SummarizeRequest(BaseModel):
    note_id: Optional[int] = None
    title: Optional[str] = None
    content: str
    callback_url: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class ComposeNote(BaseModel):
    note_id: Optional[int] = None
    title: Optional[str] = None
    content: str


class ComposeRequest(BaseModel):
    user_id: Optional[int] = None
    prompt: str
    notes: List[ComposeNote] = Field(default_factory=list)
    callback_url: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class JobCreateResponse(BaseModel):
    job_id: str
    job_type: JobType
    status: JobStatus


class JobResult(BaseModel):
    summary: Optional[str] = None
    embedding: Optional[List[float]] = None
    generated_markdown: Optional[str] = None


class JobResponse(BaseModel):
    job_id: str
    job_type: JobType
    status: JobStatus
    created_at: datetime
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    error: Optional[str] = None
    input_payload: Dict[str, Any]
    result: Optional[JobResult] = None


class CallbackPayload(BaseModel):
    job_id: str
    job_type: JobType
    status: JobStatus
    note_id: Optional[int] = None
    user_id: Optional[int] = None
    metadata: Optional[Dict[str, Any]] = None
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    finished_at: datetime