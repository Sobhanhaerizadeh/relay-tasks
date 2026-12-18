def create_task(client, headers, title="Original"):
    return client.post("/tasks/", json={"title": title}, headers=headers).json()["task_id"]


def test_without_token(client):
    assert client.patch("/tasks/1", json={"status": "done"}).status_code == 401
    assert client.delete("/tasks/1").status_code == 401


def test_normal_user_forbidden(client, login):
    anna = login("anna@relay.de")
    task_id = create_task(client, anna)

    assert client.patch(f"/tasks/{task_id}", json={"title": "Gehackt"}, headers=anna).status_code == 403
    assert client.delete(f"/tasks/{task_id}", headers=anna).status_code == 403

    titles = [t["title"] for t in client.get("/tasks/", headers=anna).json()]
    assert titles == ["Original"]


def test_normal_user_unknown_id(client, login):
    anna = login("anna@relay.de")

    assert client.patch("/tasks/999", json={"status": "done"}, headers=anna).status_code == 404

def test_admin_changes_only_status(client, admin_login):
    admin = admin_login("chef@relay.de")
    task_id = create_task(client, admin)

    response = client.patch(f"/tasks/{task_id}", json={"status": "done"}, headers=admin)
    assert response.status_code == 200
    assert response.json()["status"] == "done"
    assert response.json()["title"] == "Original"


def test_admin_deletes(client, admin_login):
    admin = admin_login("chef@relay.de")
    task_id = create_task(client, admin)

    assert client.delete(f"/tasks/{task_id}", headers=admin).status_code == 204
    assert client.get("/tasks/", headers=admin).json() == []


def test_admin_unknown_id(client, admin_login):
    admin = admin_login("chef@relay.de")
    assert client.patch("/tasks/999", json={"status": "done"}, headers=admin).status_code == 404
    assert client.delete("/tasks/999", headers=admin).status_code == 404


def test_invalid_values(client, admin_login):
    admin = admin_login("chef@relay.de")
    task_id = create_task(client, admin)

    assert client.patch(f"/tasks/{task_id}", json={"title": None}, headers=admin).status_code == 422
    assert client.patch(f"/tasks/{task_id}", json={"status": "fertig"}, headers=admin).status_code == 422