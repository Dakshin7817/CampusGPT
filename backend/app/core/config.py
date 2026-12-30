"""Application configuration loaded from environment variables."""
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "CampusGPT API"
    APP_VERSION: str = "1.0.0"

    # Database (PostgreSQL in Docker/prod; SQLite zero-config default locally)
    DATABASE_URL: str = "sqlite:///./campusgpt.db"

    # JWT / Auth
    JWT_SECRET_KEY: str = "campusgpt-dev-only-secret-change-before-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    REQUIRE_EDU_EMAIL: bool = False

    # CORS
    ALLOWED_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:3000,http://127.0.0.1:3000"
    )

    # Storage paths (relative to backend/ when running locally)
    UPLOAD_DIR: str = "../documents"
    CHROMA_PERSIST_DIR: str = "../chroma_db"
    MAX_UPLOAD_MB: int = 15

    # LLM & Embedding providers: auto | openai | gemini | local
    LLM_PROVIDER: str = "auto"
    EMBEDDING_PROVIDER: str = "auto"

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"

    # RAG tuning
    RAG_CHUNK_SIZE: int = 750
    RAG_CHUNK_OVERLAP: int = 120
    RAG_TOP_K: int = 4
    RAG_MIN_SCORE: float = 0.12

    SEED_DEMO_DATA: bool = True
    CLEAR_UPLOADS_ON_RESTART: bool = False

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @property
    def upload_path(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        p.mkdir(parents=True, exist_ok=True)
        return p.resolve()

    @property
    def chroma_path(self) -> Path:
        p = Path(self.CHROMA_PERSIST_DIR)
        p.mkdir(parents=True, exist_ok=True)
        return p.resolve()

    @property
    def resolved_llm_provider(self) -> str:
        choice = self.LLM_PROVIDER.strip().lower()
        if choice == "openai" and self.OPENAI_API_KEY:
            return "openai"
        if choice == "gemini" and self.GEMINI_API_KEY:
            return "gemini"
        if choice == "local":
            return "local"
        if self.OPENAI_API_KEY:
            return "openai"
        if self.GEMINI_API_KEY:
            return "gemini"
        return "local"

    @property
    def resolved_embedding_provider(self) -> str:
        choice = self.EMBEDDING_PROVIDER.strip().lower()
        if choice == "openai" and self.OPENAI_API_KEY:
            return "openai"
        if choice == "gemini" and self.GEMINI_API_KEY:
            return "gemini"
        if choice == "local":
            return "local"
        if self.OPENAI_API_KEY:
            return "openai"
        if self.GEMINI_API_KEY:
            return "gemini"
        return "local"


settings = Settings()
