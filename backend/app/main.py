"""CampusGPT FastAPI application entry point."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.core.config import settings
from app.database.connection import Base, SessionLocal, engine
from app.database.models import Document, Notification
from app.database.seed import seed_database
from app.routers import (
    academics,
    admin,
    analytics,
    announcements,
    attendance,
    auth,
    chat,
    creative,
    documents,
    notifications,
    search,
    study,
    tasks,
)
from app.services.vector_service import vector_store


def _ensure_schema_columns():
    """Safely add new nullable columns to existing tables without losing data."""
    insp = inspect(engine)
    migrations = [
        ("users", "avatar_url", "VARCHAR(500)"),
        ("chat_messages", "attachment_url", "VARCHAR(500)"),
        ("chat_messages", "attachment_name", "VARCHAR(255)"),
    ]
    with engine.begin() as conn:
        for table_name, col_name, col_type in migrations:
            if table_name not in insp.get_table_names():
                continue
            existing = {c["name"] for c in insp.get_columns(table_name)}
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}"))

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("campusgpt")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_schema_columns()
    db = SessionLocal()
    try:
        if settings.CLEAR_UPLOADS_ON_RESTART:
            from pathlib import Path

            custom_docs = db.query(Document).all()
            for d in custom_docs:
                fp = Path(d.file_path)
                if not fp.name.startswith("seed_"):
                    vector_store.delete_document(d.id)
                    if fp.exists():
                        fp.unlink(missing_ok=True)
                    db.query(Notification).filter(Notification.document_id == d.id).delete()
                    db.delete(d)
            # Clean any leftover orphan non-seed files inside upload_path
            for fp in settings.upload_path.iterdir():
                if fp.is_file() and not fp.name.startswith("seed_"):
                    fp.unlink(missing_ok=True)
            db.commit()

        seed_database(db)
        logger.info(
            "CampusGPT ready | DB=%s | Vector=%s | LLM=%s | Embeddings=%s",
            settings.DATABASE_URL.split("://")[0],
            vector_store.backend_name,
            settings.resolved_llm_provider,
            settings.resolved_embedding_provider,
        )
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Full-stack University AI Assistant backend with FastAPI, SQLAlchemy (PostgreSQL/SQLite), "
        "LangChain chunking, ChromaDB/persistent vector retrieval, JWT RBAC auth, and configurable LLM providers."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(documents.router)
app.include_router(academics.router)
app.include_router(announcements.router)
app.include_router(admin.router)
app.include_router(analytics.router)
app.include_router(notifications.router)
app.include_router(attendance.router)
app.include_router(tasks.router)
app.include_router(study.router)
app.include_router(search.router)
app.include_router(creative.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "vector_backend": vector_store.backend_name,
        "llm_provider": settings.resolved_llm_provider,
        "embedding_provider": settings.resolved_embedding_provider,
    }
