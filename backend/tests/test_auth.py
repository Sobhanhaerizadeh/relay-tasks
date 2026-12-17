from datetime import datetime, timedelta, timezone

from jose import jwt

from core.config import ALGORITHM, SECRET_KEY


def test_login_wrong_password(client):
    client.post("/auth/register", json={"email": "anna@relay.de", "password": "richtig123"})
    response = client.post("/auth/login", json={"email": "anna@relay.de", "password": "falsch"})
    assert response.status_code == 401
    assert response.json()["detail"] == "E-Mail oder Passwort falsch"


def test_me_without_token(client):
    assert client.get("/me").status_code == 401


def test_me_with_broken_token(client):
    response = client.get("/me", headers={"Authorization": "Bearer kaputt"})
    assert response.status_code == 401


def test_expired_token(client):

    client.post("/auth/register", json={"email": "anna@relay.de", "password": "richtig123"})
    payload = {"email": "anna@relay.de", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)}
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    response = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


def test_tasks_without_token(client):
    assert client.get("/tasks/").status_code == 401


def test_sixth_login_is_rate_limited(client):
    credentials = {"email": "anna@relay.de", "password": "falsch"}
    for _ in range(5):
        assert client.post("/auth/login", json=credentials).status_code == 401
    assert client.post("/auth/login", json=credentials).status_code == 429