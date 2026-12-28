"""Document upload, RBAC listing, text preview, download, re-index, and delete router."""
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.security import (
    allowed_access_levels_for_role,
    get_current_user,
    require_roles,
)
from app.database.connection import get_db
from app.database.models import Document, User
from app.routers.notifications import notify_users_for_access_level
from app.schemas import DocumentOut
from app.services.document_service import extract_full_text, validate_and_save_upload
from app.services.rag_service import index_document
from app.services.vector_service import vector_store

router = APIRouter(prefix="/api/documents", tags=["Documents & Knowledge Base"])


def _doc_out(d: Document) -> DocumentOut:
    return DocumentOut(
        id=d.id,
        title=d.title,
        filename=d.filename,
        mime_type=d.mime_type,
        file_size=d.file_size,
        department=d.department,
        category=d.category,
        access_level=d.access_level,
        status=d.status,
        error_message=d.error_message,
        chunk_count=d.chunk_count,
        uploaded_by_name=d.uploaded_by.full_name if d.uploaded_by else None,
        created_at=d.created_at,
        updated_at=d.updated_at,
    )


def _check_doc_access(doc: Document, user: User) -> None:
    role_name = user.role.name if user.role else "student"
    allowed = allowed_access_levels_for_role(role_name)
    if doc.access_level not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this document.",
        )


@router.get("", response_model=List[DocumentOut])
def list_documents(
    category: Optional[str] = Query(default=None),
    doc_status: Optional[str] = Query(default=None, alias="status"),
    q: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    role_name = user.role.name if user.role else "student"
    allowed = allowed_access_levels_for_role(role_name)
    query = db.query(Document).filter(Document.access_level.in_(allowed))
    if category and category != "all":
        query = query.filter(Document.category == category)
    if doc_status and doc_status != "all":
        query = query.filter(Document.status == doc_status)
    docs = query.order_by(Document.created_at.desc()).all()
    if q:
        ql = q.lower()
        docs = [d for d in docs if ql in d.title.lower() or ql in d.filename.lower() or ql in d.department.lower()]
    return [_doc_out(d) for d in docs]


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    department: str = Form(default="General"),
    category: str = Form(default="academic"),
    access_level: str = Form(default="student"),
    user: User = Depends(require_roles("admin", "faculty")),
    db: Session = Depends(get_db),
):
    if access_level not in {"public", "student", "faculty", "admin"}:
        raise HTTPException(status_code=400, detail="Invalid access_level.")
    role_name = user.role.name if user.role else "faculty"
    if role_name == "faculty" and access_level == "admin":
        raise HTTPException(status_code=403, detail="Faculty cannot create admin-only documents.")

    safe_name, dest, mime, size = validate_and_save_upload(file)
    doc = Document(
        title=title.strip() or Path(safe_name).stem.replace("_", " "),
        filename=safe_name,
        file_path=str(dest),
        mime_type=mime,
        file_size=size,
        department=department.strip() or "General",
        category=category.strip() or "academic",
        access_level=access_level,
        status="uploaded",
        uploaded_by_id=user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    try:
        index_document(db, doc)
    except Exception:
        pass
    db.refresh(doc)

    # Notify permitted students & faculty about newly uploaded document
    if doc.status == "indexed":
        notify_users_for_access_level(
            db=db,
            access_level=doc.access_level,
            title=f"New Document: {doc.title}",
            message=(
                f"{user.full_name} uploaded {doc.filename} ({doc.department}). "
                "Open Document Center to preview/download, or ask CampusGPT about it."
            ),
            category="document",
            link="/documents",
            document_id=doc.id,
            exclude_user_id=user.id,
        )

    return _doc_out(doc)


@router.get("/{doc_id}", response_model=DocumentOut)
def get_document(
    doc_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    _check_doc_access(doc, user)
    return _doc_out(doc)


@router.get("/{doc_id}/content")
def get_document_content(
    doc_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    _check_doc_access(doc, user)
    file_path = Path(doc.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Stored file not found on disk.")
    try:
        content = extract_full_text(file_path)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not extract text: {exc}")
    return {"id": doc.id, "title": doc.title, "filename": doc.filename, "content": content}


@router.get("/{doc_id}/download")
def download_document(
    doc_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    _check_doc_access(doc, user)
    file_path = Path(doc.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Stored file not found on disk.")
    return FileResponse(path=str(file_path), filename=doc.filename, media_type=doc.mime_type)


@router.post("/{doc_id}/reindex", response_model=DocumentOut)
def reindex_document(
    doc_id: int,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    try:
        index_document(db, doc)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Re-indexing failed: {exc}")
    db.refresh(doc)
    return _doc_out(doc)


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    doc_id: int,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    vector_store.delete_document(doc.id)
    fp = Path(doc.file_path)
    if fp.exists():
        try:
            fp.unlink()
        except Exception:
            pass
    db.delete(doc)
    db.commit()
    return None
