def test_create_and_read_task(client, login):
    headers = login("anna@relay.de")
    response = client.post("/tasks/", json={"title": "Tests schreiben"}, headers=headers)
    assert response.status_code == 200
    task = response.json()
    assert task["title"] == "Tests schreiben"

    titles = [t["title"] for t in client.get("/tasks/", headers=headers).json()]
    assert "Tests schreiben" in titles


def test_owner_id_comes_from_token(client, login):
    headers = login("anna@relay.de")
    own_id = client.post("/tasks/", json={"title": "Erste"}, headers=headers).json()["owner_id"]


    response = client.post("/tasks/", json={"title": "Zweite", "owner_id": 999}, headers=headers)
    assert response.json()["owner_id"] == own_id
    assert own_id != 999


def test_newest_first(client, login):
    headers = login("anna@relay.de")
    client.post("/tasks/", json={"title": "Alt"}, headers=headers)
    client.post("/tasks/", json={"title": "Neu"}, headers=headers)
    titles = [t["title"] for t in client.get("/tasks/", headers=headers).json()]
    assert titles == ["Neu", "Alt"]


def test_team_sees_everything(client, login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    client.post("/tasks/", json={"title": "Von Anna"}, headers=anna)
    titles = [t["title"] for t in client.get("/tasks/", headers=ben).json()]
    assert "Von Anna" in titles