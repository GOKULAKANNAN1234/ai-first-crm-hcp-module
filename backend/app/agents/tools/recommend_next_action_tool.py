"""
Recommend Next Action Tool - Uses LLM to suggest follow-up actions
"""

from langchain_core.tools import BaseTool
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field
from typing import Any, Optional, List
import json

from app.core.config import settings
from app.agents.tools.json_utils import parse_llm_json

class RecommendNextActionInput(BaseModel):
    """Input for context-aware next-action recommendations."""

    interaction_type: Optional[str] = Field(None, description="Type of interaction (meeting, call, email)")
    key_outcomes: list = Field(default_factory=list, description="Key outcomes from the interaction")
    hcp_specialty: Optional[str] = Field(None, description="HCP specialty")
    interaction_history: Optional[List[dict]] = Field(None, description="Recent interaction history")

class RecommendNextActionTool(BaseTool):
    """Recommend the best next actions for a field rep."""

    name: str = "recommend_next_action"
    description: str = """
    Uses LLM to analyze interaction data and recommend next steps:
    - Follow-up timelines
    - Suggested contact methods
    - Topics to prepare for next interaction
    - Resource recommendations for the HCP
    """
    args_schema: type = RecommendNextActionInput
    llm: Any = None
    
    def __init__(self, llm=None):
        super().__init__(llm=llm)
        if self.llm is None:
            self.llm = self._build_llm()

    def _build_llm(self):
        """Create the configured Groq chat model when an API key is available."""

        if not settings.GROQ_API_KEY:
            return None

        return ChatGroq(
            model=settings.MODEL_NAME,
            api_key=settings.GROQ_API_KEY,
        )
    
    def _fallback_recommendations(self, key_outcomes: list, interaction_history: Optional[List[dict]]) -> dict:
        """Return deterministic recommendations when the LLM is unavailable."""

        unresolved = bool(key_outcomes)
        recently_contacted = bool(interaction_history)
        return {
            "next_visit": "1 week",
            "focus_product": "Portfolio update",
            "strategy": "Follow up on open outcomes and share concise supporting resources.",
            "follow_up_timeline": "1 week",
            "suggested_contact_methods": ["email", "call"],
            "topics_to_prepare": key_outcomes or [],
            "resources_to_share": [],
            "priority": "high" if unresolved else ("low" if recently_contacted else "medium"),
        }

    def _run(
        self,
        interaction_type: Optional[str] = None,
        key_outcomes: Optional[list] = None,
        hcp_specialty: Optional[str] = None,
        interaction_history: Optional[List[dict]] = None
    ) -> dict:
        """
        Generate next action recommendations using LLM
        """
        try:
            key_outcomes = key_outcomes or []
            interaction_history = interaction_history or []
            interaction_type = interaction_type or "meeting"
            history_summary = json.dumps(interaction_history[:5], default=str)

            if self.llm is None:
                return {
                    "success": True,
                    "data": self._fallback_recommendations(key_outcomes, interaction_history),
                    "error": None,
                }

            prompt = f"""
You are a pharmaceutical CRM strategy advisor. Based on the interaction details, recommend specific next actions.

Interaction Type: {interaction_type}
Key Outcomes: {key_outcomes}
HCP Specialty: {hcp_specialty or 'Not specified'}
Recent History: {history_summary}

Return ONLY valid JSON:
{{
  "next_visit": "recommended timeframe (e.g., '3 days', '1 week')",
  "focus_product": "primary product to discuss next",
  "strategy": "specific approach recommendation",
  "follow_up_timeline": "exact follow-up date suggestion",
  "suggested_contact_methods": ["ranked list of contact methods"],
  "topics_to_prepare": ["topics for next interaction"],
  "resources_to_share": ["materials/studies to prepare"],
  "priority": "high | medium | low"
}}
"""
            
            response = self.llm.invoke(prompt)
            
            try:
                recommendations = parse_llm_json(response.content)
            except json.JSONDecodeError:
                recommendations = self._fallback_recommendations(key_outcomes, interaction_history)
            
            return {
                "success": True,
                "data": recommendations,
                "error": None,
            }
        
        except Exception as e:
            return {
                "success": False,
                "data": self._fallback_recommendations(key_outcomes or [], interaction_history or []),
                "error": str(e)
            }
    
    async def _arun(
        self,
        interaction_type: Optional[str] = None,
        key_outcomes: Optional[list] = None,
        hcp_specialty: Optional[str] = None,
        interaction_history: Optional[List[dict]] = None,
    ) -> dict:
        """Async version of _run"""
        return self._run(interaction_type, key_outcomes, hcp_specialty, interaction_history)
