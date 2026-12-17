import os
os.environ.setdefault("SECRET_KEY", "test-secret")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from limiter import limiter
from main import app
from models import Role, User, UserRole

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestSession = sessionmaker(bind=engine)


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    def test_db():
        with TestSession() as db:
            yield db

    app.dependency_overrides[get_db] = test_db
    limiter.reset()  
    yield TestClient(app)
    app.dependency_overrides.clear()

@pytest.fixture
def login(client):
    def _login(email, password="geheim123"):
        client.post("/auth/register", json={"email": email, "password": password})
        response = client.post("/auth/login", json={"email": email, "password": password})
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _login

@pytest.fixture
def admin_login(login):
    def _admin_login(email):
        headers = login(email)
        with TestSession() as db:
            user = db.scalar(select(User).where(User.email == email))
            role = db.scalar(select(Role).where(Role.role_name == "admin"))
            if role is None:
                role = Role(role_name="admin")
                db.add(role)
                db.flush()
            db.add(UserRole(user_id=user.user_id, role_id=role.role_id))
            db.commit()
        return headers

    return _admin_login


@pytest.fixture
def db(client):
    with TestSession() as session:
        yield session