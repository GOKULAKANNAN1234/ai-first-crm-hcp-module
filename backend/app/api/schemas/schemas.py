from pydantic import BaseModel, Field
from datetime import datetime
from typing import Any, List, Optional

class HCPBase(BaseModel):
    """Shared fields for creating and returning HCP records."""

    name: str
    email: str
    phone: Optional[str] = None
    specialty: Optional[str] = None
    territory: Optional[str] = None
    organization: Optional[str] = None

class HCPCreate(HCPBase):
    """Payload for creating or updating an HCP."""

    pass

class HCP(HCPBase):
    """HCP response model."""

    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class InteractionBase(BaseModel):
    """Shared fields for interaction create and response models."""

    hcp_id: int
    interaction_type: str
    interaction_date: datetime
    duration_minutes: Optional[int] = None
    topics_discussed: List[str] = Field(default_factory=list)
    key_outcomes: List[str] = Field(default_factory=list)
    next_steps: List[str] = Field(default_factory=list)
    notes: Optional[str] = None
    source: str = "form"
    confidence_score: Optional[float] = None

class InteractionCreate(InteractionBase):
    """Payload for creating or updating an interaction."""

    pass

class Interaction(InteractionBase):
    """Interaction response model."""

    id: int
    ai_summarized: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class InteractionWithHCP(Interaction):
    """Interaction response enriched with HCP details."""

    hcp: HCP

class ChatMessage(BaseModel):
    """Single chat message sent to the CRM agent."""

    role: str  # 'user' or 'assistant'
    content: str
    timestamp: Optional[datetime] = None

class ChatProcessRequest(BaseModel):
    """Chat request payload for AI processing."""

    message: str
    conversation_history: List[ChatMessage] = Field(default_factory=list)
    current_form: Optional[dict[str, Any]] = Field(default_factory=dict)

class StandardInteractionData(BaseModel):
    """Unified AI extraction shape used by chat and form flows."""

    hcp_id: Optional[int] = None
    interaction_type: Optional[str] = None
    summary: Optional[str] = None
    topics: List[str] = Field(default_factory=list)
    outcomes: List[str] = Field(default_factory=list)
    next_steps: List[str] = Field(default_factory=list)
    sentiment: Optional[str] = None
    confidence_score: float = 0.0
    doctor_name: Optional[str] = None
    products_discussed: List[str] = Field(default_factory=list)
    interaction_date: Optional[datetime] = None
    duration_minutes: Optional[int] = None
    brochures_shared: Optional[bool] = None

class ChatProcessResponse(BaseModel):
    """Structured response returned after the CRM agent processes chat."""

    response: str
    extracted_data: Optional[StandardInteractionData] = None
    recommendations: Optional[dict] = None
    insights: Optional[dict] = None
    confidence: float
    next_suggested_fields: List[str] = Field(default_factory=list)
    intent: Optional[str] = None
    query_result: Optional[dict] = None

class PaginatedResponse(BaseModel):
    """Simple pagination envelope for list endpoints."""

    items: list
    total: int
    limit: int
    offset: int

class LoginRequest(BaseModel):
    """Username and password payload for demo auth."""

    username: str
    password: str

class TokenResponse(BaseModel):
    """Bearer token response returned by login."""

    access_token: str
    token_type: str = "bearer"
