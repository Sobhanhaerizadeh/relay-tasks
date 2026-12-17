def test_register_new_user(client):
    response = client.post("/auth/register", json={"email": "anna@relay.de", "password": "geheim123"})
    assert response.status_code == 200
    assert response.json()["email"] == "anna@relay.de"


def test_register_same_email_twice(client):
    credentials = {"email": "anna@relay.de", "password": "geheim123"}
    client.post("/auth/register", json=credentials)
    response = client.post("/auth/register", json=credentials)
    assert response.status_code == 400


def test_register_password_over_72_bytes(client):
    response = client.post("/auth/register", json={"email": "anna@relay.de", "password": "a" * 73})
    assert response.status_code == 400


def test_register_login_me(client, login):
    headers = login("anna@relay.de")
    response = client.get("/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["email"] == "anna@relay.de"