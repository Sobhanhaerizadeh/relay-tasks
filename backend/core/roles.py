from sqlalchemy import select
from sqlalchemy.orm import Session

from models import Role, User, UserRole


def is_admin(user: User, db: Session) -> bool:
    """Gibt True zurück, wenn der User die Rolle 'admin' hat."""
    admin_entry = db.scalar(
        select(UserRole)
        .join(Role)
        .where(UserRole.user_id == user.user_id, Role.role_name == "admin") 
    )
    return admin_entry is not None