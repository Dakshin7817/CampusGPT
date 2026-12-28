"""Safe document storage and text extraction for PDF, DOCX, and TXT files."""
import re
import uuid
from pathlib import Path
from typing import List, Tuple

from docx import Document as DocxDocument
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader

from app.core.config import settings

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}
EXT_TO_MIME = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
}


def sanitize_filename(raw_name: str) -> str:
    base = Path(raw_name).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("._")
    return cleaned or "document.txt"


def validate_and_save_upload(upload: UploadFile) -> Tuple[str, Path, str, int]:
    """Validate file type/size and persist under UPLOAD_DIR safely."""
    safe_name = sanitize_filename(upload.filename or "document.txt")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, TXT.",
        )

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    data = upload.file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.MAX_UPLOAD_MB} MB limit.",
        )
    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    stored_name = f"{uuid.uuid4().hex[:10]}_{safe_name}"
    dest = (settings.upload_path / stored_name).resolve()
    if not str(dest).startswith(str(settings.upload_path)):
        raise HTTPException(status_code=400, detail="Invalid upload path.")

    dest.write_bytes(data)
    mime = EXT_TO_MIME.get(ext, "application/octet-stream")
    return safe_name, dest, mime, len(data)


def extract_pages(file_path: Path) -> List[Tuple[int, str]]:
    """Extract text as (1-based page_number, text) pairs."""
    ext = file_path.suffix.lower()
    pages: List[Tuple[int, str]] = []

    if ext == ".pdf":
        reader = PdfReader(str(file_path))
        for idx, page in enumerate(reader.pages, start=1):
            raw = page.extract_text() or ""
            cleaned = _normalize_text(raw)
            if cleaned:
                pages.append((idx, cleaned))
    elif ext == ".docx":
        doc = DocxDocument(str(file_path))
        blocks = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                cells = [c.text.strip().replace("\n", " ") for c in row.cells]
                if any(cells):
                    blocks.append(" | ".join(cells))
        text = _normalize_text("\n".join(blocks))
        if text:
            pages.append((1, text))
    elif ext == ".txt":
        raw_bytes = file_path.read_bytes()
        try:
            decoded = raw_bytes.decode("utf-8")
        except UnicodeDecodeError:
            decoded = raw_bytes.decode("latin-1", errors="ignore")
        # Support optional form-feed page markers
        parts = decoded.split("\f")
        for idx, part in enumerate(parts, start=1):
            cleaned = _normalize_text(part)
            if cleaned:
                pages.append((idx, cleaned))
    else:
        raise ValueError(f"Unsupported extension: {ext}")

    return pages


def extract_full_text(file_path: Path) -> str:
    pages = extract_pages(file_path)
    if len(pages) <= 1:
        return pages[0][1] if pages else ""
    return "\n\n".join(f"--- Page {p} ---\n{txt}" for p, txt in pages)


def _normalize_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()
