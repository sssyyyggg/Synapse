import time
import threading
from sqlalchemy.orm import Session

from db import SessionLocal
from ai_client import get_ai_client
from note_repository import get_notes_by_ids
from job_repository import claim_next_job, mark_job_done, mark_job_failed
from llm_service import ask_llm



def worker_loop(poll_interval: float = 1.0):
    while True:
        job_id = None
        db: Session = SessionLocal()
        try:
            job = claim_next_job(db)
            if not job:
                time.sleep(poll_interval)
                continue

            job_id = int(job["job_id"])
            note_ids = job["note_ids"]
            user_prompt = job["user_prompt"]

            notes = get_notes_by_ids(db, note_ids)
            if not notes:
                raise ValueError("조회된 note가 없습니다.")

            found_ids = {note["note_id"] for note in notes}
            missing_ids = [nid for nid in note_ids if nid not in found_ids]
            if missing_ids:
                raise ValueError(f"일부 note_id를 찾을 수 없습니다: {missing_ids}")

            client = get_ai_client()
            # json response
            answer = ask_llm(client, notes, user_prompt)

            if not isinstance(answer, dict):
                raise ValueError("LLM result is not a JSON object")

            if "title" not in answer or "answer" not in answer:
                raise ValueError("LLM result must contain title and answer")

            mark_job_done(db, job_id, answer)

        except Exception as e:
            if job_id is not None:
                try:
                    mark_job_failed(db, job_id, str(e))
                except Exception:
                    pass
            time.sleep(poll_interval)
        finally:
            db.close()



def start_worker():
    thread = threading.Thread(target=worker_loop, daemon=True)
    thread.start()
    return thread
