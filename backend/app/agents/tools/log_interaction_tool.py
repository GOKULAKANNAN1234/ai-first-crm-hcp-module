"""
Log Interaction Tool - Captures and summarizes interaction data using LLM
"""

from langchain_core.tools import BaseTool
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field
from typing import Any, Optional
from datetime import datetime, timedelta
import json
import re

from app.core.config import settings
from app.agents.tools.json_utils import parse_llm_json

class LogInteractionInput(BaseModel):
    """Input for extracting structured data from interaction text."""

    interaction_text: str = Field(description="The interaction description text")
    hcp_id: Optional[int] = Field(None, description="Healthcare Professional ID")

class LogInteractionTool(BaseTool):
    """Extract structured CRM interaction fields from unstructured notes."""

    name: str = "log_interaction"
    description: str = """
    Captures interaction data and uses LLM to:
    - Summarize the conversation
    - Extract key entities (HCP name, date, topics, outcomes)
    - Generate structured data from unstructured input
    """
    args_schema: type = LogInteractionInput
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
    
    def _fallback_data(self, interaction_text: str, hcp_id: Optional[int]) -> dict:
        """Return sensible extraction defaults when the LLM is unavailable."""

        normalized = interaction_text.lower()
        doctor_match = re.search(r"\b(?:dr\.?|doctor)\s+([A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*)?)", interaction_text, flags=re.I)
        product_matches = re.findall(r"\b(?:product|brand|drug)\s+([A-Z][A-Za-z0-9-]*)", interaction_text, flags=re.I)
        sentiment = "neutral"
        if any(word in normalized for word in ["positive", "good", "great", "interested", "happy", "agreed"]):
            sentiment = "positive"
        if any(word in normalized for word in ["negative", "concern", "concerned", "unhappy", "poor", "declined"]):
            sentiment = "negative"

        interaction_date = datetime.now()
        if "tomorrow" in normalized:
            interaction_date += timedelta(days=1)
        elif "yesterday" in normalized:
            interaction_date -= timedelta(days=1)

        topics = []
        discussed_match = re.search(r"discussed\s+(.+?)(?:\.|,|\band\b|\bsentiment\b|\bi shared\b|$)", interaction_text, flags=re.I)
        if discussed_match:
            topics = [item.strip(" .") for item in re.split(r",| and ", discussed_match.group(1)) if item.strip(" .")]

        next_steps = []
        if any(term in normalized for term in ["follow up", "follow-up", "next week", "next visit"]):
            next_steps.append("Follow up with HCP")
        if "summary" in normalized:
            next_steps.append("Share study summary")

        brochures_shared = any(term in normalized for term in ["brochure", "brochures", "leaflet", "pamphlet"])
        doctor_name = None
        if doctor_match:
            name = re.split(r"\s+(?:and|but|with|discussed|sentiment|was)\b", doctor_match.group(1).strip(), flags=re.I)[0]
            doctor_name = f"Dr. {name.strip()}"

        return {
            "hcp_id": hcp_id,
            "interaction_type": "meeting" if any(word in normalized for word in ["met", "meeting", "visit"]) else "chat",
            "summary": interaction_text[:280],
            "topics": topics,
            "outcomes": ["Brochures shared"] if brochures_shared else [],
            "next_steps": next_steps,
            "sentiment": sentiment,
            "doctor_name": doctor_name,
            "products_discussed": [f"Product {item}" for item in product_matches],
            "interaction_date": interaction_date.isoformat(),
            "duration_minutes": 30,
            "brochures_shared": brochures_shared,
            "confidence_score": 0.55,
        }

    def _normalize(self, extracted: dict, interaction_text: str, hcp_id: Optional[int]) -> dict:
        """Normalize legacy or model-specific extraction keys to the standard schema."""

        normalized = {
            "hcp_id": extracted.get("hcp_id", hcp_id),
            "interaction_type": extracted.get("interaction_type", "chat"),
            "summary": extracted.get("summary") or interaction_text[:280],
            "topics": extracted.get("topics") or extracted.get("topics_discussed") or [],
            "outcomes": extracted.get("outcomes") or extracted.get("key_outcomes") or [],
            "next_steps": extracted.get("next_steps") or [],
            "sentiment": extracted.get("sentiment") or "neutral",
            "doctor_name": extracted.get("doctor_name"),
            "products_discussed": extracted.get("products_discussed") or [],
            "interaction_date": extracted.get("interaction_date"),
            "duration_minutes": extracted.get("duration_minutes"),
            "brochures_shared": extracted.get("brochures_shared"),
            "confidence_score": extracted.get("confidence_score", 0.5),
        }
        normalized["confidence_score"] = self._compute_confidence(normalized)
        return normalized

    def _compute_confidence(self, extracted: dict) -> float:
        """Adjust model confidence using the completeness of extracted fields."""

        score = extracted.get("confidence_score", 0.5)
        if extracted.get("topics") and len(extracted["topics"]) > 0:
            score += 0.1
        if extracted.get("outcomes") and len(extracted["outcomes"]) > 0:
            score += 0.1
        if extracted.get("next_steps") and len(extracted["next_steps"]) > 0:
            score += 0.1
        if extracted.get("sentiment"):
            score += 0.05
        if extracted.get("doctor_name"):
            score += 0.05
        return min(round(score, 2), 1.0)

    def _run(self, interaction_text: str, hcp_id: Optional[int] = None) -> dict:
        """
        Process interaction text and extract structured data
        """
        try:
            if self.llm is None:
                extracted_data = self._fallback_data(interaction_text, hcp_id)
            else:
                prompt = f"""
You are a CRM data extraction assistant for pharmaceutical sales. Analyze the following HCP interaction note and extract structured information.

Interaction Note: {interaction_text}

Extract the following and return ONLY valid JSON (no markdown, no explanation):
{{
  "summary": "Brief 1-2 sentence summary",
  "topics": ["list of medical/business topics discussed"],
  "outcomes": ["list of key outcomes or decisions"],
  "next_steps": ["list of follow-up actions needed"],
  "sentiment": "positive | neutral | negative",
  "doctor_name": "extracted doctor name or null",
  "products_discussed": ["list of pharmaceutical products mentioned"],
  "interaction_date": "ISO date/time; use today when user says today",
  "duration_minutes": estimated duration in minutes or null,
  "brochures_shared": true or false,
  "confidence_score": 0.0 to 1.0
}}
"""

                response = self.llm.invoke(prompt)

                try:
                    extracted_data = parse_llm_json(response.content)
                except json.JSONDecodeError:
                    extracted_data = self._fallback_data(interaction_text, hcp_id)
                    extracted_data["summary"] = response.content[:500]

            extracted_data = self._normalize(extracted_data, interaction_text, hcp_id)

            return {
                "success": True,
                "data": extracted_data,
                "error": None,
            }
        except Exception as exc:
            return {
                "success": False,
                "data": self._fallback_data(interaction_text, hcp_id),
                "error": str(exc),
            }
    
    async def _arun(self, interaction_text: str, hcp_id: Optional[int] = None) -> dict:
        """Async version of _run"""
        return self._run(interaction_text, hcp_id)
