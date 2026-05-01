"""Seed the CRM database with demo HCPs, interactions, and insights."""

from datetime import datetime, timedelta

from app.db.database import Base, SessionLocal, engine
from app.models.db_models import HCP, Interaction, InteractionInsight


def seed_database() -> None:
    """Populate the configured database with repeatable demo data."""

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(HCP).count() > 0:
            print("Seed data already exists; skipping.")
            return

        hcps = [
            HCP(name="Dr. Anika Rao", email="anika.rao@example.com", phone="555-0101", specialty="Cardiology", territory="North", organization="Metro Heart Institute"),
            HCP(name="Dr. Miguel Santos", email="miguel.santos@example.com", phone="555-0102", specialty="Oncology", territory="West", organization="City Cancer Center"),
            HCP(name="Dr. Priya Menon", email="priya.menon@example.com", phone="555-0103", specialty="Endocrinology", territory="South", organization="Lakeside Clinic"),
            HCP(name="Dr. Elaine Park", email="elaine.park@example.com", phone="555-0104", specialty="Neurology", territory="East", organization="NeuroCare Hospital"),
            HCP(name="Dr. Omar Khan", email="omar.khan@example.com", phone="555-0105", specialty="Pediatrics", territory="Central", organization="Children First Medical"),
        ]
        db.add_all(hcps)
        db.commit()
        for hcp in hcps:
            db.refresh(hcp)

        interaction_types = ["meeting", "call", "email", "webinar"]
        topics = [["adherence", "guidelines"], ["trial data", "safety"], ["patient access", "samples"], ["formulary", "outcomes"]]
        interactions = []
        for index in range(20):
            hcp = hcps[index % len(hcps)]
            interactions.append(
                Interaction(
                    hcp_id=hcp.id,
                    interaction_type=interaction_types[index % len(interaction_types)],
                    interaction_date=datetime.utcnow() - timedelta(days=index * 3),
                    duration_minutes=20 + index,
                    topics_discussed=topics[index % len(topics)],
                    key_outcomes=[f"Outcome {index + 1}", "Confirmed interest"],
                    next_steps=["Send study summary", "Schedule follow-up"] if index % 2 == 0 else [],
                    notes=f"Demo interaction {index + 1} with {hcp.name}.",
                    source="form",
                    ai_summarized=1,
                    confidence_score=0.72 + (index % 4) * 0.05,
                )
            )
        db.add_all(interactions)
        db.commit()

        for interaction in interactions[:5]:
            db.refresh(interaction)
            db.add(
                InteractionInsight(
                    interaction_id=interaction.id,
                    hcp_id=interaction.hcp_id,
                    insight_type="recommendation",
                    insight_content={"priority": "medium", "strategy": "Prepare concise clinical follow-up."},
                )
            )
        db.commit()
        print("Seed data created.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
