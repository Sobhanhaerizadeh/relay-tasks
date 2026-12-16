def test_neuer_user(client):
    response = client.post("/auth/register", json={"email": "anna@relay.de", "password": "geheim123"})
    assert response.status_code == 200
    assert response.json()["email"] == "anna@relay.de"


def test_gleiche_email_nochmal(client):
    daten = {"email": "anna@relay.de", "password": "geheim123"}
    client.post("/auth/register", json=daten)
    response = client.post("/auth/register", json=daten)
    assert response.status_code == 400


def test_passwort_ueber_72_bytes(client):
    response = client.post("/auth/register", json={"email": "anna@relay.de", "password": "a" * 73})
    assert response.status_code == 400


def test_registrieren_einloggen_me(client, login):
    headers = login("anna@relay.de")
    response = client.get("/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["email"] == "anna@relay.de"