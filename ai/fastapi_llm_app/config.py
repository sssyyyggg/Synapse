import os
from pathlib import Path
from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH)


class Settings:
    def __init__(self):
        # FastAPI
        self.APP_NAME = os.getenv("APP_NAME", "synapse-note-llm-api")
        self.APP_HOST = os.getenv("APP_HOST", "0.0.0.0")
        self.APP_PORT = int(os.getenv("APP_PORT", "8003"))
        self.APP_DEBUG = os.getenv("APP_DEBUG", "True").lower() == "true"

        # MySQL
        self.MYSQL_HOST = os.getenv("MYSQL_HOST")
        self.MYSQL_PORT = int(os.getenv("MYSQL_PORT", "3306"))
        self.MYSQL_USER = os.getenv("MYSQL_USER")
        self.MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD")
        self.MYSQL_DATABASE = os.getenv("MYSQL_DATABASE")

        # note table / column names
        self.NOTE_TABLE = os.getenv("NOTE_TABLE", "note")
        self.NOTE_ID_COLUMN = os.getenv("NOTE_ID_COLUMN", "note_id")
        self.NOTE_CONTENT_COLUMN = os.getenv("NOTE_CONTENT_COLUMN", "content")
        self.NOTE_TITLE_COLUMN = os.getenv("NOTE_TITLE_COLUMN", "title")

        # OpenAI / GMS
        self.GMS_BASE_URL = os.getenv(
            "GMS_BASE_URL",
            "https://gms.ssafy.io/gmsapi/api.openai.com/v1"
        )
        self.OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
        self.OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-5-mini")

        # prompt safety
        self.MAX_NOTE_COUNT = int(os.getenv("MAX_NOTE_COUNT", "20"))
        self.MAX_CONTENT_CHARS_PER_NOTE = int(os.getenv("MAX_CONTENT_CHARS_PER_NOTE", "5000"))

        # 필수값 검증
        required_fields = {
            "MYSQL_HOST": self.MYSQL_HOST,
            "MYSQL_USER": self.MYSQL_USER,
            "MYSQL_PASSWORD": self.MYSQL_PASSWORD,
            "MYSQL_DATABASE": self.MYSQL_DATABASE,
            "OPENAI_API_KEY": self.OPENAI_API_KEY,
        }

        missing = [k for k, v in required_fields.items() if not v]
        if missing:
            raise RuntimeError(f"필수 환경변수가 없습니다: {missing}")


settings = Settings()