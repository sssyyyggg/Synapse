from functools import lru_cache
from openai import OpenAI
from config import settings


@lru_cache(maxsize=1)
def get_ai_client() -> OpenAI:
    """AI Client Singleton instance 생성"""
    print("Singleton AI Client를 생성합니다....")
    return OpenAI(
        api_key=settings.OPENAI_API_KEY,
        base_url=settings.GMS_BASE_URL,
    )
