"""Macht einen User zum Admin.

Aufruf (im Ordner backend, venv aktiv):
    python make_admin.py <email>
"""
import sys

from sqlalchemy import select

from core.roles import is_admin
from database import SessionLocal
from models import Role, User, UserRole


def make_admin(email: str) -> None:
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            print(f"Kein User mit der E-Mail {email} gefunden.")
            sys.exit(1)

        admin_role = db.scalar(select(Role).where(Role.role_name == "admin"))
        if admin_role is None:
            print("Rolle 'admin' fehlt. Zuerst 'alembic upgrade head' ausführen.")
            sys.exit(1)

        if is_admin(user, db):
            print(f"{email} ({user.username or 'ohne Username'}) ist schon Admin. Nichts zu tun.")
            return

        db.add(UserRole(user_id=user.user_id, role_id=admin_role.role_id))
        db.commit()
        print(f"{email} ({user.username or 'ohne Username'}) ist jetzt Admin.")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Aufruf: python make_admin.py <email>")
        sys.exit(1)
    make_admin(sys.argv[1])