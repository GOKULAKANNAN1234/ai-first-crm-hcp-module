"""Dashboard analytics endpoints."""

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.database import get_db
from app.models.db_models import HCP, Interaction

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.get("/stats")
async def dashboard_stats(db: Session = Depends(get_db)):
    """Return high-level CRM dashboard statistics."""

    week_start = datetime.utcnow() - timedelta(days=7)
    return {
        "total_hcps": db.query(HCP).count(),
        "total_interactions": db.query(Interaction).count(),
        "interactions_this_week": db.query(Interaction).filter(Interaction.interaction_date >= week_start).count(),
        "average_confidence": round(db.query(func.avg(Interaction.confidence_score)).scalar() or 0, 2),
    }


@router.get("/top-hcps")
async def top_hcps(db: Session = Depends(get_db)):
    """Return the top five HCPs by interaction count and recency."""

    rows = (
        db.query(
            HCP.id,
            HCP.name,
            HCP.specialty,
            func.count(Interaction.id).label("interaction_count"),
            func.max(Interaction.interaction_date).label("last_interaction"),
        )
        .outerjoin(Interaction, Interaction.hcp_id == HCP.id)
        .group_by(HCP.id)
        .order_by(func.count(Interaction.id).desc(), func.max(Interaction.interaction_date).desc())
        .limit(5)
        .all()
    )
    return [
        {
            "hcp_id": row.id,
            "name": row.name,
            "specialty": row.specialty,
            "interaction_count": row.interaction_count,
            "last_interaction": row.last_interaction.isoformat() if row.last_interaction else None,
        }
        for row in rows
    ]


@router.get("/alerts")
async def dashboard_alerts(db: Session = Depends(get_db)):
    """Return missed follow-up and inactive-HCP alerts."""

    now = datetime.utcnow()
    seven_days_ago = now - timedelta(days=7)
    thirty_days_ago = now - timedelta(days=30)
    interactions = db.query(Interaction).order_by(Interaction.interaction_date.desc()).all()

    missed_followups = [
        {
            "interaction_id": item.id,
            "hcp_id": item.hcp_id,
            "interaction_date": item.interaction_date.isoformat(),
            "next_steps": item.next_steps or [],
        }
        for item in interactions
        if item.next_steps and item.interaction_date and item.interaction_date < seven_days_ago
    ][:20]

    active_hcp_ids = {
        row[0]
        for row in db.query(Interaction.hcp_id).filter(Interaction.interaction_date >= thirty_days_ago).distinct().all()
    }
    inactive_hcps = [
        {"hcp_id": hcp.id, "name": hcp.name, "specialty": hcp.specialty}
        for hcp in db.query(HCP).all()
        if hcp.id not in active_hcp_ids
    ]
    return {"missed_followups": missed_followups, "inactive_hcps": inactive_hcps}


@router.get("/trends")
async def dashboard_trends(db: Session = Depends(get_db)):
    """Return daily interaction counts for the last thirty days."""

    start_date = datetime.utcnow() - timedelta(days=30)
    rows = (
        db.query(func.date(Interaction.interaction_date).label("day"), func.count(Interaction.id).label("count"))
        .filter(Interaction.interaction_date >= start_date)
        .group_by(func.date(Interaction.interaction_date))
        .order_by(func.date(Interaction.interaction_date))
        .all()
    )
    return [{"date": str(row.day), "count": row.count} for row in rows]


@router.get("/interaction-types")
async def dashboard_interaction_types(db: Session = Depends(get_db)):
    """Return interaction counts grouped by interaction type."""

    rows = (
        db.query(Interaction.interaction_type, func.count(Interaction.id).label("count"))
        .group_by(Interaction.interaction_type)
        .order_by(func.count(Interaction.id).desc())
        .all()
    )
    return [
        {"type": row.interaction_type or "unknown", "count": row.count}
        for row in rows
    ]


@router.get("/weekly-comparison")
async def dashboard_weekly_comparison(db: Session = Depends(get_db)):
    """Return this week's interaction volume compared with the prior week."""

    now = datetime.utcnow()
    this_week_start = now - timedelta(days=7)
    last_week_start = now - timedelta(days=14)
    this_week = (
        db.query(Interaction)
        .filter(Interaction.interaction_date >= this_week_start)
        .count()
    )
    last_week = (
        db.query(Interaction)
        .filter(
            Interaction.interaction_date >= last_week_start,
            Interaction.interaction_date < this_week_start,
        )
        .count()
    )
    if last_week == 0:
        change_percent = 100 if this_week > 0 else 0
    else:
        change_percent = round(((this_week - last_week) / last_week) * 100, 2)
    return {
        "this_week": this_week,
        "last_week": last_week,
        "change_percent": change_percent,
    }


@router.get("/hcp-engagement")
async def dashboard_hcp_engagement(db: Session = Depends(get_db)):
    """Return engagement scores and risk levels for all HCPs."""

    now = datetime.utcnow()
    rows = (
        db.query(
            HCP.id,
            HCP.name,
            HCP.specialty,
            func.count(Interaction.id).label("interaction_count"),
            func.max(Interaction.interaction_date).label("last_interaction"),
        )
        .outerjoin(Interaction, Interaction.hcp_id == HCP.id)
        .group_by(HCP.id)
        .order_by(func.count(Interaction.id).desc(), HCP.name)
        .all()
    )

    engagement = []
    for row in rows:
        days_since = None
        if row.last_interaction:
            days_since = (now - row.last_interaction).days
        recency_bonus = 20 if days_since is not None and days_since <= 30 else 0
        score = min((row.interaction_count or 0) * 15 + recency_bonus, 100)
        if days_since is None or days_since >= 30:
            risk_level = "high"
        elif days_since >= 14:
            risk_level = "medium"
        else:
            risk_level = "low"

        engagement.append(
            {
                "hcp_id": row.id,
                "name": row.name,
                "specialty": row.specialty,
                "engagement_score": score,
                "last_interaction": row.last_interaction.isoformat() if row.last_interaction else None,
                "risk_level": risk_level,
            }
        )
    return engagement
