"""Deep researched study notes, quiz, flashcards, and summary generator (Student & Faculty)."""
import json
import re
from typing import List, Tuple

from app.core.config import settings


def _call_llm(system_prompt: str, user_prompt: str, temperature: float = 0.35) -> Tuple[str | None, str]:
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
                    system_instruction=system_prompt,
                    temperature=temperature,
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
                temperature=temperature,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            )
            if resp.choices[0].message.content:
                return resp.choices[0].message.content, "openai"
        except Exception:
            pass

    return None, "campusgpt-research"


def _parse_facts(source_text: str) -> dict:
    """Extract headings, bullet points, definitions (Term: Def), tables, and formulas."""
    lines = [ln.strip() for ln in (source_text or "").splitlines() if ln.strip()]
    sections: List[Tuple[str, List[str]]] = []
    cur_title = "Core Concepts"
    cur_items: List[str] = []
    definitions: List[Tuple[str, str]] = []
    tables: List[List[str]] = []
    formulas: List[str] = []

    cur_table: List[str] = []
    for ln in lines:
        if ln.startswith("|") and ln.endswith("|"):
            cur_table.append(ln)
            continue
        elif cur_table:
            if len(cur_table) >= 2:
                tables.append(cur_table)
            cur_table = []

        # Section heading detection
        clean_bullet = re.sub(r"^[-*•]\s+", "", ln)
        if (ln.endswith(":") and len(ln) <= 90 and not ln.startswith("-")) or ln.startswith("#"):
            if cur_items:
                sections.append((cur_title, cur_items))
                cur_items = []
            cur_title = ln.lstrip("#").rstrip(":").strip()
            continue

        cur_items.append(clean_bullet)

        if ":" in clean_bullet:
            k, v = clean_bullet.split(":", 1)
            k, v = k.strip(), v.strip()
            if 2 <= len(k) <= 48 and len(v) >= 12 and not k.lower().startswith(("http", "note", "page")):
                definitions.append((k, v))

        if re.search(r"O\([^)]+\)|=|\b[A-Z]\([^)]*\)\s*=|∑|≤|≥", clean_bullet) and len(clean_bullet) <= 140:
            formulas.append(clean_bullet)

    if cur_table and len(cur_table) >= 2:
        tables.append(cur_table)
    if cur_items:
        sections.append((cur_title, cur_items))

    return {
        "lines": lines,
        "sections": sections,
        "definitions": definitions,
        "tables": tables,
        "formulas": formulas,
    }


def _extract_json_array(raw: str) -> list:
    if not raw:
        return []
    m = re.search(r"\[.*\]", raw, flags=re.S)
    if not m:
        return []
    try:
        data = json.loads(m.group(0))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def generate_study_output(
    title: str,
    source_text: str,
    mode: str,
    audience: str = "student",
) -> dict:
    """Generate deep researched notes, summary, interactive quiz, or flashcards."""
    trimmed = (source_text or "").strip()
    if len(trimmed) < 10:
        trimmed = title

    if mode == "quiz":
        sys_p = (
            "You are CampusGPT. Generate exactly 6 high-quality multiple-choice questions strictly "
            "grounded in the provided study material. Return ONLY a valid JSON array of objects with keys: "
            "question (str), options (list of 4 strings), correct_index (0-3 int), explanation (str)."
        )
        llm_raw, provider = _call_llm(sys_p, f"Title: {title}\nAudience: {audience}\n\nMaterial:\n{trimmed[:9000]}", 0.3)
        quiz_items = _extract_json_array(llm_raw or "")
        if quiz_items:
            md = f"## Practice Quiz — {title}\n\n{len(quiz_items)} interactive multiple-choice questions generated from your source material."
            return {"content_md": md, "structured": quiz_items, "provider": provider}

        # Rich deterministic quiz built directly from extracted definitions & facts
        facts = _parse_facts(trimmed)
        defs = facts["definitions"]
        fallback_items = []
        pool_vals = [v[:120] for _, v in defs] + [ln[:120] for ln in facts["lines"] if len(ln) > 25]
        pool_vals = list(dict.fromkeys(pool_vals))

        for idx, (term, desc) in enumerate(defs[:6]):
            correct = desc[:120].rstrip(".")
            distractors = [p.rstrip(".") for p in pool_vals if p[:40].lower() != correct[:40].lower()]
            if len(distractors) < 3:
                distractors += [
                    f"It is unrelated to {title} and only applies to administrative billing.",
                    f"It replaces all security and authentication checks automatically.",
                    f"It is a deprecated policy that no longer applies.",
                ]
            opts = [correct, distractors[idx % len(distractors)], distractors[(idx + 1) % len(distractors)], distractors[(idx + 2) % len(distractors)]]
            # Rotate correct position cleanly
            shift = idx % 4
            rotated = opts[-shift:] + opts[:-shift] if shift else opts
            correct_idx = rotated.index(correct)
            fallback_items.append({
                "question": f"According to \"{title}\", which statement best describes **{term}**?",
                "options": rotated,
                "correct_index": correct_idx,
                "explanation": f"Directly from the source material: {term} — {desc[:180]}",
            })

        # Fill up to 5 questions if fewer definitions
        for extra_i, ln in enumerate([l for l in facts["lines"] if len(l) >= 30 and not l.startswith("|")][:8]):
            if len(fallback_items) >= 5:
                break
            if any(ln[:25].lower() in q["explanation"].lower() for q in fallback_items):
                continue
            words = re.findall(r"\b[A-Za-z][A-Za-z0-9_-]{4,}\b", ln)
            if not words:
                continue
            target = max(words, key=len)
            blanked = re.sub(re.escape(target), "______", ln, count=1, flags=re.I)
            distractors = [w for w in re.findall(r"\b[A-Za-z]{5,}\b", trimmed) if w.lower() != target.lower()]
            unique_d = []
            for w in distractors:
                if w.lower() not in {x.lower() for x in unique_d} and w.lower() != target.lower():
                    unique_d.append(w)
                if len(unique_d) == 3:
                    break
            while len(unique_d) < 3:
                unique_d.append(["Protocol", "Variance", "Scheduler", "Registry"][len(unique_d)])
            opts = [target] + unique_d[:3]
            shift = (extra_i + 1) % 4
            rotated = opts[-shift:] + opts[:-shift]
            fallback_items.append({
                "question": f"Complete the statement from **{title}**: \"{blanked[:180]}\"",
                "options": rotated,
                "correct_index": rotated.index(target),
                "explanation": f"Full statement: {ln[:220]}",
            })

        md = (
            f"## Practice Quiz — {title}\n\n"
            f"Generated **{len(fallback_items)} interactive questions** directly from your source material."
        )
        return {"content_md": md, "structured": fallback_items, "provider": "campusgpt-research"}

    if mode == "flashcards":
        sys_p = (
            "You are CampusGPT. Generate 8 concise, high-value study flashcards strictly grounded "
            "in the provided material. Return ONLY a valid JSON array of objects with keys: "
            "front (str), back (str), tag (str)."
        )
        llm_raw, provider = _call_llm(sys_p, f"Title: {title}\nAudience: {audience}\n\nMaterial:\n{trimmed[:9000]}", 0.3)
        cards = _extract_json_array(llm_raw or "")
        if cards:
            md = f"## Study Flashcards — {title}\n\n{len(cards)} flip-ready flashcards for active recall."
            return {"content_md": md, "structured": cards, "provider": provider}

        facts = _parse_facts(trimmed)
        fallback_cards = []
        for term, desc in facts["definitions"][:8]:
            fallback_cards.append({
                "front": term,
                "back": desc[:260],
                "tag": "Definition",
            })
        for idx, f in enumerate(facts["formulas"][:4]):
            if len(fallback_cards) >= 10:
                break
            fallback_cards.append({
                "front": f"Key Rule / Complexity #{idx + 1}",
                "back": f,
                "tag": "Formula / Rule",
            })
        for title_sec, items in facts["sections"]:
            if len(fallback_cards) >= 8:
                break
            if items:
                fallback_cards.append({
                    "front": f"Summarize: {title_sec}",
                    "back": " · ".join(items[:2])[:260],
                    "tag": "Concept",
                })
        md = (
            f"## Study Flashcards — {title}\n\n"
            f"Generated **{len(fallback_cards)} interactive flip cards** for quick revision."
        )
        return {"content_md": md, "structured": fallback_cards, "provider": "campusgpt-research"}

    if mode == "summary":
        sys_p = (
            f"You are CampusGPT preparing a crisp, high-yield {'faculty lecture brief' if audience == 'faculty' else 'student revision summary'} "
            "in Markdown with: Executive Summary, 5–8 High-Yield Bullet Points, Quick Reference Table, and Actionable Checklist. "
            "Stay strictly grounded in the provided text."
        )
        llm_raw, provider = _call_llm(sys_p, f"Title: {title}\n\nMaterial:\n{trimmed[:10000]}", 0.3)
        if llm_raw:
            return {"content_md": llm_raw, "structured": [], "provider": provider}

        facts = _parse_facts(trimmed)
        out = [
            f"## High-Yield Summary — {title}",
            "",
            f"*Tailored for: **{'Faculty Briefing' if audience == 'faculty' else 'Student Quick Revision'}***",
            "",
            "### Executive Overview",
            " ".join(facts["lines"][:3])[:420],
            "",
            "### Key Takeaways",
        ]
        for ln in facts["lines"][:10]:
            if not ln.startswith("|"):
                out.append(f"- {ln}")
        if facts["definitions"]:
            out.extend(["", "### Quick Reference Table", "| Term | Meaning |", "| --- | --- |"])
            for k, v in facts["definitions"][:8]:
                out.append(f"| **{k}** | {v[:160]} |")
        out.extend([
            "",
            "### Next Steps",
            "- [ ] Review the highlighted definitions and key rules once more.",
            "- [ ] Test your recall using **Quiz Mode** or **Flashcards**.",
        ])
        return {"content_md": "\n".join(out), "structured": [], "provider": "campusgpt-research"}

    # Default: Deep Researched Notes (`mode == "notes"`)
    role_desc = (
        "university faculty member preparing thorough lecture notes, board breakdowns, student misconceptions, and assessment questions"
        if audience == "faculty"
        else "university student needing deeply researched, crystal-clear, exam-ready study notes with explanations, tables, examples, and a revision checklist"
    )
    sys_p = (
        f"You are CampusGPT, an expert academic researcher and educator writing for a {role_desc}. "
        "Produce thorough, deeply structured Markdown notes containing:\n"
        "1. **Overview & Learning Objectives**\n"
        "2. **Detailed Concept-by-Concept Notes** (clear prose + bullet lists + structured sub-headings)\n"
        "3. **Key Definitions, Rules & Reference Table** (Markdown table)\n"
        "4. **Formulas, Algorithms or Technical Reference** (if applicable)\n"
        "5. **Practical Examples & Connections**\n"
        + (
            "6. **Common Student Misconceptions & Teaching Tips**\n7. **Suggested Assessment Questions & Rubric Points**\n"
            if audience == "faculty"
            else "6. **Exam-Important Takeaways & Common Mistakes**\n7. **Self-Check Practice Questions (with brief answers)**\n"
        )
        + "8. **Revision Checklist**"
    )
    llm_raw, provider = _call_llm(sys_p, f"Title / Topic: {title}\n\nSource Material:\n{trimmed[:12000]}", 0.35)
    if llm_raw:
        return {"content_md": llm_raw, "structured": [], "provider": provider}

    # Deep deterministic structured research notes built directly from source content
    facts = _parse_facts(trimmed)
    role_label = "Faculty Teaching & Lecture Guide" if audience == "faculty" else "Student Researched Study Notes"
    out = [
        f"# {title}",
        f"**{role_label}** · Structured from {len(facts['lines'])} source lines · {len(facts['sections'])} topic section(s)",
        "",
        "---",
        "",
        "## 1. Overview & Learning Objectives",
    ]
    if facts["lines"]:
        out.append(" ".join(ln for ln in facts["lines"][:3] if not ln.startswith("|"))[:480])
    out.append("")
    out.append("By the end of these notes, you should be able to:")
    if facts["sections"]:
        for sec_title, _ in facts["sections"][:5]:
            out.append(f"- Explain the core principles and rules covered under **{sec_title}**.")
    else:
        out.append(f"- Clearly define, apply, and recall the core concepts of **{title}**.")

    out.extend(["", "## 2. Section-by-Section Detailed Notes"])
    for idx, (sec_title, items) in enumerate(facts["sections"][:10], start=1):
        out.append(f"### 2.{idx} {sec_title}")
        for it in items[:12]:
            if ":" in it and 2 < len(it.split(":", 1)[0]) < 45:
                k, v = it.split(":", 1)
                out.append(f"- **{k.strip()}:** {v.strip()}")
            else:
                out.append(f"- {it}")
        out.append("")

    if facts["tables"]:
        out.append("## 3. Reference Tables Extracted from Source")
        for tbl in facts["tables"][:3]:
            out.extend(tbl)
            out.append("")

    if facts["definitions"]:
        sec_no = "4" if facts["tables"] else "3"
        out.extend([f"## {sec_no}. Key Definitions & Terminology Glossary", "| Term / Concept | Clear Explanation |", "| --- | --- |"])
        for k, v in facts["definitions"][:15]:
            out.append(f"| **{k}** | {v} |")
        out.append("")

    if facts["formulas"]:
        out.append("## Key Rules, Complexities & Formulas")
        for f in facts["formulas"][:12]:
            out.append(f"- `{f}`")
        out.append("")

    if audience == "faculty":
        out.extend([
            "## Faculty Lecture Plan & Classroom Delivery",
            "| Phase | Suggested Focus | Recommended Time |",
            "| --- | --- | --- |",
            "| **Hook & Context** | Introduce real-world relevance and recap prerequisite terms | 5–8 mins |",
            "| **Core Walkthrough** | Cover each section above sequentially with board diagrams/tables | 25–30 mins |",
            "| **Active Check** | Pose 2 quick conceptual questions & clarify misconceptions | 8–10 mins |",
            "| **Wrap-Up** | Highlight exam takeaways and assign follow-up practice | 5 mins |",
            "",
            "## Common Student Misconceptions to Address",
            "- Confusing high-level definitions with exact technical conditions or edge cases.",
            "- Memorizing tables/formulas without understanding when each rule applies.",
            "",
            "## Suggested Assessment Questions",
        ])
        for i, (k, _) in enumerate(facts["definitions"][:4], start=1):
            out.append(f"{i}. Explain **{k}** with a concrete example or comparison.")
        if not facts["definitions"]:
            out.append(f"1. Outline the main principles of **{title}** and give two practical applications.")
    else:
        out.extend([
            "## Exam-Focused Takeaways & Common Mistakes",
            "- Focus first on **definitions, reference tables, and exact rules/dates** — these appear most frequently in short-answer and MCQ sections.",
            "- Watch out for **edge cases and exceptions** (e.g., worst-case vs average-case, eligibility thresholds, or prerequisite conditions).",
            "- When answering long questions, structure your response as **Definition → Mechanism/Steps → Table/Example → Conclusion**.",
            "",
            "## Self-Check Practice Questions",
        ])
        for i, (k, v) in enumerate(facts["definitions"][:4], start=1):
            out.append(f"{i}. **What is {k}?**  \n   *Answer:* {v}")
        if not facts["definitions"]:
            out.append(f"1. **Summarize the core idea of {title} in 3 sentences.**")

    out.extend([
        "",
        "## Revision Checklist",
        "- [ ] Read every section heading and explain it aloud without notes.",
        "- [ ] Memorize the reference table / glossary terms.",
        "- [ ] Complete **Quiz Mode** to confirm at least 80% accuracy.",
        "- [ ] Flip through **Flashcards** once more before the exam or lecture.",
    ])

    return {"content_md": "\n".join(out).strip(), "structured": [], "provider": "campusgpt-research"}
