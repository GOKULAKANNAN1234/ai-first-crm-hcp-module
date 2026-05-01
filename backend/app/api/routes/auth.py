"""Authentication routes for the demo CRM API."""

from fastapi import APIRouter, Depends

from app.api.schemas.schemas import LoginRequest, TokenResponse
from app.core.auth import DEMO_USER, create_access_token, get_current_user
from app.core.exceptions import AuthenticationError

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """Authenticate the demo user and return a bearer token."""

    if request.username != DEMO_USER["username"] or request.password != DEMO_USER["password"]:
        raise AuthenticationError("Invalid username or password")
    return TokenResponse(access_token=create_access_token({"sub": request.username}))


@router.get("/me")
async def me(current_user: dict = Depends(get_current_user)):
    """Return the currently authenticated user."""

    return current_user
