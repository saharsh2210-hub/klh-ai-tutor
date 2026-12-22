"""Application settings loaded from environment variables (never hardcoded secrets)."""
from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
PROJECT_ROOT = BACKEND_DIR.parent

# Load backend/.env if present (never committed)
load_dotenv(BACKEND_DIR / ".env")


class Settings:
    APP_NAME: str = "KLH-AI Tutor"
    APP_TAGLINE: str = "One Tutor, Every Course"
    APP_VERSION: str = "1.0.0"

    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

    TTS_PROVIDER: str = os.getenv("TTS_PROVIDER", "browser").strip().lower()

    COURSES_DIR: Path = Path(os.getenv("COURSES_DIR", str(PROJECT_ROOT / "courses"))).resolve()
    DATA_DIR: Path = Path(os.getenv("DATA_DIR", str(BACKEND_DIR / "data"))).resolve()
    SQLITE_DB_PATH: Path = Path(os.getenv("SQLITE_DB_PATH", str(DATA_DIR / "klh_tutor.db"))).resolve()
    MEDIA_DIR: Path = DATA_DIR / "media"
    CHROMA_DIR: Path = DATA_DIR / "chroma"
    INDICES_DIR: Path = DATA_DIR / "indices"

    USE_CHROMADB: str = os.getenv("USE_CHROMADB", "auto").strip().lower()
    EMBEDDING_MODEL: str = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2").strip()

    MAX_UPLOAD_MB: int = int(os.getenv("MAX_UPLOAD_MB", "15"))
    ALLOWED_UPLOAD_EXT: set[str] = {
        ext.strip().lower()
        for ext in os.getenv("ALLOWED_UPLOAD_EXT", ".pdf,.txt,.md,.csv,.json").split(",")
        if ext.strip()
    }
    CORS_ORIGINS: list[str] = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if o.strip()
    ]
    DEMO_STUDENT_ID: str = os.getenv("DEMO_STUDENT_ID", "student-demo-01").strip()

    def ensure_dirs(self) -> None:
        self.DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
        self.CHROMA_DIR.mkdir(parents=True, exist_ok=True)
        self.INDICES_DIR.mkdir(parents=True, exist_ok=True)
        self.COURSES_DIR.mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_dirs()
