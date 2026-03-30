from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.schemas.expand import ExpandAiRequest, ExpandAiResponse, InferClusterRequest, InferClusterResponse
from app.services.expand_service import ExpandService
from app.services.public_cluster_service import PublicClusterService

router = APIRouter(prefix='/api/ai/public', tags=['Public AI Services'])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post('/expand', response_model=ExpandAiResponse)
def expand_graph(request: ExpandAiRequest, db: Session = Depends(get_db)):
    service = ExpandService()
    return service.process_expand(db, request)


@router.post('/infer-cluster', response_model=InferClusterResponse)
def infer_public_cluster(request: InferClusterRequest, db: Session = Depends(get_db)):
    service = PublicClusterService()
    cluster_id = service.assign_note_to_nearest_public_cluster(db, request.noteId)
    print(f"[INFO] {request.noteId} assigned to cluster {cluster_id}")
    db.commit()
    return InferClusterResponse(clusterId=cluster_id)
