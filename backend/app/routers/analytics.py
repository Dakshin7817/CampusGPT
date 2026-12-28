"""Analytics router returning real aggregated metrics from UsageLog and UserFeedback."""
from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.database.connection import get_db
from app.database.models import UsageLog, User, UserFeedback

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


def _ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


@router.get("/summary")
def analytics_summary(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    since_24h = now - timedelta(hours=24)
    since_30d = now - timedelta(days=30)

    logs = db.query(UsageLog).filter(UsageLog.event_type == "chat_query").all()
    logs_30d = [lg for lg in logs if _ensure_aware(lg.created_at) >= since_30d]
    logs_24h = [lg for lg in logs if _ensure_aware(lg.created_at) >= since_24h]

    daily_active_users = len({lg.user_id for lg in logs_24h if lg.user_id is not None})
    total_30d = len(logs_30d)
    avg_per_day = round(total_30d / 30, 1)

    answered_count = sum(1 for lg in logs if lg.answered)
    answered_rate = round((answered_count / len(logs)) * 100, 1) if logs else None

    latencies = [lg.latency_ms for lg in logs if lg.latency_ms is not None]
    avg_latency = int(sum(latencies) / len(latencies)) if latencies else None

    feedbacks = db.query(UserFeedback).all()
    helpful = sum(1 for f in feedbacks if f.rating == "up")
    satisfaction = round((helpful / len(feedbacks)) * 100, 1) if feedbacks else None

    # Last 7 days bar series
    day_buckets = []
    for offset in range(6, -1, -1):
        day = (now - timedelta(days=offset)).date()
        count = sum(1 for lg in logs if _ensure_aware(lg.created_at).date() == day)
        day_buckets.append({"label": day.strftime("%a"), "count": count})

    # Categories
    cat_counts = Counter(lg.category or "general" for lg in logs)
    total_cats = sum(cat_counts.values()) or 1
    categories = [
        {"category": cat, "count": cnt, "pct": round((cnt / total_cats) * 100, 1)}
        for cat, cnt in cat_counts.most_common(6)
    ]

    # Popular & Unanswered
    pop_counts = Counter(lg.query_text.strip() for lg in logs if lg.query_text)
    popular = [{"question": q, "count": c} for q, c in pop_counts.most_common(6)]

    unans_logs = [lg for lg in logs if not lg.answered and lg.query_text]
    unans_counts = Counter(lg.query_text.strip() for lg in unans_logs)
    unanswered = []
    for q_text, cnt in unans_counts.most_common(8):
        latest = max(_ensure_aware(lg.created_at) for lg in unans_logs if lg.query_text.strip() == q_text)
        unanswered.append({"question": q_text, "count": cnt, "last_asked": latest.isoformat()})

    return {
        "daily_active_users": daily_active_users,
        "total_questions_30d": total_30d,
        "avg_questions_per_day": avg_per_day,
        "satisfaction_pct": satisfaction,
        "answered_rate_pct": answered_rate,
        "avg_latency_ms": avg_latency,
        "total_feedback": len(feedbacks),
        "trends": day_buckets,
        "categories": categories,
        "unanswered": unanswered,
        "popular_questions": popular,
    }
