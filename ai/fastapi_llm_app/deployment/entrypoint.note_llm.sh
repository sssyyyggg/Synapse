#!/bin/sh
set -e

echo "[ENTRYPOINT] Starting Note LLM FastAPI server..."

exec uvicorn main:app --host 0.0.0.0 --port 8003