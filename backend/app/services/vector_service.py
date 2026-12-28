"""Vector store adapter using ChromaDB when available, with persistent NumPy cosine fallback."""
import json
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import numpy as np

from app.core.config import settings

try:
    import chromadb  # type: ignore

    _HAS_CHROMADB = True
except Exception:
    chromadb = None
    _HAS_CHROMADB = False


@dataclass
class RetrievedChunk:
    id: str
    content: str
    metadata: Dict[str, Any]
    score: float


class VectorStore:
    def __init__(self) -> None:
        self.persist_dir = settings.chroma_path
        self.collection_name = "campusgpt_docs"
        self._meta_file = self.persist_dir / "local_vectors.json"
        self._vec_file = self.persist_dir / "local_vectors.npy"
        self._chroma_collection = None

        if _HAS_CHROMADB:
            try:
                client = chromadb.PersistentClient(path=str(self.persist_dir))
                self._chroma_collection = client.get_or_create_collection(
                    name=self.collection_name,
                    metadata={"hnsw:space": "cosine"},
                )
            except Exception:
                self._chroma_collection = None

        self._records: List[Dict[str, Any]] = []
        self._matrix: Optional[np.ndarray] = None
        if self._chroma_collection is None:
            self._load_local()

    @property
    def backend_name(self) -> str:
        return "chromadb" if self._chroma_collection is not None else "local_numpy_persistent"

    def _load_local(self) -> None:
        if self._meta_file.exists() and self._vec_file.exists():
            try:
                self._records = json.loads(self._meta_file.read_text(encoding="utf-8"))
                self._matrix = np.load(str(self._vec_file))
                if len(self._records) != len(self._matrix):
                    self._records = []
                    self._matrix = None
            except Exception:
                self._records = []
                self._matrix = None
        else:
            self._records = []
            self._matrix = None

    def _save_local(self) -> None:
        self.persist_dir.mkdir(parents=True, exist_ok=True)
        self._meta_file.write_text(json.dumps(self._records, ensure_ascii=False), encoding="utf-8")
        if self._matrix is not None and len(self._matrix) > 0:
            np.save(str(self._vec_file), self._matrix)
        elif self._vec_file.exists():
            self._vec_file.unlink(missing_ok=True)

    def delete_document(self, document_id: int) -> None:
        if self._chroma_collection is not None:
            self._chroma_collection.delete(where={"document_id": document_id})
            return

        keep_indices = [
            i for i, rec in enumerate(self._records)
            if rec.get("metadata", {}).get("document_id") != document_id
        ]
        if len(keep_indices) == len(self._records):
            return
        self._records = [self._records[i] for i in keep_indices]
        if self._matrix is not None and keep_indices:
            self._matrix = self._matrix[keep_indices]
        else:
            self._matrix = None
        self._save_local()

    def upsert_chunks(
        self,
        document_id: int,
        ids: List[str],
        texts: List[str],
        embeddings: List[List[float]],
        metadatas: List[Dict[str, Any]],
    ) -> None:
        self.delete_document(document_id)
        if not ids:
            return

        if self._chroma_collection is not None:
            self._chroma_collection.upsert(
                ids=ids,
                documents=texts,
                embeddings=embeddings,
                metadatas=metadatas,
            )
            return

        arr = np.asarray(embeddings, dtype=np.float32)
        norms = np.linalg.norm(arr, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        arr = arr / norms

        for cid, txt, meta in zip(ids, texts, metadatas):
            self._records.append({"id": cid, "content": txt, "metadata": meta})

        if self._matrix is None or self._matrix.size == 0:
            self._matrix = arr
        elif self._matrix.shape[1] != arr.shape[1]:
            # Dimension changed (e.g., user switched embedding provider): reset cleanly
            self._records = [{"id": cid, "content": txt, "metadata": meta} for cid, txt, meta in zip(ids, texts, metadatas)]
            self._matrix = arr
        else:
            self._matrix = np.vstack([self._matrix, arr])

        self._save_local()

    def query(
        self,
        query_embedding: List[float],
        allowed_access_levels: List[str],
        top_k: int = 4,
    ) -> List[RetrievedChunk]:
        if self._chroma_collection is not None:
            res = self._chroma_collection.query(
                query_embeddings=[query_embedding],
                n_results=top_k,
                where={"access_level": {"$in": allowed_access_levels}},
                include=["documents", "metadatas", "distances"],
            )
            out: List[RetrievedChunk] = []
            ids = (res.get("ids") or [[]])[0]
            docs = (res.get("documents") or [[]])[0]
            metas = (res.get("metadatas") or [[]])[0]
            dists = (res.get("distances") or [[]])[0]
            for cid, doc, meta, dist in zip(ids, docs, metas, dists):
                score = max(0.0, min(1.0, 1.0 - float(dist)))
                out.append(RetrievedChunk(id=cid, content=doc, metadata=meta, score=score))
            return out

        if self._matrix is None or len(self._records) == 0:
            return []

        q = np.asarray(query_embedding, dtype=np.float32)
        if q.shape[0] != self._matrix.shape[1]:
            return []
        qn = float(np.linalg.norm(q))
        if qn == 0:
            return []
        q = q / qn

        scores = self._matrix @ q
        ranked_indices = np.argsort(scores)[::-1]
        results: List[RetrievedChunk] = []
        allowed = set(allowed_access_levels)

        for idx in ranked_indices:
            rec = self._records[int(idx)]
            meta = rec.get("metadata", {})
            if meta.get("access_level", "student") not in allowed:
                continue
            results.append(
                RetrievedChunk(
                    id=rec["id"],
                    content=rec["content"],
                    metadata=meta,
                    score=float(scores[int(idx)]),
                )
            )
            if len(results) >= top_k:
                break
        return results


vector_store = VectorStore()
