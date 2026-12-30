"""Image validation, pure-Python metadata parsing, Windows OCR, and Vision LLM analysis."""
import base64
import logging
import mimetypes
import os
import re
import struct
import subprocess
import sys
import uuid
from pathlib import Path
from typing import List, Tuple

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import allowed_access_levels_for_role
from app.services.embedding_service import embed_texts
from app.services.vector_service import vector_store

logger = logging.getLogger("campusgpt.vision")

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB

_MEDIA_SUBDIR = "chat_media"


def get_media_dir() -> Path:
    d = settings.upload_path / _MEDIA_SUBDIR
    d.mkdir(parents=True, exist_ok=True)
    return d


def get_avatar_dir() -> Path:
    d = settings.upload_path / "avatars"
    d.mkdir(parents=True, exist_ok=True)
    return d


def validate_and_save_image(filename: str, data: bytes, target_dir: Path | None = None) -> Tuple[str, Path, str]:
    """Validate extension, non-empty size, and persist with UUID filename."""
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise ValueError(
            f"Unsupported image format '{ext or 'unknown'}'. Allowed: PNG, JPG, JPEG, WEBP."
        )
    if not data:
        raise ValueError("Uploaded image file is empty.")
    if len(data) > MAX_IMAGE_BYTES:
        raise ValueError("Image exceeds the 10 MB maximum size limit.")

    folder = (target_dir or get_media_dir()).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    safe_base = re.sub(r"[^a-zA-Z0-9._-]", "_", Path(filename).stem)[:60] or "image"
    stored_name = f"{uuid.uuid4().hex[:12]}_{safe_base}{ext}"
    dest = (folder / stored_name).resolve()
    if not str(dest).startswith(str(folder)):
        raise ValueError("Invalid image path.")
    dest.write_bytes(data)
    mime = mimetypes.guess_type(stored_name)[0] or f"image/{ext.lstrip('.')}"
    if ext == ".jpg":
        mime = "image/jpeg"
    return stored_name, dest, mime


def inspect_image_metadata(data: bytes, ext: str) -> dict:
    """Pure-Python header inspection for PNG, JPEG, and WEBP dimensions."""
    info = {
        "format": ext.lstrip(".").upper(),
        "size_kb": round(len(data) / 1024, 1),
        "width": None,
        "height": None,
        "orientation": "unknown",
    }
    try:
        # PNG: 8-byte sig + IHDR width/height at offsets 16..24
        if data.startswith(b"\x89PNG\r\n\x1a\n") and len(data) >= 24:
            w, h = struct.unpack(">II", data[16:24])
            info["width"], info["height"] = w, h
        # JPEG: scan SOF0/SOF2 markers
        elif data[:2] == b"\xff\xd8":
            i = 2
            while i < len(data) - 9:
                if data[i] != 0xFF:
                    i += 1
                    continue
                marker = data[i + 1]
                if marker in (0xC0, 0xC1, 0xC2):
                    h, w = struct.unpack(">HH", data[i + 5 : i + 9])
                    info["width"], info["height"] = w, h
                    break
                if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
                    i += 2
                else:
                    seg_len = struct.unpack(">H", data[i + 2 : i + 4])[0]
                    i += 2 + seg_len
        # WEBP: RIFF....WEBP + VP8X/VP8/VP8L
        elif data[:4] == b"RIFF" and data[8:12] == b"WEBP" and len(data) >= 30:
            chunk = data[12:16]
            if chunk == b"VP8X":
                w = 1 + int.from_bytes(data[24:27], "little")
                h = 1 + int.from_bytes(data[27:30], "little")
                info["width"], info["height"] = w, h
            elif chunk == b"VP8 " and len(data) >= 30:
                w, h = struct.unpack("<HH", data[26:30])
                info["width"], info["height"] = w & 0x3FFF, h & 0x3FFF
    except Exception:
        pass

    w, h = info["width"], info["height"]
    if w and h:
        if w > h * 1.15:
            info["orientation"] = "Landscape"
        elif h > w * 1.15:
            info["orientation"] = "Portrait"
        else:
            info["orientation"] = "Square"
    return info


def run_local_ocr(image_path: Path) -> List[str]:
    """Run offline Windows built-in WinRT OCR (en-US) to extract text lines accurately."""
    if sys.platform != "win32":
        return []

    ps_script = r"""
param([string]$ImgPath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
[void][Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
[void][Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
[void][Windows.Globalization.Language,Windows.Globalization,ContentType=WindowsRuntime]

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    return $netTask.Result
}

$resolved = (Resolve-Path -LiteralPath $ImgPath).Path
$fs = [System.IO.File]::OpenRead($resolved)
try {
    $ras = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($fs)
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($ras)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $bgra = [Windows.Graphics.Imaging.SoftwareBitmap]::Convert(
        $bitmap,
        [Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8,
        [Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied
    )
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('en-US'))
    if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
    $result = Await ($engine.RecognizeAsync($bgra)) ([Windows.Media.Ocr.OcrResult])
    foreach ($ln in $result.Lines) {
        Write-Output $ln.Text
    }
} finally {
    $fs.Dispose()
}
"""
    tmp_script = image_path.parent / f".ocr_{uuid.uuid4().hex[:8]}.ps1"
    try:
        tmp_script.write_text(ps_script, encoding="utf-8")
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(tmp_script), "-ImgPath", str(image_path)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=25,
        )
        if proc.returncode != 0:
            logger.warning("Windows OCR exited %s: %s", proc.returncode, (proc.stderr or "")[:200])
            return []
        return [ln.strip() for ln in (proc.stdout or "").splitlines() if ln.strip()]
    except Exception as exc:
        logger.warning("Local OCR failed: %s", exc)
        return []
    finally:
        if tmp_script.exists():
            try:
                tmp_script.unlink()
            except Exception:
                pass


def _vision_system_prompt(audience: str) -> str:
    if audience == "faculty":
        return (
            "You are CampusGPT, an expert academic AI assistant helping university faculty. "
            "Carefully inspect every single inch of the uploaded image (text, handwriting, formulas, "
            "tables, diagrams, flowcharts, labels, axes, annotations, errors, and footnotes). "
            "Produce crystal-clear, researched, structured Markdown teaching notes covering:\n"
            "1. **Visual & Content Overview**\n"
            "2. **Exact Transcribed Content** (text, formulas, tables, diagram labels)\n"
            "3. **Section-by-Section Deep Analysis** (explain every visible concept thoroughly)\n"
            "4. **Key Terminology & Core Principles**\n"
            "5. **Common Student Misconceptions & Teaching Tips**\n"
            "6. **Suggested Lecture Talking Points & Practice Questions** (with concise answers)\n"
            "7. **Quick Summary Checklist**\n"
            "If anything in the image is blurry or unreadable, explicitly mark it as [unclear] instead of guessing."
        )
    return (
        "You are CampusGPT, an expert university AI study tutor. Carefully inspect every single inch "
        "of the uploaded image (text, notes, textbook pages, formulas, code, tables, diagrams, "
        "axes, labels, arrows, and footnotes). Produce crystal-clear, well-researched, exam-ready "
        "Markdown study notes covering:\n"
        "1. **What This Image Shows (Overview)**\n"
        "2. **Exact Transcribed Text, Formulas & Diagram Details**\n"
        "3. **Inch-by-Inch Detailed Explanation** (break down every concept clearly & step by step)\n"
        "4. **Key Definitions, Rules & Comparisons** (use a clean Markdown table when helpful)\n"
        "5. **Exam-Important Takeaways & Common Mistakes to Avoid**\n"
        "6. **Quick Self-Check Questions** (3 short questions with answers)\n"
        "7. **Revision Summary**\n"
        "Support English and Tanglish naturally when the student asks in Tanglish. "
        "Never guess unreadable characters—explicitly mark them as [unclear]."
    )


def _try_llm_vision(data: bytes, mime_type: str, prompt: str, audience: str) -> Tuple[str | None, str]:
    provider = settings.resolved_llm_provider
    sys_prompt = _vision_system_prompt(audience)

    if provider == "gemini":
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=[
                    types.Part.from_bytes(data=data, mime_type=mime_type),
                    prompt,
                ],
                config=types.GenerateContentConfig(
                    system_instruction=sys_prompt,
                    temperature=0.25,
                ),
            )
            if resp.text:
                return resp.text, "gemini-vision"
        except Exception as exc:
            logger.warning("Gemini vision failed: %s", exc)

    if provider == "openai":
        try:
            from openai import OpenAI

            b64 = base64.b64encode(data).decode("ascii")
            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            resp = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                temperature=0.25,
                messages=[
                    {"role": "system", "content": sys_prompt},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:{mime_type};base64,{b64}"},
                            },
                        ],
                    },
                ],
            )
            if resp.choices[0].message.content:
                return resp.choices[0].message.content, "openai-vision"
        except Exception as exc:
            logger.warning("OpenAI vision failed: %s", exc)

    return None, "ocr-local"


def _extract_key_terms(text: str) -> List[str]:
    # Find capitalized multi-word terms, course codes, and technical words
    course_codes = re.findall(r"\b[A-Z]{2,4}-\d{3}\b", text)
    stop = {
        "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "will",
        "have", "has", "had", "not", "but", "you", "your", "can", "into", "when", "where",
        "what", "which", "each", "more", "than", "then", "also", "very", "such", "about",
        "using", "used", "between", "through", "over", "under", "after", "before", "note",
        "notes", "page", "figure", "table", "section", "chapter", "example",
    }
    words = re.findall(r"\b[A-Za-z][A-Za-z0-9_-]{3,}\b", text)
    freq: dict[str, int] = {}
    for w in words:
        lw = w.lower()
        if lw in stop:
            continue
        freq[lw] = freq.get(lw, 0) + 1
    ranked = sorted(freq.items(), key=lambda kv: (-kv[1], kv[0]))
    out = list(dict.fromkeys(course_codes + [k for k, _ in ranked[:12]]))
    return out[:12]


def _build_structured_ocr_notes(
    filename: str,
    user_prompt: str,
    meta: dict,
    ocr_lines: List[str],
    audience: str,
    kb_matches: list,
) -> str:
    joined_text = "\n".join(ocr_lines).strip()
    role_title = "Faculty Lecture & Analysis Notes" if audience == "faculty" else "Student Clear Study Notes"
    dim_str = (
        f"{meta['width']} × {meta['height']} px ({meta['orientation']})"
        if meta.get("width") and meta.get("height")
        else "Standard image"
    )

    sections: List[str] = [
        f"## Image Analysis & {role_title}",
        "",
        "### 1. Visual & File Inspection",
        "| Property | Value |",
        "| --- | --- |",
        f"| **File Name** | `{filename}` |",
        f"| **Format & Size** | {meta['format']} · {meta['size_kb']} KB |",
        f"| **Resolution & Layout** | {dim_str} |",
        f"| **Text Regions Detected** | {len(ocr_lines)} line(s) extracted |",
        f"| **Focus Question** | {user_prompt or 'Full inch-by-inch analysis and clear notes'} |",
        "",
    ]

    if ocr_lines:
        sections.append("### 2. Exact Line-by-Line Extracted Content")
        sections.append("Every readable line detected from top to bottom:")
        sections.append("")
        for idx, ln in enumerate(ocr_lines[:120], start=1):
            sections.append(f"{idx}. {ln}")
        if len(ocr_lines) > 120:
            sections.append(f"- *(…and {len(ocr_lines) - 120} more detected lines)*")
        sections.append("")

        # Detect formulas/equations, numbered points, definitions
        formulas = [ln for ln in ocr_lines if re.search(r"[=+\-*/^≤≥≠∑∫√]", ln) and len(ln) <= 120]
        definitions = [ln for ln in ocr_lines if ":" in ln and 3 < len(ln.split(":", 1)[0]) < 45]
        key_terms = _extract_key_terms(joined_text)

        sections.append("### 3. Structured Concept Breakdown")
        if definitions:
            sections.append("| Concept / Label | Extracted Explanation |")
            sections.append("| --- | --- |")
            for ln in definitions[:12]:
                k, v = ln.split(":", 1)
                sections.append(f"| **{k.strip()}** | {v.strip() or '*(detail continues below)*'} |")
            sections.append("")
        else:
            # Group into logical readable paragraphs (4 lines per block)
            for block_i in range(0, min(len(ocr_lines), 24), 4):
                block = " ".join(ocr_lines[block_i : block_i + 4])
                sections.append(f"- **Section {block_i // 4 + 1}:** {block}")
            sections.append("")

        if formulas:
            sections.append("### 4. Detected Formulas, Symbols & Numeric Rules")
            for f in formulas[:10]:
                sections.append(f"- `{f}`")
            sections.append("")

        if key_terms:
            sections.append("### 5. Key Terms & Keywords Identified")
            sections.append(", ".join(f"**{t}**" for t in key_terms))
            sections.append("")

        if kb_matches:
            sections.append("### 6. Related Insights from Official University Knowledge Base")
            for m in kb_matches[:2]:
                dname = m.metadata.get("document_name", "University Document")
                page = m.metadata.get("page_number")
                pg_txt = f" (Page {page})" if page else ""
                snippet = " ".join(m.content.split())[:340]
                sections.append(f"- **{dname}{pg_txt}:** {snippet}{'…' if len(m.content) > 340 else ''}")
            sections.append("")

        if audience == "faculty":
            sections.extend([
                "### 7. Faculty Teaching & Classroom Notes",
                f"- **Primary Lecture Focus:** Walk through the {min(len(key_terms), 5)} core concepts extracted above in order from definitions to examples.",
                "- **Check for Understanding:** Ask students to paraphrase the main formula/rule and explain one edge case aloud.",
                "- **Suggested Board Activity:** Convert the extracted list into a comparison table or step-by-step diagram on the whiteboard.",
                "",
                "### 8. Quick Assessment Prompts",
            ])
            for t in key_terms[:3]:
                sections.append(f"1. Define **{t}** in your own words and explain its role in this topic.")
        else:
            sections.extend([
                "### 7. Exam-Ready Takeaways & Revision Checklist",
                "- [ ] Review every extracted line above and highlight any handwritten symbols or arrows not captured in plain text.",
                f"- [ ] Practice explaining the key terms ({', '.join(key_terms[:5]) or 'core concepts'}) without looking at the notes.",
                "- [ ] Rewrite formulas/tables neatly once on a summary sheet for fast last-minute revision.",
                "",
                "### 8. Quick Self-Check Questions",
            ])
            for t in key_terms[:3]:
                sections.append(f"1. What does **{t}** mean in the context of this page?")
    else:
        sections.extend([
            "### 2. Text Detection Result",
            "No crisp printed English text was detected automatically in this image. This usually happens with:",
            "- Pure photographs, diagrams without text labels, or dark/blurry captures",
            "- Heavily stylized cursive handwriting or rotated images",
            "",
            "### 3. Recommended Next Steps",
            "- Re-upload a **brighter, straight-on, high-contrast crop** of the page or slide for sharper text extraction.",
            "- Add a short caption describing what is shown (e.g., *\"Explain the binary tree diagram in CS-301\"*) so CampusGPT can pair it with your university study guides.",
            "- For deep visual interpretation of **handwritten derivations, circuit diagrams, graphs, and unlabeled photos**, configure `GEMINI_API_KEY` or `OPENAI_API_KEY` in `backend/.env`.",
        ])

    return "\n".join(sections).strip()


def analyze_image_to_notes(
    filename: str,
    data: bytes,
    mime_type: str,
    image_path: Path,
    prompt: str,
    user_role: str,
    audience: str = "student",
    db: Session | None = None,
) -> dict:
    """Analyze an uploaded image inch by inch and return structured clear notes + citations."""
    ext = Path(filename).suffix.lower()
    meta = inspect_image_metadata(data, ext)
    effective_prompt = (prompt or "").strip() or (
        "Analyze every detail of this image inch by inch and produce clear, well-structured notes."
    )

    # 1. Try Vision LLM (Gemini / OpenAI) if configured
    llm_answer, provider = _try_llm_vision(data, mime_type, effective_prompt, audience)

    # 2. Always run local OCR when Vision LLM is unavailable (or to collect KB cross-references)
    ocr_lines: List[str] = []
    kb_matches = []
    if llm_answer is None:
        ocr_lines = run_local_ocr(image_path)

    query_for_kb = " ".join(ocr_lines[:20]) + " " + effective_prompt
    if query_for_kb.strip():
        try:
            q_emb = embed_texts([query_for_kb[:1200]])[0]
            hits = vector_store.search(
                query_embedding=q_emb,
                top_k=3,
                allowed_access=allowed_access_levels_for_role(user_role),
            )
            kb_matches = [h for h in hits if h.score >= settings.RAG_MIN_SCORE]
        except Exception:
            pass

    if llm_answer is None:
        llm_answer = _build_structured_ocr_notes(
            filename=filename,
            user_prompt=prompt.strip(),
            meta=meta,
            ocr_lines=ocr_lines,
            audience=audience,
            kb_matches=kb_matches,
        )

    citations = []
    seen = set()
    for h in kb_matches[:2]:
        key = (h.metadata.get("document_id"), h.metadata.get("page_number"))
        if key in seen:
            continue
        seen.add(key)
        citations.append({
            "document_id": int(h.metadata.get("document_id", 0)),
            "document_name": h.metadata.get("document_name", "document"),
            "page_number": h.metadata.get("page_number"),
            "score": round(float(h.score), 3),
            "excerpt": " ".join(h.content.split())[:260],
        })

    follow_ups = (
        [
            "Generate a practice quiz from these image notes",
            "Create flashcards for the key terms",
            "Convert this into a short lecture outline",
        ]
        if audience == "faculty"
        else [
            "Explain the hardest concept here in simpler words",
            "Generate a 5-question quiz from these notes",
            "Summarize this into 5 quick exam bullet points",
        ]
    )

    return {
        "content": llm_answer,
        "ocr_text": "\n".join(ocr_lines),
        "ocr_line_count": len(ocr_lines),
        "metadata": meta,
        "citations": citations,
        "follow_ups": follow_ups,
        "provider_used": provider,
    }
