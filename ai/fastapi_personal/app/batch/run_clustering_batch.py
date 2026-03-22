from __future__ import annotations

import logging

from app.batch.clustering_batch_service import ClusteringBatchService
from app.core.database import SessionLocal

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def main() -> None:
    db = SessionLocal()
    try:
        service = ClusteringBatchService()
        result = service.run_once(db)
        logger.info("Batch result: %s", result)
    finally:
        db.close()


if __name__ == "__main__":
    main()