from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse
from app.core.config import settings
from app.api.routes import auth, dashboard, hcps, insights, interactions
from app.core.exceptions import AuthenticationError, HCPNotFoundException, InteractionNotFoundException, AgentProcessingError
from app.db.database import engine, Base
import app.models.db_models  # noqa: F401  — register all models with Base

# Initialize FastAPI app
app = FastAPI(
    title="AI-First CRM HCP Module",
    description="Healthcare Professional Interaction Logger with AI Agent",
    version="1.0.0"
)

# Create all database tables on startup
@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)

# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routes
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(interactions.router, prefix="/api/interactions", tags=["interactions"])
app.include_router(hcps.router, prefix="/api/hcps", tags=["hcps"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])
app.include_router(insights.router, prefix="/api/insights", tags=["insights"])

@app.exception_handler(HCPNotFoundException)
async def hcp_not_found_handler(request, exc):
    """Return a 404 response for missing HCP records."""

    return JSONResponse(status_code=404, content={"detail": str(exc)})

@app.exception_handler(InteractionNotFoundException)
async def interaction_not_found_handler(request, exc):
    """Return a 404 response for missing interaction records."""

    return JSONResponse(status_code=404, content={"detail": str(exc)})

@app.exception_handler(AuthenticationError)
async def authentication_error_handler(request, exc):
    """Return a 401 response for authentication errors."""

    return JSONResponse(status_code=401, content={"detail": str(exc)})

@app.exception_handler(AgentProcessingError)
async def agent_error_handler(request, exc):
    """Return a 400 response for agent-processing failures."""

    return JSONResponse(status_code=400, content={"detail": str(exc)})

@app.get("/")
async def root():
    return {
        "message": "AI-First CRM HCP Module API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
