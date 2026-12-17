def test_me_contains_user_id(client, login):
    headers = login("anna@relay.de")
    me = client.get("/me", headers=headers).json()
    assert isinstance(me["user_id"], int)


def test_users_without_password(client, login):
    headers = login("anna@relay.de")
    login("ben@relay.de")

    response = client.get("/users", headers=headers)
    assert response.status_code == 200
    users = response.json()
    assert [u["email"] for u in users] == ["anna@relay.de", "ben@relay.de"]
    assert "hashed_password" not in response.text


def test_users_without_token(client):
    assert client.get("/users").status_code == 401