from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class EmbeddingGeneratedEvent(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    event_id: str = Field(alias="eventId")
    event_type: str = Field(alias="eventType")
    user_id: int = Field(alias="userId")
    note_id: int = Field(alias="noteId")
    occurred_at: datetime = Field(alias="generatedAt")

    embedding_version: str | None = Field(default=None, alias="embeddingVersion")
    summary_model_version: str | None = Field(default=None, alias="summaryModelVersion")


class SimilarityEdgeGeneratedEvent(BaseModel):
    event_id: str
    event_type: str
    user_id: int
    note_id: int
    edge_session_id: int
    mode: str  # "full" | "incremental"
    new_edge_count: int
    occurred_at: datetime


class ClusterSessionCompletedEvent(BaseModel):
    event_id: str
    event_type: str
    user_id: int
    session_id: int
    cluster_count: int
    assigned_count: int
    occurred_at: datetime