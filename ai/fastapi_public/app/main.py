import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# 이전 답변에서 2개의 API(expand, infer-cluster)를 합쳐서 만든 통합 라우터
from app.routers import public_ai_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Synapse Public AI Service",
    description="Public Note Clustering & Expand Calculation API",
    version="1.0.0"
)

# CORS 설정 (Spring Boot 등 외부 서버에서 API를 찌를 때 오류가 나지 않도록 허용)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 라우터 등록 (Spring Boot가 호출할 API 엔드포인트들을 연결)
# 이제 POST /api/ai/public/expand 와 POST /api/ai/public/infer-cluster 가 활성화됩니다.
app.include_router(public_ai_router.router)

@app.get("/health")
def health_check():
    """
    서버 헬스체크용 API (Jenkins나 Docker가 서버 생존 여부를 확인할 때 사용)
    """
    logger.info("Health check requested")
    return {"status": "ok", "service": "fastapi_public"}