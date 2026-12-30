"""Creative Gemini-powered AI services: Mind Maps, Exam Papers, Mock Viva, Study Planner & Resume ATS."""
import json
import re
from typing import Any, List, Tuple

from app.core.config import settings


def _call_gemini_json(system_prompt: str, user_prompt: str, temperature: float = 0.35) -> Tuple[Any, str]:
    """Call Gemini/OpenAI expecting strict JSON object output."""
    provider = settings.resolved_llm_provider
    raw = None
    used = "campusgpt-local"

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
                    response_mime_type="application/json",
                ),
            )
            raw = resp.text
            used = "gemini"
        except Exception:
            raw = None

    if raw is None and provider == "openai":
        try:
            from openai import OpenAI

            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            resp = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                temperature=temperature,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            )
            raw = resp.choices[0].message.content
            used = "openai"
        except Exception:
            raw = None

    if not raw:
        return None, "campusgpt-local"

    try:
        return json.loads(raw), used
    except Exception:
        m = re.search(r"\{.*\}", raw, flags=re.S)
        if m:
            try:
                return json.loads(m.group(0)), used
            except Exception:
                pass
    return None, "campusgpt-local"


def _call_gemini_text(system_prompt: str, user_prompt: str, temperature: float = 0.4) -> Tuple[str | None, str]:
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
    return None, "campusgpt-local"


# --------------------------------------------------------------------------- #
# 1. Interactive Mind Map Generator
# --------------------------------------------------------------------------- #
def generate_mindmap(title: str, source_text: str) -> dict:
    sys_p = (
        "You are CampusGPT. Create a crystal-clear educational mind map JSON for the topic/material. "
        "Return ONLY valid JSON matching this exact schema:\n"
        "{"
        '"title": "Main Topic", '
        '"summary": "One concise sentence overview", '
        '"branches": ['
        '  {"label": "Branch Name (2-4 words)", "color": "#2563EB", "detail": "Clear 1-2 sentence explanation", '
        '   "children": [{"label": "Sub-concept (2-4 words)", "detail": "Clear short explanation"}]}'
        "]"
        "}\n"
        "Include 4 to 6 main branches, each with 2 to 3 concise children. Use distinct vibrant hex colors "
        "(#2563EB, #7C3AED, #0D9488, #DB2777, #D97706, #059669)."
    )
    user_p = f"Topic: {title}\n\nSource Material:\n{(source_text or title)[:10000]}"
    data, provider = _call_gemini_json(sys_p, user_p, 0.35)
    if isinstance(data, dict) and data.get("branches"):
        return {**data, "provider": provider}

    # Clean structured fallback
    palette = ["#2563EB", "#7C3AED", "#0D9488", "#DB2777", "#D97706", "#059669"]
    lines = [ln.strip() for ln in (source_text or "").splitlines() if ln.strip() and not ln.startswith("|")]
    branches = []
    cur_label = "Core Ideas"
    cur_children = []
    for ln in lines:
        if ln.endswith(":") and len(ln) <= 60:
            if cur_children:
                branches.append({
                    "label": cur_label,
                    "color": palette[len(branches) % len(palette)],
                    "detail": cur_children[0]["detail"],
                    "children": cur_children[:3],
                })
                cur_children = []
            cur_label = ln.rstrip(":")
        else:
            clean = re.sub(r"^[-*•]\s+", "", ln)
            short = " ".join(clean.split()[:4])
            cur_children.append({"label": short, "detail": clean[:180]})
    if cur_children:
        branches.append({
            "label": cur_label,
            "color": palette[len(branches) % len(palette)],
            "detail": cur_children[0]["detail"],
            "children": cur_children[:3],
        })
    if not branches:
        branches = [
            {"label": "Definition", "color": "#2563EB", "detail": f"Core meaning of {title}.", "children": [{"label": "Basics", "detail": "Key concepts & terminology."}, {"label": "Purpose", "detail": "Why it matters."}]},
            {"label": "Mechanism", "color": "#7C3AED", "detail": f"How {title} works step by step.", "children": [{"label": "Inputs", "detail": "Prerequisites and inputs."}, {"label": "Process", "detail": "Main workflow."}]},
            {"label": "Applications", "color": "#0D9488", "detail": "Real-world use cases.", "children": [{"label": "Examples", "detail": "Common exam examples."}, {"label": "Trade-offs", "detail": "Pros & limitations."}]},
            {"label": "Exam Tips", "color": "#D97706", "detail": "High-yield revision points.", "children": [{"label": "Formulas", "detail": "Key rules to recall."}, {"label": "Pitfalls", "detail": "Mistakes to avoid."}]},
        ]
    return {
        "title": title,
        "summary": f"Structured concept mind map covering {len(branches)} key areas of {title}.",
        "branches": branches[:6],
        "provider": "campusgpt-local",
    }


# --------------------------------------------------------------------------- #
# 2. University Exam Question Paper Generator
# --------------------------------------------------------------------------- #
def generate_exam_paper(title: str, source_text: str, difficulty: str = "medium") -> dict:
    sys_p = (
        "You are a senior university professor creating a realistic B.Tech semester exam question paper. "
        "Return ONLY valid JSON with this exact schema:\n"
        "{"
        '"title": "Course / Topic Model Examination", '
        '"duration": "2 Hours", "max_marks": 56, "difficulty": "medium", '
        '"part_a": [{"q": "2-mark short question", "answer": "Crisp 2-sentence answer key"}], '
        '"part_b": [{"q": "10-mark descriptive question", "answer": "Key grading rubric points"}], '
        '"part_c": [{"q": "16-mark case study / problem solving question", "answer": "Step-by-step solution outline"}]'
        "}\n"
        "Include exactly 5 questions in part_a (2 marks each), 3 in part_b (10 marks each), and 1 in part_c (16 marks)."
    )
    user_p = f"Subject / Topic: {title}\nDifficulty: {difficulty}\n\nReference Notes:\n{(source_text or title)[:10000]}"
    data, provider = _call_gemini_json(sys_p, user_p, 0.4)
    if isinstance(data, dict) and data.get("part_a"):
        return {**data, "provider": provider}

    return {
        "title": f"{title} — Model Examination",
        "duration": "2 Hours",
        "max_marks": 56,
        "difficulty": difficulty,
        "part_a": [
            {"q": f"Define the core concept of {title}.", "answer": "Give a concise textbook definition with one example."},
            {"q": f"List any two key advantages of {title}.", "answer": "State two distinct benefits clearly."},
            {"q": f"Mention two common limitations or edge cases in {title}.", "answer": "Highlight practical constraints."},
            {"q": f"Differentiate the primary terms related to {title}.", "answer": "Compare using a brief table or two points."},
            {"q": f"Give one real-world application of {title}.", "answer": "Explain a concrete industry/campus example."},
        ],
        "part_b": [
            {"q": f"Explain the architecture, workflow, or core principles of {title} with a neat diagram.", "answer": "Include definition, labeled diagram, and step-by-step explanation."},
            {"q": f"Compare the major approaches/algorithms discussed in {title}.", "answer": "Contrast complexity, pros, cons, and use cases."},
            {"q": f"Walk through a worked example demonstrating {title}.", "answer": "Show inputs, step-by-step trace, and final output."},
        ],
        "part_c": [
            {"q": f"Design a real-world engineering scenario using {title}. Analyze potential failure modes and propose solutions.", "answer": "Problem statement -> design -> bottleneck analysis -> concrete solution -> conclusion."},
        ],
        "provider": "campusgpt-local",
    }


# --------------------------------------------------------------------------- #
# 3. Mock Viva Question Generator & Answer Evaluator
# --------------------------------------------------------------------------- #
def generate_viva_question(topic: str, asked: List[str], difficulty: str = "medium") -> dict:
    sys_p = (
        "You are a friendly yet thorough B.Tech IT external viva examiner. Ask ONE crisp, spoken-friendly "
        "oral examination question (1-2 sentences max) that has NOT been asked before. "
        "Return ONLY valid JSON: "
        '{"question": "...", "hint": "Short 5-8 word nudge if stuck", "focus_area": "2-3 word concept tag"}'
    )
    prev = "\n".join(f"- {q}" for q in asked[-8:]) or "(none yet)"
    user_p = f"Subject / Topic: {topic}\nDifficulty: {difficulty}\nAlready asked:\n{prev}"
    data, provider = _call_gemini_json(sys_p, user_p, 0.65)
    if isinstance(data, dict) and data.get("question"):
        return {**data, "provider": provider}

    fallback_pool = [
        {"question": f"In your own words, what is the main problem {topic} solves?", "hint": "Start with real-world motivation", "focus_area": "Core Purpose"},
        {"question": f"Can you name one key edge case or limitation in {topic} and how to handle it?", "hint": "Think about worst-case behavior", "focus_area": "Edge Cases"},
        {"question": f"How would you explain {topic} to a first-year student with a simple everyday analogy?", "hint": "Use a daily life comparison", "focus_area": "Concept Clarity"},
    ]
    pick = fallback_pool[len(asked) % len(fallback_pool)]
    return {**pick, "provider": "campusgpt-local"}


def evaluate_viva_answer(topic: str, question: str, answer: str) -> dict:
    sys_p = (
        "You are an encouraging yet accurate B.Tech IT viva examiner evaluating a student's oral answer. "
        "Return ONLY valid JSON:\n"
        "{"
        '"score": 8, '
        '"verdict": "Strong Answer" | "Good Attempt" | "Needs Revision", '
        '"strengths": ["point 1", "point 2"], '
        '"improvements": ["specific tip 1", "specific tip 2"], '
        '"model_answer": "Ideal concise 3-4 sentence answer"'
        "}\n"
        "Score honestly from 0 to 10 based on technical accuracy, completeness, and clarity. "
        "Support English or Tanglish answers naturally."
    )
    user_p = f"Topic: {topic}\nViva Question: {question}\nStudent Answer: {answer}"
    data, provider = _call_gemini_json(sys_p, user_p, 0.25)
    if isinstance(data, dict) and isinstance(data.get("score"), (int, float)):
        return {**data, "provider": provider}

    wc = len((answer or "").split())
    score = 7 if wc >= 15 else 5 if wc >= 6 else 3
    return {
        "score": score,
        "verdict": "Good Attempt" if score >= 6 else "Needs Revision",
        "strengths": ["Attempted the question directly."],
        "improvements": ["Add a concrete technical example and key terminology for a 9/10 answer."],
        "model_answer": f"A complete answer should define the concept in {topic}, explain how it works step by step, and give one real-world example.",
        "provider": "campusgpt-local",
    }


# --------------------------------------------------------------------------- #
# 4. Smart Personalized AI Study Planner
# --------------------------------------------------------------------------- #
def generate_study_plan(
    user_name: str,
    courses_summary: str,
    exams_summary: str,
    tasks_summary: str,
    hours_per_day: int = 4,
    days: int = 5,
) -> dict:
    sys_p = (
        "You are CampusGPT, an expert academic mentor. Build a realistic, personalized day-by-day study plan "
        "prioritizing upcoming exams, subjects with low attendance (<75%), and pending assignments. "
        "Return ONLY valid JSON matching:\n"
        "{"
        '"summary": "Encouraging 1-2 sentence strategy overview", '
        '"priority_focus": ["CS-305 (71% low attendance)", "..."], '
        '"days": ['
        '  {"day": "Day 1", "theme": "Short focus theme", "total_hours": 4, '
        '   "blocks": [{"time": "09:00 AM - 10:30 AM", "subject": "CS-305", "task": "Specific study task", "tip": "Quick memory tip"}]}'
        "]"
        "}"
    )
    user_p = (
        f"Student: {user_name}\nAvailable Hours/Day: {hours_per_day}\nPlan Length: {days} days\n\n"
        f"Courses & Attendance:\n{courses_summary}\n\n"
        f"Upcoming Exams:\n{exams_summary}\n\n"
        f"Pending Tasks:\n{tasks_summary}"
    )
    data, provider = _call_gemini_json(sys_p, user_p, 0.35)
    if isinstance(data, dict) and data.get("days"):
        return {**data, "provider": provider}

    plan_days = []
    for d in range(1, days + 1):
        plan_days.append({
            "day": f"Day {d}",
            "theme": "Core Revision & Practice",
            "total_hours": hours_per_day,
            "blocks": [
                {"time": "09:00 AM – 10:30 AM", "subject": "Priority Subject", "task": "Revise lecture notes & definitions", "tip": "Use Flashcards for active recall"},
                {"time": "11:00 AM – 12:30 PM", "subject": "Problem Solving", "task": "Solve past midterm & assignment questions", "tip": "Time yourself strictly"},
                {"time": "04:00 PM – 05:00 PM", "subject": "Mock Check", "task": "Take a Study Studio Quiz or Mock Viva", "tip": "Review missed explanations"},
            ],
        })
    return {
        "summary": f"Balanced {days}-day study plan ({hours_per_day}h/day) prioritizing weak subjects and upcoming exams.",
        "priority_focus": ["Subjects below 75% attendance", "Earliest midterm exam"],
        "days": plan_days,
        "provider": "campusgpt-local",
    }


# --------------------------------------------------------------------------- #
# 5. AI Placement Resume Reviewer (ATS Score + Rewrites + Interview Coach)
# --------------------------------------------------------------------------- #
def review_resume(resume_text: str, target_role: str) -> dict:
    sys_p = (
        "You are an experienced technical recruiter and ATS resume reviewer for B.Tech IT placements. "
        "Critically yet constructively analyze the resume for the target role. Return ONLY valid JSON:\n"
        "{"
        '"ats_score": 78, '
        '"grade": "Strong" | "Good" | "Needs Work", '
        '"summary": "2-sentence recruiter impression", '
        '"strengths": ["...", "..."], '
        '"missing_keywords": ["keyword1", "keyword2", "..."], '
        '"section_feedback": [{"section": "Projects", "score": 82, "tip": "Concrete improvement"}], '
        '"action_rewrites": [{"before": "weak resume line", "after": "impact-driven rewritten line with metrics"}], '
        '"interview_questions": [{"question": "Role-specific question based on this resume", "hint": "What recruiter looks for"}]'
        "}\n"
        "Score honestly (0-100) based on clarity, quantified achievements, relevant skills, and structure."
    )
    user_p = f"Target Role: {target_role}\n\nResume Text:\n{resume_text[:12000]}"
    data, provider = _call_gemini_json(sys_p, user_p, 0.3)
    if isinstance(data, dict) and isinstance(data.get("ats_score"), (int, float)):
        return {**data, "provider": provider}

    has_projects = "project" in resume_text.lower()
    has_skills = "skill" in resume_text.lower()
    score = 62 + (10 if has_projects else 0) + (8 if has_skills else 0)
    return {
        "ats_score": min(score, 85),
        "grade": "Good" if score >= 70 else "Needs Work",
        "summary": f"Baseline ATS review completed for {target_role}. Quantify project impact and align keywords closely with the job description.",
        "strengths": ["Readable text structure", "Relevant academic foundation"],
        "missing_keywords": ["CI/CD", "REST APIs", "Unit Testing", "Git", "Cloud Deployment"],
        "section_feedback": [
            {"section": "Projects", "score": 72 if has_projects else 45, "tip": "Add tech stack + measurable outcome (latency, users, accuracy)."},
            {"section": "Technical Skills", "score": 76 if has_skills else 50, "tip": "Group into Languages, Frameworks, Databases & Tools."},
        ],
        "action_rewrites": [
            {"before": "Built a web application for college students.", "after": "Developed a full-stack React + FastAPI campus assistant with RAG search, cutting lookup time across 10+ handbooks."}
        ],
        "interview_questions": [
            {"question": f"Walk me through your strongest project relevant to {target_role}.", "hint": "Cover architecture, trade-offs, and measurable results."}
        ],
        "provider": "campusgpt-local",
    }
