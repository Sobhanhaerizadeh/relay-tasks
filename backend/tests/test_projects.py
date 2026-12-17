from sqlalchemy import select

from models import ProjectAssignee, Task


def propose(client, headers, name="Relay Website"):
    response = client.post("/projects", json={"project_name": name}, headers=headers)
    assert response.status_code == 201
    return response.json()


def user_id(client, headers):
    return client.get("/me", headers=headers).json()["user_id"]


def test_user_proposes_pending(client, login, db):
    anna = login("anna@relay.de")
    project = propose(client, anna)

    assert project["status"] == "pending"
    assert project["owner_id"] == user_id(client, anna)

    member = db.scalar(select(ProjectAssignee).where(ProjectAssignee.project_id == project["project_id"]))
    assert member.user_id == project["owner_id"]
    assert member.role == "owner"


def test_admin_proposes_approved(client, admin_login):
    admin = admin_login("chef@relay.de")
    project = propose(client, admin)

    assert project["status"] == "approved"
    assert project["approved_by"] == user_id(client, admin)
    assert project["approved_at"] is not None


def test_list_and_get_one(client, login):
    anna = login("anna@relay.de")
    first = propose(client, anna, "Erstes")
    propose(client, anna, "Zweites")

    names = [p["project_name"] for p in client.get("/projects", headers=anna).json()]
    assert names == ["Zweites", "Erstes"]

    assert client.get(f"/projects/{first['project_id']}", headers=anna).status_code == 200
    assert client.get("/projects/999", headers=anna).status_code == 404


def test_empty_name(client, login):
    anna = login("anna@relay.de")
    assert client.post("/projects", json={"project_name": ""}, headers=anna).status_code == 422


def test_user_cannot_decide(client, login):
    anna = login("anna@relay.de")
    project_id = propose(client, anna)["project_id"]

    assert client.post(f"/projects/{project_id}/approve", headers=anna).status_code == 403
    assert client.post(f"/projects/{project_id}/reject", headers=anna).status_code == 403


def test_admin_approves(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]

    response = client.post(f"/projects/{project_id}/approve", headers=admin)
    assert response.status_code == 200
    assert response.json()["status"] == "approved"
    assert response.json()["approved_by"] == user_id(client, admin)

    assert client.post(f"/projects/{project_id}/approve", headers=admin).status_code == 409


def test_rejected_can_be_approved(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]

    assert client.post(f"/projects/{project_id}/reject", headers=admin).json()["status"] == "rejected"
    response = client.post(f"/projects/{project_id}/approve", headers=admin)
    assert response.json()["status"] == "approved"
    assert response.json()["approved_by"] == user_id(client, admin)

    assert client.post(f"/projects/{project_id}/reject", headers=admin).status_code == 409


def test_owner_edits_pending(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]

    response = client.patch(f"/projects/{project_id}", json={"description": "Neu"}, headers=anna)
    assert response.status_code == 200
    assert response.json()["description"] == "Neu"
    assert response.json()["project_name"] == "Relay Website"

    client.post(f"/projects/{project_id}/approve", headers=admin)
    assert client.patch(f"/projects/{project_id}", json={"description": "X"}, headers=anna).status_code == 409


def test_owner_cannot_edit_rejected(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]
    client.post(f"/projects/{project_id}/reject", headers=admin)

    assert client.patch(f"/projects/{project_id}", json={"description": "X"}, headers=anna).status_code == 409


def test_stranger_cannot_edit(client, login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    project_id = propose(client, anna)["project_id"]

    assert client.patch(f"/projects/{project_id}", json={"description": "X"}, headers=ben).status_code == 403


def test_admin_edits_approved_foreign_project(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]
    client.post(f"/projects/{project_id}/approve", headers=admin)

    response = client.patch(f"/projects/{project_id}", json={"project_name": "Neuer Name"}, headers=admin)
    assert response.status_code == 200
    assert response.json()["project_name"] == "Neuer Name"


def test_owner_deletes_pending_and_rejected(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    pending_id = propose(client, anna, "Wartet")["project_id"]
    rejected_id = propose(client, anna, "Abgelehnt")["project_id"]
    client.post(f"/projects/{rejected_id}/reject", headers=admin)

    assert client.delete(f"/projects/{pending_id}", headers=anna).status_code == 204
    assert client.delete(f"/projects/{rejected_id}", headers=anna).status_code == 204
    assert client.get("/projects", headers=anna).json() == []


def test_owner_cannot_delete_approved(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]
    client.post(f"/projects/{project_id}/approve", headers=admin)

    assert client.delete(f"/projects/{project_id}", headers=anna).status_code == 403


def test_stranger_cannot_delete(client, login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    project_id = propose(client, anna)["project_id"]

    assert client.delete(f"/projects/{project_id}", headers=ben).status_code == 403


def test_admin_deletes_approved(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]
    client.post(f"/projects/{project_id}/approve", headers=admin)

    assert client.delete(f"/projects/{project_id}", headers=admin).status_code == 204
    assert client.get(f"/projects/{project_id}", headers=admin).status_code == 404


def test_delete_keeps_tasks(client, login, db):
    anna = login("anna@relay.de")
    project_id = propose(client, anna)["project_id"]
    task_id = client.post("/tasks/", json={"title": "Bleibt"}, headers=anna).json()["task_id"]

    # No API for task.project_id until #40, so set it directly
    db.get(Task, task_id).project_id = project_id
    db.commit()

    assert client.delete(f"/projects/{project_id}", headers=anna).status_code == 204

    db.expire_all()
    assert db.get(Task, task_id).project_id is None
    assert db.scalars(select(ProjectAssignee).where(ProjectAssignee.project_id == project_id)).all() == []


def test_owner_deactivates_and_activates(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]
    approved = client.post(f"/projects/{project_id}/approve", headers=admin).json()

    deactivated = client.post(f"/projects/{project_id}/deactivate", headers=anna).json()
    assert deactivated["status"] == "inactive"
    assert deactivated["approved_by"] == approved["approved_by"]

    activated = client.post(f"/projects/{project_id}/activate", headers=anna).json()
    assert activated["status"] == "approved"


def test_deactivate_rules(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]

    assert client.post(f"/projects/{project_id}/deactivate", headers=anna).status_code == 409

    client.post(f"/projects/{project_id}/approve", headers=admin)
    assert client.post(f"/projects/{project_id}/deactivate", headers=ben).status_code == 403
    assert client.post(f"/projects/{project_id}/activate", headers=anna).status_code == 409


def test_admin_deactivates_foreign_project(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]
    client.post(f"/projects/{project_id}/approve", headers=admin)

    assert client.post(f"/projects/{project_id}/deactivate", headers=admin).json()["status"] == "inactive"
    assert client.post(f"/projects/{project_id}/activate", headers=admin).json()["status"] == "approved"


def test_owner_cannot_delete_inactive(client, login, admin_login):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = propose(client, anna)["project_id"]
    client.post(f"/projects/{project_id}/approve", headers=admin)
    client.post(f"/projects/{project_id}/deactivate", headers=anna)

    assert client.delete(f"/projects/{project_id}", headers=anna).status_code == 403


def test_others_see_only_approved_and_inactive(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")

    pending_id = propose(client, anna, "Wartet")["project_id"]
    rejected_id = propose(client, anna, "Abgelehnt")["project_id"]
    approved_id = propose(client, anna, "Aktiv")["project_id"]
    inactive_id = propose(client, anna, "Deaktiviert")["project_id"]
    client.post(f"/projects/{rejected_id}/reject", headers=admin)
    client.post(f"/projects/{approved_id}/approve", headers=admin)
    client.post(f"/projects/{inactive_id}/approve", headers=admin)
    client.post(f"/projects/{inactive_id}/deactivate", headers=admin)

    names = lambda headers: sorted(p["project_name"] for p in client.get("/projects", headers=headers).json())
    assert names(ben) == ["Aktiv", "Deaktiviert"]
    assert names(anna) == ["Abgelehnt", "Aktiv", "Deaktiviert", "Wartet"]
    assert names(admin) == ["Abgelehnt", "Aktiv", "Deaktiviert", "Wartet"]

    assert client.get(f"/projects/{pending_id}", headers=ben).status_code == 404
    assert client.get(f"/projects/{rejected_id}", headers=ben).status_code == 404
    assert client.get(f"/projects/{approved_id}", headers=ben).status_code == 200
    assert client.get(f"/projects/{pending_id}", headers=admin).status_code == 200