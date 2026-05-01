from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.api.schemas.schemas import Interaction, InteractionCreate, ChatProcessRequest, ChatProcessResponse
from app.core.auth import get_current_user
from app.core.exceptions import InteractionNotFoundException
from app.models.db_models import InteractionHistory, InteractionInsight
from app.services.interaction_service import InteractionService

router = APIRouter(dependencies=[Depends(get_current_user)])

@router.post("/log", response_model=Interaction)
async def log_interaction(
    interaction: InteractionCreate,
    db: Session = Depends(get_db)
):
    """
    Log a new interaction (from form or chat)
    """
    service = InteractionService(db)
    return service.create_interaction(interaction)

@router.get("/{interaction_id}", response_model=Interaction)
async def get_interaction(
    interaction_id: int,
    db: Session = Depends(get_db)
):
    """
    Retrieve a specific interaction
    """
    service = InteractionService(db)
    interaction = service.get_interaction(interaction_id)
    if not interaction:
        raise InteractionNotFoundException("Interaction not found")
    return interaction


@router.get("/{interaction_id}/insights")
async def get_interaction_insights(
    interaction_id: int,
    db: Session = Depends(get_db)
):
    """Return persisted AI insights for a single interaction."""

    service = InteractionService(db)
    interaction = service.get_interaction(interaction_id)
    if not interaction:
        raise InteractionNotFoundException("Interaction not found")
    insights = (
        db.query(InteractionInsight)
        .filter(InteractionInsight.interaction_id == interaction_id)
        .order_by(InteractionInsight.generated_at.desc())
        .all()
    )
    return [
        {
            "id": item.id,
            "interaction_id": item.interaction_id,
            "hcp_id": item.hcp_id,
            "insight_type": item.insight_type,
            "insight_content": item.insight_content,
            "generated_at": item.generated_at.isoformat() if item.generated_at else None,
        }
        for item in insights
    ]


@router.get("/{interaction_id}/history")
async def get_interaction_history(
    interaction_id: int,
    db: Session = Depends(get_db)
):
    """Return audit trail records for a single interaction."""

    service = InteractionService(db)
    interaction = service.get_interaction(interaction_id)
    if not interaction:
        raise InteractionNotFoundException("Interaction not found")
    records = (
        db.query(InteractionHistory)
        .filter(InteractionHistory.interaction_id == interaction_id)
        .order_by(InteractionHistory.changed_at.desc())
        .all()
    )
    return [
        {
            "id": record.id,
            "interaction_id": record.interaction_id,
            "previous_data": record.previous_data,
            "change_type": record.change_type,
            "changed_by": record.changed_by or "system",
            "changed_at": record.changed_at.isoformat() if record.changed_at else None,
        }
        for record in records
    ]

@router.put("/{interaction_id}/edit", response_model=Interaction)
async def edit_interaction(
    interaction_id: int,
    interaction_data: InteractionCreate,
    db: Session = Depends(get_db)
):
    """
    Edit an existing interaction
    """
    service = InteractionService(db)
    result = service.edit_interaction(interaction_id, interaction_data)
    if not result:
        raise InteractionNotFoundException("Interaction not found")
    return result

@router.post("/process-chat", response_model=ChatProcessResponse)
async def process_chat(
    request: ChatProcessRequest,
    db: Session = Depends(get_db)
):
    """
    Process a chat message through the LangGraph agent
    """
    service = InteractionService(db)
    return await service.process_chat_message(request.message, request.conversation_history, request.current_form)

@router.get("")
async def list_interactions(limit: int = 20, offset: int = 0, db: Session = Depends(get_db)):
    """
    List all interactions
    """
    service = InteractionService(db)
    return {
        "items": service.get_all_interactions(limit=limit, offset=offset),
        "total": service.count_interactions(),
        "limit": limit,
        "offset": offset,
    }

@router.delete("/{interaction_id}")
async def delete_interaction(
    interaction_id: int,
    db: Session = Depends(get_db)
):
    """
    Delete an interaction
    """
    service = InteractionService(db)
    success = service.delete_interaction(interaction_id)
    if not success:
        raise InteractionNotFoundException("Interaction not found")
    return {"message": "Interaction deleted successfully"}
