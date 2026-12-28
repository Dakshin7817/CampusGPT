"""Configurable embedding service (OpenAI, Gemini, or local deterministic feature hashing)."""
import hashlib
import math
import re
from typing import List

import numpy as np

from app.core.config import settings

_LOCAL_DIM = 512
_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
    "how", "can", "could", "will", "would", "should", "into", "about", "your",
    "our", "their", "there", "been", "being", "than", "then", "also", "any",
    "all", "its", "does", "did", "show", "tell", "give", "please", "explain",
    "campus", "university",
}


_SYNONYMS = {
    "prof": ["professor", "faculty", "instructor"],
    "professor": ["faculty", "instructor", "teacher"],
    "teacher": ["faculty", "instructor", "professor"],
    "lecturer": ["faculty", "instructor", "professor"],
    "faculty": ["instructor", "professor", "office"],
    "timing": ["hours", "open", "schedule"],
    "timings": ["hours", "open", "schedule"],
    "open": ["hours", "opening"],
    "opening": ["hours", "open"],
    "close": ["hours", "closing"],
    "bus": ["shuttle", "transport", "transportation", "route"],
    "shuttle": ["bus", "transport", "transportation", "route"],
    "transport": ["shuttle", "transportation", "bus"],
    "dorm": ["hostel", "residence", "curfew"],
    "room": ["hostel", "hall", "seat"],
    "marks": ["grade", "grading", "cgpa", "points"],
    "score": ["grade", "grading", "cgpa"],
    "gpa": ["cgpa", "grade", "grading"],
    "test": ["exam", "examination", "midterm"],
    "midterm": ["exam", "examination", "schedule"],
    "finals": ["exam", "examination"],
    "notes": ["study", "guide", "concepts"],
    "syllabus": ["guide", "course", "topics"],
    "job": ["placement", "career", "internship"],
    "internship": ["placement", "career", "fair"],
    "wifi": ["network", "campusnet", "helpdesk"],
    "internet": ["wifi", "network", "helpdesk"],
    "password": ["helpdesk", "wifi", "portal"],
    "canteen": ["cafeteria", "dining", "food"],
    "food": ["cafeteria", "dining", "breakfast", "lunch", "dinner"],
    "gym": ["sports", "complex"],
    "dsa": ["data", "structures", "algorithms", "cs301"],
    "os": ["operating", "systems", "cs305"],
    "se": ["software", "engineering", "cs309"],
    "stats": ["statistics", "probability", "ma204"],
}


def _tokenize(text: str) -> List[str]:
    words = re.findall(r"[a-z0-9]{2,}", text.lower())
    filtered = [w for w in words if w not in _STOPWORDS]
    base = filtered or words
    expanded = list(base)
    for w in base:
        if w in _SYNONYMS:
            expanded.extend(_SYNONYMS[w])
    return expanded


def _local_embed_one(text: str) -> List[float]:
    vec = np.zeros(_LOCAL_DIM, dtype=np.float32)
    tokens = _tokenize(text)
    if not tokens:
        return vec.tolist()

    counts: dict[str, float] = {}
    for i, tok in enumerate(tokens):
        counts[tok] = counts.get(tok, 0.0) + 1.0
        # Simple suffix stem so "hours"/"hour", "exams"/"exam", "events"/"event" align
        if len(tok) > 4 and tok.endswith("s"):
            stem = tok[:-1]
            counts[stem] = counts.get(stem, 0.0) + 0.8
        if i + 1 < len(tokens):
            bg = f"{tok}_{tokens[i + 1]}"
            counts[bg] = counts.get(bg, 0.0) + 0.6

    for feat, tf in counts.items():
        h = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(h[:4], "little") % _LOCAL_DIM
        sign = 1.0 if (h[4] & 1) == 0 else -1.0
        vec[idx] += sign * (1.0 + math.log(tf))

    norm = float(np.linalg.norm(vec))
    if norm > 0:
        vec /= norm
    return vec.tolist()


def embed_texts(texts: List[str]) -> tuple[List[List[float]], str]:
    """Generate normalized embeddings using configured provider."""
    provider = settings.resolved_embedding_provider
    if not texts:
        return [], provider

    if provider == "openai":
        try:
            from openai import OpenAI

            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            resp = client.embeddings.create(model=settings.OPENAI_EMBEDDING_MODEL, input=texts)
            return [item.embedding for item in resp.data], "openai"
        except Exception:
            provider = "local"

    if provider == "gemini":
        try:
            from google import genai

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            out: List[List[float]] = []
            for txt in texts:
                res = client.models.embed_content(
                    model=settings.GEMINI_EMBEDDING_MODEL,
                    contents=txt,
                )
                out.append(list(res.embeddings[0].values))
            return out, "gemini"
        except Exception:
            provider = "local"

    return [_local_embed_one(t) for t in texts], "local"


def embed_query(text: str) -> tuple[List[float], str]:
    vecs, provider = embed_texts([text])
    return vecs[0], provider
