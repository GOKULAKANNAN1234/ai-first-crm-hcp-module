from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.models.db_models import HCP
from app.api.schemas.schemas import HCPCreate
from datetime import datetime

class HCPService:
    """Business logic for HCP CRUD and search."""

    def __init__(self, db: Session):
        self.db = db
    
    def create_hcp(self, hcp: HCPCreate):
        """Create a new HCP"""
        db_hcp = HCP(
            name=hcp.name,
            email=hcp.email,
            phone=hcp.phone,
            specialty=hcp.specialty,
            territory=hcp.territory,
            organization=hcp.organization
        )
        self.db.add(db_hcp)
        self.db.commit()
        self.db.refresh(db_hcp)
        return db_hcp
    
    def get_hcp(self, hcp_id: int):
        """Get HCP by ID"""
        return self.db.query(HCP).filter(HCP.id == hcp_id).first()
    
    def search_hcps(self, name: str = None, specialty: str = None, limit: int = 20, offset: int = 0):
        """Search HCPs by name or specialty"""
        query = self.db.query(HCP)
        
        if name:
            query = query.filter(HCP.name.ilike(f"%{name}%"))
        
        if specialty:
            query = query.filter(HCP.specialty.ilike(f"%{specialty}%"))
        
        return query.order_by(HCP.name).offset(offset).limit(limit).all()

    def count_hcps(self, name: str = None, specialty: str = None):
        """Count HCPs matching optional filters."""

        query = self.db.query(HCP)
        if name:
            query = query.filter(HCP.name.ilike(f"%{name}%"))
        if specialty:
            query = query.filter(HCP.specialty.ilike(f"%{specialty}%"))
        return query.count()
    
    def update_hcp(self, hcp_id: int, hcp_data: HCPCreate):
        """Update an HCP"""
        db_hcp = self.get_hcp(hcp_id)
        if not db_hcp:
            return None
        
        db_hcp.name = hcp_data.name
        db_hcp.email = hcp_data.email
        db_hcp.phone = hcp_data.phone
        db_hcp.specialty = hcp_data.specialty
        db_hcp.territory = hcp_data.territory
        db_hcp.organization = hcp_data.organization
        db_hcp.updated_at = datetime.utcnow()
        
        self.db.commit()
        self.db.refresh(db_hcp)
        return db_hcp
    
    def delete_hcp(self, hcp_id: int):
        """Delete an HCP"""
        db_hcp = self.get_hcp(hcp_id)
        if not db_hcp:
            return False
        self.db.delete(db_hcp)
        self.db.commit()
        return True
