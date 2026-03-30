from fastapi import APIRouter, HTTPException, Request
import asyncio

from app.schemas import (
    EmbedRequest,
    SummarizeRequest,
    ComposeRequest,
    JobCreateResponse,
    JobResponse,
)

router = APIRouter(prefix="/v1/inference", tags=["inference"])


async def _enqueue_job(request: Request, job_type: str, payload: dict) -> JobCreateResponse:
    job_store = request.app.state.job_store
    worker = request.app.state.gpu_worker

    job = job_store.create_job(job_type, payload)

    try:
        await worker.enqueue(job.job_id, job_type, payload)
    except asyncio.QueueFull:
        raise HTTPException(status_code=503, detail="GPU job queue is full")

    return JobCreateResponse(
        job_id=job.job_id,
        job_type=job_type,
        status="queued",
    )


@router.post("/embed", response_model=JobCreateResponse)
async def create_embed_job(payload: EmbedRequest, request: Request):
    return await _enqueue_job(request, "embed", payload.model_dump())


@router.post("/summarize", response_model=JobCreateResponse)
async def create_summary_job(payload: SummarizeRequest, request: Request):
    return await _enqueue_job(request, "summarize", payload.model_dump())


# @router.post("/compose", response_model=JobCreateResponse)
# async def create_compose_job(payload: ComposeRequest, request: Request):
#     return await _enqueue_job(request, "compose", payload.model_dump())
@router.post("/compose", response_model=JobCreateResponse)
async def create_compose_job(payload: ComposeRequest, request: Request):
    raise HTTPException(status_code=501, detail="compose is not enabled on this server")

@router.get("/jobs/{job_id}", response_model=JobResponse)
async def get_job(job_id: str, request: Request):
    job_store = request.app.state.job_store
    job = job_store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="job not found")
    return job