from datetime import datetime, timedelta, timezone

from jose import jwt

from core.config import ALGORITHM, SECRET_KEY


def test_falsches_passwort(client):
    client.post("/auth/register", json={"email": "anna@relay.de", "password": "richtig123"})
    response = client.post("/auth/login", json={"email": "anna@relay.de", "password": "falsch"})
    assert response.status_code == 401
    assert response.json()["detail"] == "E-Mail oder Passwort falsch"


def test_me_ohne_token(client):
    assert client.get("/me").status_code == 401


def test_me_mit_kaputtem_token(client):
    response = client.get("/me", headers={"Authorization": "Bearer kaputt"})
    assert response.status_code == 401


def test_abgelaufenes_token(client):

    client.post("/auth/register", json={"email": "anna@relay.de", "password": "richtig123"})
    payload = {"email": "anna@relay.de", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)}
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    response = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


def test_tasks_ohne_token(client):
    assert client.get("/tasks/").status_code == 401


def test_sechster_login_wird_gebremst(client):
    daten = {"email": "anna@relay.de", "password": "falsch"}
    for _ in range(5):
        assert client.post("/auth/login", json=daten).status_code == 401
    assert client.post("/auth/login", json=daten).status_code == 429