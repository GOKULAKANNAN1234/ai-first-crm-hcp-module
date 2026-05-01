"""
Retrieve HCP Data Tool - Fetches HCP profile and interaction history
"""

from langchain_core.tools import BaseTool
from pydantic import BaseModel, Field
from typing import Any, Optional

from app.models.db_models import HCP, Interaction

class RetrieveHCPInput(BaseModel):
    """Input for retrieving an HCP by ID or fuzzy name."""

    hcp_id: Optional[int] = Field(None, description="HCP ID to retrieve")
    hcp_name: Optional[str] = Field(None, description="HCP name to search for")

class RetrieveHCPDataTool(BaseTool):
    """Fetch an HCP profile and recent interaction history."""

    name: str = "retrieve_hcp_data"
    description: str = """
    Retrieves HCP (Healthcare Professional) profile information including:
    - Basic profile (name, specialty, territory, organization)
    - Interaction history
    - Contact preferences
    - Key insights from past interactions
    """
    args_schema: type = RetrieveHCPInput
    hcp_service: Any = None
    
    def __init__(self, db_session=None, hcp_service=None):
        super().__init__(hcp_service=db_session or hcp_service)
    
    def _run(self, hcp_id: Optional[int] = None, hcp_name: Optional[str] = None) -> dict:
        """
        Retrieve HCP data from database
        """
        try:
            if self.hcp_service is None:
                if hcp_id:
                    return {
                        "success": True,
                        "data": {
                            "hcp_data": {"id": hcp_id, "message": "HCP lookup pending"},
                            "interaction_history": [],
                        },
                        "error": None,
                    }

                if hcp_name:
                    return {
                        "success": True,
                        "data": {
                            "hcp_data": {"name": hcp_name, "message": "HCP search pending"},
                            "interaction_history": [],
                        },
                        "error": None,
                    }

                return {
                    "success": False,
                    "data": {},
                    "error": "Either hcp_id or hcp_name is required"
                }

            db_session = self.hcp_service
            hcp = None
            
            if hcp_id:
                hcp = db_session.query(HCP).filter(HCP.id == hcp_id).first()
            
            elif hcp_name:
                hcp = db_session.query(HCP).filter(HCP.name.ilike(f"%{hcp_name}%")).first()
            
            else:
                return {
                    "success": False,
                    "data": {},
                    "error": "Either hcp_id or hcp_name is required"
                }

            if not hcp:
                return {
                    "success": False,
                    "data": {},
                    "error": "HCP not found",
                }

            interactions = (
                db_session.query(Interaction)
                .filter(Interaction.hcp_id == hcp.id)
                .order_by(Interaction.interaction_date.desc())
                .limit(10)
                .all()
            )

            interaction_history = []
            for interaction in interactions:
                interaction_history.append({
                    "id": interaction.id,
                    "interaction_type": interaction.interaction_type,
                    "interaction_date": interaction.interaction_date.isoformat() if interaction.interaction_date else None,
                    "topics_discussed": interaction.topics_discussed or [],
                    "key_outcomes": interaction.key_outcomes or [],
                    "next_steps": interaction.next_steps or [],
                    "notes": interaction.notes,
                    "source": interaction.source,
                })
            
            return {
                "success": True,
                "data": {
                    "hcp_data": {
                        "id": hcp.id,
                        "name": hcp.name,
                        "email": hcp.email,
                        "phone": hcp.phone,
                        "specialty": hcp.specialty,
                        "territory": hcp.territory,
                        "organization": hcp.organization,
                    },
                    "interaction_history": interaction_history,
                },
                "error": None,
            }
        
        except Exception as e:
            return {
                "success": False,
                "data": {},
                "error": str(e)
            }
    
    async def _arun(self, hcp_id: Optional[int] = None, hcp_name: Optional[str] = None) -> dict:
        """Async version of _run"""
        return self._run(hcp_id, hcp_name)
