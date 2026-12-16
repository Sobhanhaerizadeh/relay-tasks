def aufgabe_anlegen(client, headers, titel="Original"):
    return client.post("/tasks/", json={"title": titel}, headers=headers).json()["task_id"]


def test_ohne_token(client):
    assert client.patch("/tasks/1", json={"status": "done"}).status_code == 401
    assert client.delete("/tasks/1").status_code == 401


def test_normaler_user_darf_nicht(client, login):
    anna = login("anna@relay.de")
    task_id = aufgabe_anlegen(client, anna)

    assert client.patch(f"/tasks/{task_id}", json={"title": "Gehackt"}, headers=anna).status_code == 403
    assert client.delete(f"/tasks/{task_id}", headers=anna).status_code == 403

    titel = [t["title"] for t in client.get("/tasks/", headers=anna).json()]
    assert titel == ["Original"]


def test_normaler_user_unbekannte_id(client, login):
    anna = login("anna@relay.de")

    assert client.patch("/tasks/999", json={"status": "done"}, headers=anna).status_code == 403

def test_admin_aendert_nur_status(client, admin_login):
    admin = admin_login("chef@relay.de")
    task_id = aufgabe_anlegen(client, admin)

    response = client.patch(f"/tasks/{task_id}", json={"status": "done"}, headers=admin)
    assert response.status_code == 200
    assert response.json()["status"] == "done"
    assert response.json()["title"] == "Original"


def test_admin_loescht(client, admin_login):
    admin = admin_login("chef@relay.de")
    task_id = aufgabe_anlegen(client, admin)

    assert client.delete(f"/tasks/{task_id}", headers=admin).status_code == 204
    assert client.get("/tasks/", headers=admin).json() == []


def test_admin_unbekannte_id(client, admin_login):
    admin = admin_login("chef@relay.de")
    assert client.patch("/tasks/999", json={"status": "done"}, headers=admin).status_code == 404
    assert client.delete("/tasks/999", headers=admin).status_code == 404


def test_falsche_werte(client, admin_login):
    admin = admin_login("chef@relay.de")
    task_id = aufgabe_anlegen(client, admin)

    assert client.patch(f"/tasks/{task_id}", json={"title": None}, headers=admin).status_code == 422
    assert client.patch(f"/tasks/{task_id}", json={"status": "fertig"}, headers=admin).status_code == 422