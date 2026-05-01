from sqlalchemy import Column, Integer, String, DateTime, Text, Float, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.database import Base

class HCP(Base):
    """Healthcare professional account profile."""

    __tablename__ = "hcps"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    email = Column(String(255), unique=True, index=True)
    phone = Column(String(20))
    specialty = Column(String(255))
    territory = Column(String(255))
    organization = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    interactions = relationship("Interaction", back_populates="hcp")

class Interaction(Base):
    """Logged HCP interaction with optional AI extraction metadata."""

    __tablename__ = "interactions"
    
    id = Column(Integer, primary_key=True, index=True)
    hcp_id = Column(Integer, ForeignKey("hcps.id"), nullable=False)
    interaction_type = Column(String(50), nullable=False)  # meeting, call, email, webinar
    interaction_date = Column(DateTime, nullable=False)
    duration_minutes = Column(Integer)
    topics_discussed = Column(JSON)  # Native JSON list
    key_outcomes = Column(JSON)  # Native JSON list
    next_steps = Column(JSON)  # Native JSON list
    notes = Column(Text)
    source = Column(String(50))  # 'form' or 'chat'
    ai_summarized = Column(Integer, default=0)  # boolean as integer
    confidence_score = Column(Float)  # LLM confidence score
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    hcp = relationship("HCP", back_populates="interactions")

class InteractionHistory(Base):
    """Audit trail entry for interaction changes."""

    __tablename__ = "interaction_history"
    
    id = Column(Integer, primary_key=True, index=True)
    interaction_id = Column(Integer, ForeignKey("interactions.id"), nullable=False)
    previous_data = Column(JSON)  # JSON of previous state
    change_type = Column(String(50))  # 'created', 'updated', 'edited'
    changed_by = Column(String(255))
    changed_at = Column(DateTime, default=datetime.utcnow)

class InteractionInsight(Base):
    """Persisted AI insight or recommendation for an interaction."""

    __tablename__ = "interaction_insights"
    
    id = Column(Integer, primary_key=True, index=True)
    interaction_id = Column(Integer, ForeignKey("interactions.id"), nullable=False)
    hcp_id = Column(Integer, ForeignKey("hcps.id"), nullable=False)
    insight_type = Column(String(100))  # 'recommendation', 'pattern', 'trend'
    insight_content = Column(JSON)  # JSON with insight details
    generated_at = Column(DateTime, default=datetime.utcnow)
