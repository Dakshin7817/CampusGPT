"""Configurable LLM service (OpenAI, Gemini, or grounded extractive local synthesis)."""
import re
from typing import List, Tuple

from app.core.config import settings
from app.services.vector_service import RetrievedChunk

SYSTEM_PROMPT = (
    "You are CampusGPT, an intelligent, warm, and natural university AI assistant "
    "helping both students and faculty. Speak clearly and conversationally—like a "
    "great tutor and campus advisor—supporting both English and Tanglish naturally. "
    "When retrieved university documents are provided, ground every university policy, "
    "date, timetable, room number, and contact detail strictly in those excerpts and "
    "never invent institutional facts. Format responses cleanly with short paragraphs, "
    "bullet points, and Markdown tables when structured data helps. Keep answers "
    "focused, accurate, and easy to read."
)

GENERAL_SYSTEM_PROMPT = (
    "You are CampusGPT, a smart, helpful, and friendly university AI assistant for "
    "students and faculty. Answer general academic, subject, coding, math, science, "
    "writing, and career questions clearly with examples, bullet points, or tables. "
    "Support both English and Tanglish naturally. If the user asks about a specific "
    "university policy, date, fee, or schedule not given in context, be honest that "
    "you do not have that official campus record yet rather than guessing."
)


def _build_context_block(chunks: List[RetrievedChunk]) -> str:
    parts = []
    for i, c in enumerate(chunks, start=1):
        name = c.metadata.get("document_name", "document")
        page = c.metadata.get("page_number")
        header = f"[Source {i}: {name}" + (f", Page {page}]" if page else "]")
        parts.append(f"{header}\n{c.content}")
    return "\n\n".join(parts)


def _extractive_synthesize(question: str, chunks: List[RetrievedChunk]) -> str:
    """Produce a clean, natural, well-structured answer directly from retrieved chunks."""
    q_terms = set(re.findall(r"[a-z0-9]{3,}", question.lower()))
    lines_out: List[str] = []

    # Rank retrieved chunks by lexical query-term overlap as a lightweight reranker
    def _rerank_score(chunk: RetrievedChunk) -> tuple[int, float]:
        c_terms = set(re.findall(r"[a-z0-9]{3,}", chunk.content.lower()))
        specific_terms = q_terms - {
            "explain", "show", "tell", "list", "what", "when", "where", "how",
            "from", "the", "and", "can", "you", "give", "about", "please",
        }
        exact_hits = len(specific_terms & c_terms)
        return (exact_hits, chunk.score)

    ranked_chunks = sorted(chunks, key=_rerank_score, reverse=True)

    for idx_c, c in enumerate(ranked_chunks[:2]):
        raw_lines = [ln.strip() for ln in c.content.split("\n") if ln.strip()]
        if not raw_lines:
            continue

        # Keep cohesive chunks intact (tables, short handbook sections, bulleted lists)
        if any("|" in ln for ln in raw_lines) or len(raw_lines) <= 12:
            snippet = "\n".join(raw_lines[:14])
            if idx_c > 0:
                lines_out.append("")
                lines_out.append("---")
                lines_out.append("")
            lines_out.append(snippet)
            continue

        # Find best matching line and keep immediately following bullet/detail lines
        best_idx = 0
        best_score = -1.0
        for idx, ln in enumerate(raw_lines):
            words = set(re.findall(r"[a-z0-9]{3,}", ln.lower()))
            overlap = float(len(q_terms & words))
            if ln.endswith(":") and idx + 1 < len(raw_lines):
                overlap += 0.5
            if overlap > best_score:
                best_score = overlap
                best_idx = idx

        chosen: List[str] = [raw_lines[best_idx]]
        if raw_lines[best_idx].endswith(":"):
            for nxt in raw_lines[best_idx + 1 : best_idx + 6]:
                if nxt.endswith(":") and not nxt.startswith("-"):
                    break
                chosen.append(nxt)
        else:
            for idx, ln in enumerate(raw_lines):
                if idx == best_idx or len(chosen) >= 5:
                    continue
                words = set(re.findall(r"[a-z0-9]{3,}", ln.lower()))
                if q_terms & words:
                    chosen.append(ln)

        if idx_c > 0:
            lines_out.append("")
            lines_out.append("---")
            lines_out.append("")
        lines_out.extend(chosen)

    return "\n".join(lines_out).strip()


def answer_general_question_with_llm(
    question: str,
    history: List[Tuple[str, str]],
) -> tuple[str | None, str]:
    """Use configured Gemini/OpenAI LLM for general academic/subject questions without KB match."""
    history_text = ""
    if history:
        recent = history[-6:]
        history_text = "\n".join(f"{r.capitalize()}: {t[:350]}" for r, t in recent)
    prompt = (f"Conversation so far:\n{history_text}\n\n" if history_text else "") + f"User: {question}"

    provider = settings.resolved_llm_provider
    if provider == "gemini":
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=GENERAL_SYSTEM_PROMPT,
                    temperature=0.4,
                ),
            )
            if resp.text:
                return resp.text, "gemini"
        except Exception:
            pass

    if provider == "openai":
        try:
            from openai import OpenAI

            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            resp = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                temperature=0.4,
                messages=[
                    {"role": "system", "content": GENERAL_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
            )
            if resp.choices[0].message.content:
                return resp.choices[0].message.content, "openai"
        except Exception:
            pass

    return None, "campusgpt"


def generate_grounded_answer(
    question: str,
    chunks: List[RetrievedChunk],
    history: List[Tuple[str, str]],
) -> tuple[str, str]:
    """Generate a grounded response and return (answer_text, provider_used)."""
    if not chunks:
        llm_ans, llm_tag = answer_general_question_with_llm(question, history)
        if llm_ans:
            return llm_ans, llm_tag
        return (
            "The university knowledge base does not contain sufficient information to answer that question yet. "
            "You can ask about courses, subjects (`CS-301`, `CS-305`, `MA-204`, `CS-309`), exams, timetables, "
            "library hours, hostel, transport, scholarships, placements, or faculty guidelines — or upload the "
            "relevant document to the Knowledge Base so I can learn from it.",
            "campusgpt",
        )

    context_block = _build_context_block(chunks)
    history_text = ""
    if history:
        recent = history[-6:]
        history_text = "\n".join(f"{r.capitalize()}: {t[:350]}" for r, t in recent)

    user_prompt = (
        (f"Recent Conversation:\n{history_text}\n\n" if history_text else "")
        + f"Retrieved University Documents:\n{context_block}\n\n"
        + f"User Question: {question}"
    )

    provider = settings.resolved_llm_provider

    if provider == "gemini":
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    temperature=0.2,
                ),
            )
            if resp.text:
                return resp.text, "gemini"
        except Exception:
            pass

    if provider == "openai":
        try:
            from openai import OpenAI

            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            resp = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                temperature=0.2,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
            )
            if resp.choices[0].message.content:
                return resp.choices[0].message.content, "openai"
        except Exception:
            pass

    return _extractive_synthesize(question, chunks), "campusgpt"
