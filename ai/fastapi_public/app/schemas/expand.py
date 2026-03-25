from pydantic import BaseModel, Field

class ExpandAiRequest(BaseModel):
    baseNoteId: int
    candidateNoteIds: list[int] = Field(..., min_length=1, max_length=500)
    # Spring에서 보내던 임계치 파라미터 완전 삭제! (AI가 스스로 결정)

class AiNode(BaseModel):
    noteId: int
    title: str
    similarity: float

class AiEdge(BaseModel):
    fromNoteId: int
    toNoteId: int
    similarity: float

class ExpandAiResponse(BaseModel):
    nodes: list[AiNode]
    edges: list[AiEdge]
    threshold: float  # Spring Boot로 보내줄 '동적 연결 임계치'

# --- Public 클러스터 추론용 DTO ---
class InferClusterRequest(BaseModel):
    noteId: int

class InferClusterResponse(BaseModel):
    clusterId: int