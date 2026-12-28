"""CampusGPT FastAPI application entry point."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database.connection import Base, SessionLocal, engine
from app.database.models import Document, Notification
from app.database.seed import seed_database
from app.routers import (
    academics,
    admin,
    analytics,
    announcements,
    auth,
    chat,
    documents,
    notifications,
)
from app.services.vector_service import vector_store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("campusgpt")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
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
