"""Main FastAPI application for ScamShield Sentinel."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import ENVIRONMENT, DEBUG
from .database import init_db, get_session
from .api.routes.analyze import router as analyze_router
from .api.routes.incidents import router as incidents_router
from .api.routes.payment import router as payment_router
from .api.routes.document import router as document_router
from .api.routes.audio import router as audio_router
from .api.routes.auth import router as auth_router
from .api.routes.guardian import router as guardian_router
from .api.routes.intelligence import router as intelligence_router

app = FastAPI(
    title="ScamShield Sentinel API",
    version="0.1.0",
    description="Backend intelligence platform for detecting and preventing sophisticated scams",
    debug=DEBUG,
)

# CORS - configure for production as needed
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Replace with specific origins in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routers
app.include_router(analyze_router, tags=["analysis"])
app.include_router(incidents_router, tags=["incidents"])
app.include_router(payment_router, tags=["analysis"])
app.include_router(document_router, tags=["analysis"])
app.include_router(audio_router, tags=["analysis"])
app.include_router(auth_router, tags=["auth"])
app.include_router(guardian_router, tags=["guardian"])
app.include_router(intelligence_router, tags=["intelligence"])


@app.on_event("startup")
def on_startup() -> None:
    """Initialize database on startup."""
    init_db()


@app.get("/", include_in_schema=False)
async def root() -> dict:
    """Root endpoint."""
    return {"message": "ScamShield Sentinel API", "version": "0.1.0"}


@app.get("/health", include_in_schema=False)
async def health() -> dict:
    """Health check endpoint."""
    return {"status": "healthy", "environment": ENVIRONMENT}