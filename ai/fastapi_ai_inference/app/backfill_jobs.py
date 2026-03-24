from __future__ import annotations

import argparse
from sqlalchemy import text

from app.database import SessionLocal, ensure_ai_job_table
from app.repositories.ai_job_repository import enqueue_note_embedding_job


def backfill_missing_only(limit: int | None = None) -> int:
    db = SessionLocal()
    inserted_count = 0

    try:
        query = """
            SELECT n.note_id, n.user_id
            FROM note n
            LEFT JOIN note_embedding ne
              ON n.note_id = ne.note_id
            WHERE n.deleted_at IS NULL
              AND ne.note_id IS NULL
            ORDER BY n.note_id ASC
        """

        if limit is not None:
            query += " LIMIT :limit"
            rows = db.execute(text(query), {"limit": limit}).mappings().all()
        else:
            rows = db.execute(text(query)).mappings().all()

        print(f"[BACKFILL][MISSING] candidates={len(rows)}")

        for row in rows:
            inserted = enqueue_note_embedding_job(
                db,
                note_id=row["note_id"],
                user_id=row["user_id"],
            )
            if inserted:
                inserted_count += 1

        db.commit()
        print(f"[BACKFILL][MISSING] inserted_jobs={inserted_count}")
        return inserted_count

    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def backfill_stale_only(limit: int | None = None) -> int:
    db = SessionLocal()
    inserted_count = 0

    try:
        query = """
            SELECT n.note_id, n.user_id
            FROM note n
            JOIN note_embedding ne
              ON n.note_id = ne.note_id
            WHERE n.deleted_at IS NULL
              AND n.updated_at > ne.updated_at
            ORDER BY n.note_id ASC
        """

        if limit is not None:
            query += " LIMIT :limit"
            rows = db.execute(text(query), {"limit": limit}).mappings().all()
        else:
            rows = db.execute(text(query)).mappings().all()

        print(f"[BACKFILL][STALE] candidates={len(rows)}")

        for row in rows:
            inserted = enqueue_note_embedding_job(
                db,
                note_id=row["note_id"],
                user_id=row["user_id"],
            )
            if inserted:
                inserted_count += 1

        db.commit()
        print(f"[BACKFILL][STALE] inserted_or_reset_jobs={inserted_count}")
        return inserted_count

    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def backfill_all(limit: int | None = None) -> None:
    missing = backfill_missing_only(limit=limit)
    stale = backfill_stale_only(limit=limit)
    print(f"[BACKFILL][ALL] missing={missing}, stale={stale}")


def main():
    parser = argparse.ArgumentParser(description="Backfill ai_inference_job from existing notes")
    parser.add_argument(
        "--mode",
        choices=["missing", "stale", "all"],
        default="all",
        help="missing: embedding 없는 노트만, stale: note가 더 최신인 노트만, all: 둘 다",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="최대 처리 건수",
    )

    args = parser.parse_args()

    ensure_ai_job_table()

    if args.mode == "missing":
        backfill_missing_only(limit=args.limit)
    elif args.mode == "stale":
        backfill_stale_only(limit=args.limit)
    else:
        backfill_all(limit=args.limit)


if __name__ == "__main__":
    main()