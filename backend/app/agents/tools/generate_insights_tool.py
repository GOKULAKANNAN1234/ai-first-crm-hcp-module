"""
Generate Insights Tool - Creates insights from interaction patterns
"""

from langchain_core.tools import BaseTool
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field
from typing import Any, Optional, List
import json

from app.core.config import settings
from app.agents.tools.json_utils import parse_llm_json

class GenerateInsightsInput(BaseModel):
    """Input for generating HCP interaction insights."""

    interaction_id: int = Field(description="Current interaction ID")
    hcp_id: int = Field(description="HCP ID")
    interaction_history: Optional[List[dict]] = Field(None, description="Previous interactions")
    current_interaction_summary: Optional[str] = Field(None, description="Current interaction summary")

class GenerateInsightsTool(BaseTool):
    """Analyze interaction history and produce actionable CRM insights."""

    name: str = "generate_insights"
    description: str = """
    Analyzes interaction patterns and generates CRM insights:
    - Engagement patterns
    - Preferred communication methods
    - Topic trends
    - Optimal interaction timing
    - Strategic recommendations for the field rep
    """
    args_schema: type = GenerateInsightsInput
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
    
    def _fallback_insights(self) -> dict:
        """Return deterministic insights when the LLM is unavailable."""

        return {
            "engagement_score": 50,
            "engagement_trend": "stable",
            "preferred_contact_method": "email",
            "trending_topics": [],
            "optimal_contact_timing": "Mid-week morning",
            "risk_flags": [],
            "opportunities": ["Maintain regular follow-up cadence"],
            "rep_recommendation": "Continue regular contact and document outcomes.",
        }

    def _run(
        self,
        interaction_id: int,
        hcp_id: int,
        interaction_history: Optional[List[dict]] = None,
        current_interaction_summary: Optional[str] = None,
    ) -> dict:
        """
        Generate insights from interaction data
        """
        try:
            interaction_history = interaction_history or []

            if self.llm is None:
                return {
                    "success": True,
                    "data": self._fallback_insights(),
                    "error": None,
                }
            
            prompt = f"""
You are a CRM analytics engine. Analyze the interaction history for this HCP and generate actionable business insights.

HCP ID: {hcp_id}
Current Interaction: {current_interaction_summary or f'Interaction #{interaction_id}'}
Interaction History: {json.dumps(interaction_history, default=str)}

Return ONLY valid JSON:
{{
  "engagement_score": 0-100,
  "engagement_trend": "increasing | stable | decreasing",
  "preferred_contact_method": "based on history patterns",
  "trending_topics": ["frequently discussed topics"],
  "optimal_contact_timing": "best day/time pattern",
  "risk_flags": ["any concerning patterns, e.g., 'No interaction in 30+ days'"],
  "opportunities": ["business opportunities identified"],
  "rep_recommendation": "strategic advice for the field rep"
}}
"""
            
            response = self.llm.invoke(prompt)
            
            try:
                insights = parse_llm_json(response.content)
            except json.JSONDecodeError:
                insights = self._fallback_insights()
            
            return {
                "success": True,
                "data": insights,
                "error": None,
            }
        
        except Exception as e:
            return {
                "success": False,
                "data": self._fallback_insights(),
                "error": str(e)
            }
    
    async def _arun(
        self,
        interaction_id: int,
        hcp_id: int,
        interaction_history: Optional[List[dict]] = None,
        current_interaction_summary: Optional[str] = None,
    ) -> dict:
        """Async version of _run"""
        return self._run(interaction_id, hcp_id, interaction_history, current_interaction_summary)
