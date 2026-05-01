"""LangGraph CRM agent with conditional tool routing."""

from typing import Any, List, Optional, TypedDict
import json

from langchain_groq import ChatGroq
from langgraph.graph import END, StateGraph

from app.agents.tools.edit_interaction_tool import EditInteractionTool
from app.agents.tools.generate_insights_tool import GenerateInsightsTool
from app.agents.tools.json_utils import parse_llm_json
from app.agents.tools.log_interaction_tool import LogInteractionTool
from app.agents.tools.manager_insights_tool import ManagerInsightsTool
from app.agents.tools.recommend_next_action_tool import RecommendNextActionTool
from app.agents.tools.retrieve_hcp_data_tool import RetrieveHCPDataTool
from app.core.config import settings


class AgentState(TypedDict):
    """State carried through the CRM agent graph."""

    messages: List[Any]
    current_interaction: dict
    interaction_history: Optional[List[dict]]
    extracted_data: Optional[dict]
    hcp_data: Optional[dict]
    recommendations: Optional[dict]
    insights: Optional[dict]
    query_result: Optional[dict]
    intent: Optional[str]
    error: Optional[str]
    response_text: str
    step: str


class CRMAgent:
    """LangGraph-based CRM agent that routes work based on detected intent."""

    VALID_INTENTS = {
        "log_interaction",
        "edit_interaction",
        "retrieve_data",
        "get_recommendations",
        "get_insights",
        "manager_query",
        "general_query",
    }

    def __init__(self, db_session=None):
        self.graph = StateGraph(AgentState)
        self.llm = self._build_llm()
        self.log_interaction_tool = LogInteractionTool()
        self.edit_interaction_tool = EditInteractionTool(db_session=db_session)
        self.retrieve_hcp_tool = RetrieveHCPDataTool(db_session=db_session)
        self.recommend_action_tool = RecommendNextActionTool()
        self.generate_insights_tool = GenerateInsightsTool()
        self.manager_insights_tool = ManagerInsightsTool(db_session=db_session)
        self._build_graph()

    def _build_llm(self):
        """Create the configured Groq model for intent classification."""

        if not settings.GROQ_API_KEY:
            return None
        return ChatGroq(model=settings.MODEL_NAME, api_key=settings.GROQ_API_KEY)

    def _build_graph(self):
        """Build the conditional LangGraph state machine."""

        self.graph.add_node("intent_classifier", self._intent_classifier)
        self.graph.add_node("extract_and_log", self._extract_and_log)
        self.graph.add_node("edit_interaction", self._edit_interaction)
        self.graph.add_node("retrieve_hcp_data", self._retrieve_hcp_data)
        self.graph.add_node("generate_recommendations", self._generate_recommendations)
        self.graph.add_node("generate_insights", self._generate_insights)
        self.graph.add_node("manager_insights", self._manager_insights)
        self.graph.add_node("handle_general", self._handle_general)
        self.graph.add_node("finalize", self._finalize)

        self.graph.add_conditional_edges(
            "intent_classifier",
            self._route_intent,
            {
                "log_interaction": "extract_and_log",
                "edit_interaction": "edit_interaction",
                "retrieve_data": "retrieve_hcp_data",
                "get_recommendations": "generate_recommendations",
                "get_insights": "generate_insights",
                "manager_query": "manager_insights",
                "general_query": "handle_general",
            },
        )
        self.graph.add_edge("extract_and_log", "generate_recommendations")
        self.graph.add_edge("generate_recommendations", "finalize")
        self.graph.add_edge("generate_insights", "finalize")
        self.graph.add_edge("edit_interaction", "finalize")
        self.graph.add_edge("retrieve_hcp_data", "finalize")
        self.graph.add_edge("manager_insights", "finalize")
        self.graph.add_edge("handle_general", "finalize")
        self.graph.add_edge("finalize", END)
        self.graph.set_entry_point("intent_classifier")

    def _classify_with_rules(self, text: str) -> str:
        """Classify intent with deterministic keyword rules."""

        normalized = text.lower()
        interaction_terms = ["met", "called", "emailed", "discussed", "meeting", "webinar", "doctor", "dr."]
        recommendation_terms = ["recommend", "next action", "follow up", "follow-up"]
        manager_terms = ["most engaged", "missed follow", "trending topics", "dashboard", "manager", "top doctor"]
        if any(term in normalized for term in manager_terms):
            return "manager_query"
        if any(term in normalized for term in ["edit", "update", "change", "correct", "actually", "sorry", "mistake"]):
            return "edit_interaction"
        if any(term in normalized for term in ["show", "retrieve", "history", "profile", "details"]):
            return "retrieve_data"
        if any(term in normalized for term in interaction_terms):
            return "log_interaction"
        if any(term in normalized for term in recommendation_terms):
            return "get_recommendations"
        if any(term in normalized for term in ["insight", "trend", "pattern", "analyze"]):
            return "get_insights"
        return "general_query"

    def _intent_classifier(self, state: AgentState) -> AgentState:
        """Classify the user's intent and store it in graph state."""

        state["step"] = "Classifying intent"
        text = state["current_interaction"].get("interaction_text") or state["current_interaction"].get("text", "")
        intent = self._classify_with_rules(text)
        rule_intent = intent

        if self.llm is not None:
            prompt = f"""
Classify this CRM request into exactly one intent:
log_interaction, edit_interaction, retrieve_data, get_recommendations, get_insights, manager_query, general_query.

Manager-level analytics questions such as "Which doctor is most engaged?", "Show missed follow-ups", and
"What are trending topics this month?" must be manager_query.

Request: {text}
Return ONLY valid JSON: {{"intent": "one_intent"}}
"""
            try:
                parsed = parse_llm_json(self.llm.invoke(prompt).content)
                candidate = parsed.get("intent")
                if rule_intent in {"log_interaction", "edit_interaction"} and candidate not in {"retrieve_data"}:
                    intent = rule_intent
                elif candidate in self.VALID_INTENTS:
                    intent = candidate
            except Exception:
                pass

        state["intent"] = intent
        return state

    def _route_intent(self, state: AgentState) -> str:
        """Map detected intent to the next graph node."""

        return state.get("intent") or "general_query"

    def _extract_and_log(self, state: AgentState) -> AgentState:
        """Extract structured interaction data from raw text."""

        state["step"] = "Extracting interaction"
        current = state["current_interaction"]
        result = self.log_interaction_tool._run(
            interaction_text=current.get("interaction_text") or current.get("text", ""),
            hcp_id=current.get("hcp_id"),
        )
        if result["success"]:
            state["extracted_data"] = result["data"]
        else:
            state["extracted_data"] = result.get("data")
            state["error"] = result.get("error")
        return state

    def _edit_interaction(self, state: AgentState) -> AgentState:
        """Run the edit tool with explicit edit fields from input."""

        state["step"] = "Editing interaction"
        current = state["current_interaction"]
        result = self.edit_interaction_tool._run(
            interaction_id=current.get("interaction_id") or current.get("id", 0),
            field_name=current.get("field_name", "__form_patch__"),
            new_value=current.get("new_value", current.get("interaction_text") or current.get("text", "")),
        )
        state["query_result"] = result.get("data", {})
        if result["success"] and state["query_result"].get("updated_fields") is not None:
            state["extracted_data"] = {
                **(current.get("current_form") or {}),
                **state["query_result"].get("updated_fields", {}),
            }
        if not result["success"]:
            state["error"] = result.get("error")
        return state

    def _retrieve_hcp_data(self, state: AgentState) -> AgentState:
        """Retrieve HCP data from the database-backed tool."""

        state["step"] = "Retrieving HCP data"
        current = state["current_interaction"]
        result = self.retrieve_hcp_tool._run(hcp_id=current.get("hcp_id"), hcp_name=current.get("hcp_name"))
        data = result.get("data", {})
        state["hcp_data"] = data.get("hcp_data")
        state["interaction_history"] = data.get("interaction_history", [])
        state["query_result"] = data
        if not result["success"]:
            state["error"] = result.get("error")
        return state

    def _generate_recommendations(self, state: AgentState) -> AgentState:
        """Generate next-action recommendations when routed to this capability."""

        state["step"] = "Generating recommendations"
        current = state["current_interaction"]
        extracted = state.get("extracted_data") or {}
        hcp_data = state.get("hcp_data") or {}
        result = self.recommend_action_tool._run(
            interaction_type=current.get("interaction_type") or extracted.get("interaction_type") or current.get("type"),
            key_outcomes=extracted.get("outcomes") or current.get("key_outcomes") or [],
            hcp_specialty=hcp_data.get("specialty") or current.get("hcp_specialty"),
            interaction_history=state.get("interaction_history") or current.get("interaction_history") or [],
        )
        state["recommendations"] = result.get("data", {})
        if not result["success"]:
            state["error"] = result.get("error")
        return state

    def _generate_insights(self, state: AgentState) -> AgentState:
        """Generate HCP insights when routed to this capability."""

        state["step"] = "Generating insights"
        current = state["current_interaction"]
        result = self.generate_insights_tool._run(
            interaction_id=current.get("interaction_id") or current.get("id", 0),
            hcp_id=current.get("hcp_id", 0),
            interaction_history=state.get("interaction_history") or current.get("interaction_history") or [],
            current_interaction_summary=(state.get("extracted_data") or {}).get("summary"),
        )
        state["insights"] = result.get("data", {})
        if not result["success"]:
            state["error"] = result.get("error")
        return state

    def _manager_insights(self, state: AgentState) -> AgentState:
        """Answer manager-level analytics questions."""

        state["step"] = "Generating manager insights"
        text = state["current_interaction"].get("interaction_text") or state["current_interaction"].get("text", "")
        result = self.manager_insights_tool._run(query=text)
        state["query_result"] = result.get("data", {})
        if not result["success"]:
            state["error"] = result.get("error")
        return state

    def _handle_general(self, state: AgentState) -> AgentState:
        """Handle general CRM questions without invoking business tools."""

        state["step"] = "Handling general query"
        state["response_text"] = "I can log HCP interactions, retrieve HCP history, recommend next actions, and summarize CRM insights."
        return state

    def _finalize(self, state: AgentState) -> AgentState:
        """Build a human-readable response from whichever tools actually ran."""

        state["step"] = "Finalizing"
        query_result = state.get("query_result") or {}
        if state.get("error"):
            state["response_text"] = f"Processed with a warning: {state['error']}"
        elif query_result.get("answer"):
            state["response_text"] = query_result["answer"]
        elif state.get("extracted_data"):
            state["response_text"] = state["extracted_data"].get("summary") or "Interaction details extracted."
        elif state.get("recommendations"):
            state["response_text"] = state["recommendations"].get("strategy") or "Recommendations generated."
        elif state.get("insights"):
            state["response_text"] = state["insights"].get("rep_recommendation") or "Insights generated."
        elif state.get("hcp_data"):
            state["response_text"] = f"Retrieved HCP data for {state['hcp_data'].get('name', 'the requested HCP')}."
        elif not state.get("response_text"):
            state["response_text"] = "Request processed."
        return state

    def compile(self):
        """Compile the graph for execution."""

        return self.graph.compile()

    def run(self, interaction_data: dict):
        """Run the agent with normalized interaction or query data."""

        initial_state = AgentState(
            messages=[],
            current_interaction=interaction_data,
            interaction_history=interaction_data.get("conversation_history", []),
            extracted_data=None,
            hcp_data=None,
            recommendations=None,
            insights=None,
            query_result=None,
            intent=None,
            error=None,
            response_text="",
            step="initialized",
        )
        return self.compile().invoke(initial_state)
