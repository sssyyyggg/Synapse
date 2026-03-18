from __future__ import annotations
from typing import Any, Dict, Optional
import httpx

from app.config import settings


class CallbackClient:
    def __init__(self):
        self.timeout = settings.CALLBACK_TIMEOUT_SECONDS

    async def post_callback(self, callback_url: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        headers = {
            "Content-Type": "application/json",
            "X-Callback-Secret": settings.CALLBACK_SECRET,
            "X-Callback-Source": "synapse-ai-inference",
        }

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                callback_url,
                json=payload,
                headers=headers,
            )
            response.raise_for_status()
            return {
                "status_code": response.status_code,
                "text": response.text[:1000],
            }