FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt requirements-chroma.txt ./
RUN pip install --no-cache-dir -r requirements.txt -r requirements-chroma.txt

COPY app ./app

ENV UPLOAD_DIR=/app/documents
ENV CHROMA_PERSIST_DIR=/app/chroma_db

EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
