"""
Edit Interaction Tool - Allows modification of logged interaction data
"""

from langchain_core.tools import BaseTool
from pydantic import BaseModel, Field
from typing import Optional, Any
from app.models.db_models import Interaction, InteractionHistory
from datetime import datetime
import re

class EditInteractionInput(BaseModel):
    """Input for editing one mutable interaction field."""

    interaction_id: int = Field(description="ID of interaction to edit")
    field_name: str = Field(description="Field to modify (e.g., 'topics_discussed')")
    new_value: Any = Field(description="New value for the field")

class EditInteractionTool(BaseTool):
    """Edit a logged interaction and record an audit snapshot."""

    name: str = "edit_interaction"
    description: str = """
    Modifies existing logged interaction data with validation.
    Tracks changes in audit trail and allows field updates like:
    - topics_discussed
    - key_outcomes
    - next_steps
    - notes
    """
    args_schema: type = EditInteractionInput
    db_session: Any = None
    
    def __init__(self, db_session=None):
        super().__init__(db_session=db_session)

    def _extract_form_patch(self, instruction: str) -> dict:
        """Extract only fields explicitly corrected in a natural-language edit."""

        patch = {}
        normalized = instruction.lower()
        doctor_match = re.search(r"\b(?:dr\.?|doctor)\s+([A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*)?)", instruction, flags=re.I)
        if doctor_match:
            name = re.split(r"\s+(?:and|but|with|sentiment|was)\b", doctor_match.group(1).strip(), flags=re.I)[0]
            patch["doctor_name"] = f"Dr. {name.strip()}"

        sentiment_match = re.search(r"\b(positive|neutral|negative)\b", normalized)
        if sentiment_match:
            patch["sentiment"] = sentiment_match.group(1)

        if "brochure" in normalized:
            patch["brochures_shared"] = not any(term in normalized for term in ["no brochure", "not shared", "didn't share", "did not share"])

        product_matches = re.findall(r"\b(?:product|brand|drug)\s+([A-Z][A-Za-z0-9-]*)", instruction, flags=re.I)
        if product_matches:
            patch["products_discussed"] = [f"Product {item}" for item in product_matches]

        duration_match = re.search(r"(\d+)\s*(?:minutes|min)\b", normalized)
        if duration_match:
            patch["duration_minutes"] = int(duration_match.group(1))

        return patch
    
    def _run(self, interaction_id: int, field_name: str, new_value: Any) -> dict:
        """
        Update interaction field with validation
        """
        try:
            if field_name == "__form_patch__":
                patch = self._extract_form_patch(str(new_value or ""))
                return {
                    "success": True,
                    "data": {
                        "updated_fields": patch,
                        "message": "Applied only the corrected fields to the visible form.",
                    },
                    "error": None,
                }

            # Validate field name
            allowed_fields = [
                "topics_discussed",
                "key_outcomes", 
                "next_steps",
                "notes",
                "duration_minutes",
                "sentiment",
                "doctor_name",
                "products_discussed",
                "brochures_shared",
            ]
            
            if field_name not in allowed_fields:
                return {
                    "success": False,
                    "data": {},
                    "error": f"Field '{field_name}' not allowed for editing"
                }

            if self.db_session is None:
                return {
                    "success": True,
                    "data": {
                        "interaction_id": interaction_id,
                        "updated_field": field_name,
                        "new_value": new_value,
                        "message": f"Successfully updated {field_name} (database session not connected)",
                    },
                    "error": None,
                }

            db_interaction = self.db_session.query(Interaction).filter(Interaction.id == interaction_id).first()
            if not db_interaction:
                return {
                    "success": False,
                    "data": {},
                    "error": "Interaction not found",
                }

            history = InteractionHistory(
                interaction_id=interaction_id,
                previous_data={
                    "topics_discussed": db_interaction.topics_discussed,
                    "key_outcomes": db_interaction.key_outcomes,
                    "next_steps": db_interaction.next_steps,
                    "notes": db_interaction.notes,
                },
                change_type="edited",
                changed_at=datetime.utcnow(),
            )
            self.db_session.add(history)

            setattr(db_interaction, field_name, new_value)
            db_interaction.updated_at = datetime.utcnow()
            self.db_session.commit()
            self.db_session.refresh(db_interaction)
            
            # TODO: Update database through service
            # This would be integrated with the InteractionService
            
            return {
                "success": True,
                "data": {
                    "interaction_id": interaction_id,
                    "updated_field": field_name,
                    "new_value": new_value,
                    "message": f"Successfully updated {field_name}",
                },
                "error": None,
            }
        
        except Exception as e:
            return {
                "success": False,
                "data": {},
                "error": str(e)
            }
    
    async def _arun(self, interaction_id: int, field_name: str, new_value: Any) -> dict:
        """Async version of _run"""
        return self._run(interaction_id, field_name, new_value)
