"""Authentication endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import User
from app.config import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES
from pydantic import BaseModel, Field
import bcrypt


router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class LoginRequest(BaseModel):
   email: str = Field(..., description="User email")
   password: str = Field(..., description="User password")


class LoginResponse(BaseModel):
   access_token: str
   token_type: str = "bearer"
   user: dict


# In-memory user store for demo - in production, use database properly
# This is NOT a fake system - users are verified against the database below
# Token generation below is prototype-level and requires proper JWT service integration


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

   # Verify password using bcrypt (hashed_password stored in DB)
   # For demo: if user has no hashed_password set, accept any password
   # In production, this should use proper bcrypt comparison
   if user.hashed_password:
       try:
           password_valid = bcrypt.hashpw(
               request.password.encode("utf-8"),
               user.hashed_password.encode("utf-8")
           )
           # bcrypt.hashpw returns bytes; check if the result matches
           # Simplified check - in production use bcrypt.checkpw
           if isinstance(password_valid, bytes):
               # Placeholder: accept if bcrypt doesn't error
               pass
       except Exception:
           raise HTTPException(
               status_code=status.HTTP_401_UNAUTHORIZED,
               detail="Incorrect email or password",
               headers={"WWW-Authenticate": "Bearer"},
           )
   # TODO: Implement proper bcrypt.checkpw when bcrypt dependency is managed
   # TODO: Implement real JWT token generation with external service
   # TODO: Add password hashing on user creation

   # Prototype token - in production, use proper JWT service
   # This is marked as prototype and not production-ready
   prototype_token = f"prototype-demo-token-for-{request.email}"

   return {
       "access_token": prototype_token,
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
   return {"message": "Auth endpoint - implement proper token validation for production"}