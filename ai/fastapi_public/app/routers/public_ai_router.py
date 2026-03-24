from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.schemas.expand import ExpandAiRequest, ExpandAiResponse, InferClusterRequest, InferClusterResponse
from app.services.expand_service import ExpandService

# router 이름 변경
router = APIRouter(prefix="/api/ai/public", tags=["Public AI Services"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# 1. 빅뱅(Expand) 그래프 생성 API
@router.post("/expand", response_model=ExpandAiResponse)
def expand_graph(request: ExpandAiRequest, db: Session = Depends(get_db)):
    service = ExpandService()
    return service.process_expand(db, request)

# 2. Public 클러스터 추론 API (Spring Boot의 WebClient가 호출할 API)
@router.post("/infer-cluster", response_model=InferClusterResponse)
def infer_public_cluster(request: InferClusterRequest, db: Session = Depends(get_db)):
    # TODO: 
    # 1. request.noteId 로 임베딩 조회
    # 2. DB에서 현재 활성화된 Public Cluster의 Centroid들 모두 조회
    # 3. 코사인 유사도 연산으로 가장 가까운 클러스터 ID 찾기
    # 4. return InferClusterResponse(clusterId=찾은_아이디)
    
    # 임시 반환값 (실제 로직은 서비스 파일로 분리해서 구현하시면 됩니다)
    return InferClusterResponse(clusterId=1)