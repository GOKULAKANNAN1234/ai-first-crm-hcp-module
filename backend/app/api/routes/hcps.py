from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.api.schemas.schemas import HCP, HCPCreate
from app.core.auth import get_current_user
from app.core.exceptions import HCPNotFoundException
from app.services.hcp_service import HCPService

router = APIRouter(dependencies=[Depends(get_current_user)])

@router.post("", response_model=HCP)
async def create_hcp(
    hcp: HCPCreate,
    db: Session = Depends(get_db)
):
    """
    Create a new HCP (Healthcare Professional)
    """
    service = HCPService(db)
    return service.create_hcp(hcp)

@router.get("/{hcp_id}", response_model=HCP)
async def get_hcp(
    hcp_id: int,
    db: Session = Depends(get_db)
):
    """
    Retrieve a specific HCP
    """
    service = HCPService(db)
    hcp = service.get_hcp(hcp_id)
    if not hcp:
        raise HCPNotFoundException("HCP not found")
    return hcp

@router.get("")
async def search_hcps(
    name: str = None,
    specialty: str = None,
    limit: int = 20,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    """
    Search HCPs by name or specialty
    """
    service = HCPService(db)
    results = service.search_hcps(name=name, specialty=specialty, limit=limit, offset=offset)
    return {"items": results, "total": service.count_hcps(name=name, specialty=specialty), "limit": limit, "offset": offset}

@router.put("/{hcp_id}", response_model=HCP)
async def update_hcp(
    hcp_id: int,
    hcp_data: HCPCreate,
    db: Session = Depends(get_db)
):
    """
    Update an HCP
    """
    service = HCPService(db)
    result = service.update_hcp(hcp_id, hcp_data)
    if not result:
        raise HCPNotFoundException("HCP not found")
    return result

@router.delete("/{hcp_id}")
async def delete_hcp(
    hcp_id: int,
    db: Session = Depends(get_db)
):
    """
    Delete an HCP
    """
    service = HCPService(db)
    success = service.delete_hcp(hcp_id)
    if not success:
        raise HCPNotFoundException("HCP not found")
    return {"message": "HCP deleted successfully"}
