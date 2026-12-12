from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import LoginRequest, LoginResponse, LogoutResponse, UserResponse
from services.auth_service import (
    authenticate_user,
    create_session,
    extract_bearer_token,
    get_current_user,
    revoke_session,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    user = authenticate_user(db, payload.username, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password.",
        )

    session = create_session(db, user)
    response.set_cookie(
        key="route53_session",
        value=session.token,
        httponly=True,
        samesite="lax",
        max_age=7 * 24 * 60 * 60,
    )
    return LoginResponse(
        access_token=session.token,
        token_type="bearer",
        expires_at=session.expires_at,
        user=UserResponse.model_validate(user),
    )


@router.post("/logout", response_model=LogoutResponse)
def logout(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    token = extract_bearer_token(request, request.headers.get("authorization"))
    if token:
        revoke_session(db, token)
    response.delete_cookie(key="route53_session")
    return LogoutResponse(message=f"Signed out '{current_user.username}' successfully.")


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)
