from pydantic import BaseModel, Field

class ExpandAiRequest(BaseModel):
    baseNoteId: int
    candidateNoteIds: list[int] = Field(..., min_length=1, max_length=500)
    # 👇 2개의 임계치 추가 (기본값 설정)
    appearanceThreshold: float = Field(default=0.5, description="등장 임계치: 베이스 노트와의 최소 유사도")
    connectionThreshold: float = Field(default=0.7, description="연결 임계치: 노드 간 간선을 긋기 위한 최소 유사도")

class AiNode(BaseModel):
    noteId: int
    title: str
    similarity: float # 베이스 노트와의 유사도

class AiEdge(BaseModel):
    fromNoteId: int
    toNoteId: int
    similarity: float

class ExpandAiResponse(BaseModel):
    nodes: list[AiNode]
    edges: list[AiEdge]
    
# --- (추가) Public 클러스터 추론용 DTO ---
class InferClusterRequest(BaseModel):
    noteId: int

class InferClusterResponse(BaseModel):
    clusterId: int