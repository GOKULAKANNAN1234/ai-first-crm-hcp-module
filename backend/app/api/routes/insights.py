"""AI insight list and summary endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.database import get_db
from app.models.db_models import HCP, InteractionInsight

router = APIRouter(dependencies=[Depends(get_current_user)])


def _serialize_insight(row):
    insight, hcp_name = row
    content = insight.insight_content or {}
    confidence = 0
    if isinstance(content, dict):
        confidence = (
            content.get("confidence")
            or content.get("confidence_score")
            or content.get("score")
            or 0
        )
    return {
        "id": insight.id,
        "interaction_id": insight.interaction_id,
        "hcp_id": insight.hcp_id,
        "hcp_name": hcp_name,
        "insight_type": insight.insight_type,
        "insight_content": content,
        "confidence_score": confidence,
        "generated_at": insight.generated_at.isoformat() if insight.generated_at else None,
    }


@router.get("")
async def list_insights(limit: int = 20, offset: int = 0, db: Session = Depends(get_db)):
    """Return paginated AI insights joined with HCP display names."""

    query = (
        db.query(InteractionInsight, HCP.name)
        .outerjoin(HCP, InteractionInsight.hcp_id == HCP.id)
        .order_by(InteractionInsight.generated_at.desc())
    )
    total = query.count()
    rows = query.offset(offset).limit(limit).all()
    return {
        "items": [_serialize_insight(row) for row in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
        "has_more": offset + limit < total,
    }


@router.get("/summary")
async def insights_summary(db: Session = Depends(get_db)):
    """Return aggregate counts and the five most recent AI insights."""

    by_type_rows = (
        db.query(InteractionInsight.insight_type, func.count(InteractionInsight.id))
        .group_by(InteractionInsight.insight_type)
        .all()
    )
    recent_rows = (
        db.query(InteractionInsight, HCP.name)
        .outerjoin(HCP, InteractionInsight.hcp_id == HCP.id)
        .order_by(InteractionInsight.generated_at.desc())
        .limit(5)
        .all()
    )
    return {
        "total_insights": db.query(InteractionInsight).count(),
        "by_type": {
            row[0] or "insight": row[1]
            for row in by_type_rows
        },
        "recent": [_serialize_insight(row) for row in recent_rows],
    }
