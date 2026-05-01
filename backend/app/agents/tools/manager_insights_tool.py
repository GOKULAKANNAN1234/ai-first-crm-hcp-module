"""Manager insights tool for aggregated CRM analytics."""

from datetime import datetime, timedelta
from typing import Any, Optional
import json

from langchain_core.tools import BaseTool
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field
from sqlalchemy import func

from app.agents.tools.json_utils import parse_llm_json
from app.core.config import settings
from app.models.db_models import HCP, Interaction


class ManagerInsightsInput(BaseModel):
    """Input for answering manager-level natural language CRM questions."""

    query: str = Field(description="Manager analytics query")


class ManagerInsightsTool(BaseTool):
    """Compute aggregate CRM analytics and optionally summarize them with an LLM."""

    name: str = "manager_insights"
    description: str = "Answers manager-level CRM analytics questions from aggregate database data."
    args_schema: type = ManagerInsightsInput
    db_session: Any = None
    llm: Any = None

    def __init__(self, db_session=None, llm=None):
        super().__init__(db_session=db_session, llm=llm)
        if self.llm is None:
            self.llm = self._build_llm()

    def _build_llm(self):
        """Create the configured Groq chat model when an API key is available."""

        if not settings.GROQ_API_KEY:
            return None
        return ChatGroq(model=settings.MODEL_NAME, api_key=settings.GROQ_API_KEY)

    def _empty_data(self, query: str) -> dict:
        """Return a stable empty analytics shape."""

        return {
            "query": query,
            "answer": "No analytics are available until the database is connected and seeded.",
            "top_hcps": [],
            "missed_followups": [],
            "rep_activity_summary": {},
            "trending_topics": [],
        }

    def _collect_analytics(self, query: str) -> dict:
        """Collect aggregate engagement, follow-up, and activity data."""

        if self.db_session is None:
            return self._empty_data(query)

        now = datetime.utcnow()
        thirty_days_ago = now - timedelta(days=30)
        seven_days_ago = now - timedelta(days=7)

        top_rows = (
            self.db_session.query(
                HCP.id,
                HCP.name,
                HCP.specialty,
                func.count(Interaction.id).label("interaction_count"),
                func.max(Interaction.interaction_date).label("last_interaction"),
            )
            .outerjoin(Interaction, Interaction.hcp_id == HCP.id)
            .group_by(HCP.id)
            .order_by(func.count(Interaction.id).desc(), func.max(Interaction.interaction_date).desc())
            .limit(10)
            .all()
        )
        top_hcps = []
        for row in top_rows:
            recency_bonus = 20 if row.last_interaction and row.last_interaction >= thirty_days_ago else 0
            top_hcps.append(
                {
                    "hcp_id": row.id,
                    "name": row.name,
                    "specialty": row.specialty,
                    "interaction_count": row.interaction_count,
                    "last_interaction": row.last_interaction.isoformat() if row.last_interaction else None,
                    "engagement_score": min(int(row.interaction_count or 0) * 15 + recency_bonus, 100),
                }
            )

        interactions = self.db_session.query(Interaction).order_by(Interaction.interaction_date.desc()).all()
        missed_followups = []
        topic_counts = {}
        by_type = {}
        for interaction in interactions:
            by_type[interaction.interaction_type] = by_type.get(interaction.interaction_type, 0) + 1
            for topic in interaction.topics_discussed or []:
                topic_counts[topic] = topic_counts.get(topic, 0) + 1
            if interaction.next_steps and interaction.interaction_date and interaction.interaction_date < seven_days_ago:
                missed_followups.append(
                    {
                        "interaction_id": interaction.id,
                        "hcp_id": interaction.hcp_id,
                        "interaction_date": interaction.interaction_date.isoformat(),
                        "next_steps": interaction.next_steps,
                    }
                )

        trending_topics = [
            {"topic": topic, "count": count}
            for topic, count in sorted(topic_counts.items(), key=lambda item: item[1], reverse=True)[:10]
        ]

        data = {
            "query": query,
            "top_hcps": top_hcps[:5],
            "missed_followups": missed_followups[:20],
            "rep_activity_summary": {"total_interactions": len(interactions), "by_type": by_type},
            "trending_topics": trending_topics,
        }
        data["answer"] = self._format_answer(query, data)
        return data

    def _format_answer(self, query: str, data: dict) -> str:
        """Format analytics as a concise natural-language answer."""

        if self.llm is None:
            if "missed" in query.lower() or "follow" in query.lower():
                return f"{len(data['missed_followups'])} missed follow-ups need review."
            if data["top_hcps"]:
                return f"{data['top_hcps'][0]['name']} is currently the most engaged HCP."
            return "Analytics are ready for review."

        prompt = f"""
You are a CRM analytics assistant for a pharmaceutical sales manager.
Question: {query}
Analytics: {json.dumps(data, default=str)}

Return ONLY valid JSON:
{{"answer": "concise answer", "recommended_action": "manager action"}}
"""
        try:
            content = parse_llm_json(self.llm.invoke(prompt).content)
            return content.get("answer", "Analytics are ready for review.")
        except Exception:
            return "Analytics are ready for review."

    def _run(self, query: str) -> dict:
        """Run manager analytics for a natural language query."""

        try:
            return {"success": True, "data": self._collect_analytics(query), "error": None}
        except Exception as exc:
            return {"success": False, "data": self._empty_data(query), "error": str(exc)}

    async def _arun(self, query: str) -> dict:
        """Async version of _run."""

        return self._run(query)
