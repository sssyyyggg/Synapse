from __future__ import annotations

import logging
import time
from contextlib import contextmanager
from functools import wraps
from typing import Any, Callable

logger = logging.getLogger("app.timing")


def log_execution_time(label: str | None = None):
    """
    동기/비동기 함수 모두 지원하는 decorator
    """
    def decorator(func: Callable[..., Any]):
        name = label or func.__qualname__

        if hasattr(func, "__call__"):
            @wraps(func)
            async def async_wrapper(*args, **kwargs):
                start = time.perf_counter()
                try:
                    return await func(*args, **kwargs)
                finally:
                    elapsed = time.perf_counter() - start
                    logger.info("[TIMING] %s took %.3f sec", name, elapsed)

            @wraps(func)
            def sync_wrapper(*args, **kwargs):
                start = time.perf_counter()
                try:
                    return func(*args, **kwargs)
                finally:
                    elapsed = time.perf_counter() - start
                    logger.info("[TIMING] %s took %.3f sec", name, elapsed)

            # async 함수면 async wrapper 반환
            import inspect
            if inspect.iscoroutinefunction(func):
                return async_wrapper
            return sync_wrapper

        return func

    return decorator


@contextmanager
def timed_block(label: str):
    start = time.perf_counter()
    try:
        yield
    finally:
        elapsed = time.perf_counter() - start
        logger.info("[TIMING] %s took %.3f sec", label, elapsed)