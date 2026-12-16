def test_aufgabe_anlegen_und_lesen(client, login):
    headers = login("anna@relay.de")
    response = client.post("/tasks/", json={"title": "Tests schreiben"}, headers=headers)
    assert response.status_code == 200
    task = response.json()
    assert task["title"] == "Tests schreiben"

    titel = [t["title"] for t in client.get("/tasks/", headers=headers).json()]
    assert "Tests schreiben" in titel


def test_owner_id_kommt_vom_token(client, login):
    headers = login("anna@relay.de")
    eigene_id = client.post("/tasks/", json={"title": "Erste"}, headers=headers).json()["owner_id"]


    response = client.post("/tasks/", json={"title": "Zweite", "owner_id": 999}, headers=headers)
    assert response.json()["owner_id"] == eigene_id
    assert eigene_id != 999


def test_neueste_zuerst(client, login):
    headers = login("anna@relay.de")
    client.post("/tasks/", json={"title": "Alt"}, headers=headers)
    client.post("/tasks/", json={"title": "Neu"}, headers=headers)
    titel = [t["title"] for t in client.get("/tasks/", headers=headers).json()]
    assert titel == ["Neu", "Alt"]


def test_team_sieht_alles(client, login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    client.post("/tasks/", json={"title": "Von Anna"}, headers=anna)
    titel = [t["title"] for t in client.get("/tasks/", headers=ben).json()]
    assert "Von Anna" in titel