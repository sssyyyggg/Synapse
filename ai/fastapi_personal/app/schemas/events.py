from datetime import datetime
from pydantic import BaseModel


class EmbeddingGeneratedEvent(BaseModel):
    event_id: str
    event_type: str
    user_id: int
    note_id: int
    occurred_at: datetime