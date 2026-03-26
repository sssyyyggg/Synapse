from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.database import SessionLocal
from app.core.config import RUN_BACKFILL_ON_STARTUP
from app.routers import public_ai_router
from app.services.public_cluster_service import PublicClusterService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    db = SessionLocal()
    if RUN_BACKFILL_ON_STARTUP:
        try:
            logger.info('Starting public note cluster backfill...')
            PublicClusterService().backfill_public_note_cluster_mapping(db)
            logger.info('Public note cluster backfill completed')
        finally:
            db.close()
    yield


app = FastAPI(
    title='Synapse Public AI Service',
    description='Public Note Clustering & Expand Calculation API',
    version='1.0.0',
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

app.include_router(public_ai_router.router)


@app.get('/health')
def health_check():
    logger.info('Health check requested')
    return {'status': 'ok', 'service': 'fastapi_public'}
