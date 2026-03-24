from datetime import datetime
from pydantic import BaseModel


class EmbeddingGeneratedEvent(BaseModel):
    event_id: str
    event_type: str
    user_id: int
    note_id: int
    occurred_at: datetime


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