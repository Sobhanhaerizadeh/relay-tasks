from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.dependencies import get_current_user
from core.roles import is_admin
from database import get_db
from models import User
from schemas.response_models import MeResponse
from schemas.user import UserPublic

router = APIRouter(
    tags=["Users"]
)

@router.get(
    "/me",
    response_model=MeResponse,
    summary="Aktuellen Benutzer abrufen",
    description="Gibt die Daten des eingeloggten Benutzers und seine Admin-Rolle zurück."
)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {
        "user_id": current_user.user_id,
        "email": current_user.email,
        "is_admin": is_admin(current_user, db),
    }

@router.get(
    "/users",
    response_model=list[UserPublic],
    summary="Alle Personen im Team"
)
def list_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.scalars(select(User).order_by(User.user_id)).all()