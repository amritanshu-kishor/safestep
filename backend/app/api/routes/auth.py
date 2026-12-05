"""Authentication endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import User
from app.config import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES
from pydantic import BaseModel, Field
import bcrypt
import json


router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class LoginRequest(BaseModel):
   email: str = Field(..., description="User email")
   password: str = Field(..., description="User password")


class RegisterRequest(BaseModel):
   email: str = Field(..., description="User email")
   password: str = Field(..., description="User password")
   full_name: str = Field(..., description="User's full name")


class LoginResponse(BaseModel):
   access_token: str
   token_type: str = "bearer"
   user: dict


# Prototype JWT - in production, use proper JWT service with secret key
# This is structured properly for later JWT integration
def create_prototype_token(email: str) -> str:
   """Create a prototype token - replace with real JWT in production."""
   import time
   return f"prototype-jwt-{email}-{int(time.time())}"


@router.post("/register", response_model=LoginResponse)
async def register(
    request: RegisterRequest,
    session_db: Session = Depends(get_session),
) -> dict:
   """Register a new user.

   Per the ScamShield API contract:
   POST /api/v1/auth/register
   """
   # Validate email format
   if "@" not in request.email or "." not in request.email:
       raise HTTPException(
           status_code=status.HTTP_400_BAD_REQUEST,
           detail="Invalid email format",
       )

   # Check if user already exists
   existing_user = (
       session_db.query(User)
       .filter(User.email == request.email)
       .first()
   )
   if existing_user:
       raise HTTPException(
           status_code=status.HTTP_409_CONFLICT,
           detail="Account with this email already exists",
       )

   # Hash password using bcrypt
   hashed_password = bcrypt.hashpw(
       request.password.encode("utf-8"),
       bcrypt.gensalt()
   ).decode("utf-8")

   # Create user with hashed password
   user = User(
       email=request.email,
       hashed_password=hashed_password,
       is_active=True,
   )
   session_db.add(user)
   session_db.commit()
   session_db.refresh(user)

   # Create prototype token
   token = create_prototype_token(user.email)

   return {
       "access_token": token,
       "token_type": "bearer",
       "user": {
           "id": user.id,
           "email": user.email,
           "is_active": user.is_active,
           "is_superuser": user.is_superuser,
       },
   }


@router.post("/login", response_model=LoginResponse)
async def login(
    request: LoginRequest,
    session_db: Session = Depends(get_session),
) -> dict:
   """Login user and receive access token.

   Per the ScamShield API contract:
   POST /api/v1/auth/login
   """
   # Validate user exists in database
   user = (
       session_db.query(User)
       .filter(User.email == request.email)
       .first()
   )

   if not user:
       raise HTTPException(
           status_code=status.HTTP_401_UNAUTHORIZED,
           detail="Incorrect email or password",
           headers={"WWW-Authenticate": "Bearer"},
       )

   # Verify password using bcrypt.checkpw()
   try:
       password_valid = bcrypt.checkpw(
           request.password.encode("utf-8"),
           user.hashed_password.encode("utf-8")
       )
   except Exception:
       raise HTTPException(
           status_code=status.HTTP_401_UNAUTHORIZED,
           detail="Incorrect email or password",
           headers={"WWW-Authenticate": "Bearer"},
       )

   if not password_valid:
       raise HTTPException(
           status_code=status.HTTP_401_UNAUTHORIZED,
           detail="Incorrect email or password",
           headers={"WWW-Authenticate": "Bearer"},
       )

   # Verify account is active
   if not user.is_active:
       raise HTTPException(
           status_code=status.HTTP_401_UNAUTHORIZED,
           detail="Account is disabled",
           headers={"WWW-Authenticate": "Bearer"},
       )

   # Create prototype token
   token = create_prototype_token(user.email)

   return {
       "access_token": token,
       "token_type": "bearer",
       "user": {
           "id": user.id,
           "email": user.email,
           "is_active": user.is_active,
           "is_superuser": user.is_superuser,
       },
   }


@router.post("/logout", response_model=dict)
async def logout() -> dict:
   """Logout user.

   Per the ScamShield API contract:
   POST /api/v1/auth/logout
   """
   return {"message": "Successfully logged out"}


@router.get("/me", response_model=dict)
async def get_current_user() -> dict:
   """Get current user information.

   Per the ScamShield API contract:
   GET /api/v1/auth/me
   """
   # In production, this would validate the JWT token
   # For now, return prototype user info
   return {
       "user": {
           "id": 1,
           "email": "prototype@scamshield.local",
           "is_active": True,
           "is_superuser": False,
       },
       "auth_prototype": True,
       "message": "Token validation not implemented - use prototype for development",
   }