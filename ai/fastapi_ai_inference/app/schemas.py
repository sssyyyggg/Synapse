from typing import Optional, Literal, List
from pydantic import BaseModel


class NoteCreatedEvent(BaseModel):
    eventId: str
    eventType: Literal["note-created"]
    noteId: int
    userId: int
    visibility: Optional[str] = None
    createdAt: str


class EmbeddingGeneratedEvent(BaseModel):
    eventId: str
    eventType: Literal["embedding-generated"]
    noteId: int
    userId: int
    embeddingVersion: str
    summaryModelVersion: str
    generatedAt: str


class NoteRow(BaseModel):
    note_id: int
    user_id: int
    title: Optional[str]
    content: str
    visibility: Optional[str] = None


class EmbeddingResult(BaseModel):
    summary: str
    embedding: List[float]