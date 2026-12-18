from sqlalchemy import select

from models import ProjectAssignee, TaskAssignee


def user_id(client, headers):
    return client.get("/me", headers=headers).json()["user_id"]


def approved_project(client, owner, admin, name="Relay Website"):
    project_id = client.post("/projects", json={"project_name": name}, headers=owner).json()["project_id"]
    client.post(f"/projects/{project_id}/approve", headers=admin)
    return project_id


def add_member(client, headers, project_id, member_id):
    return client.post(f"/projects/{project_id}/members", json={"user_id": member_id}, headers=headers)


def create_task(client, headers, **fields):
    return client.post("/tasks/", json={"title": "Aufgabe", **fields}, headers=headers)


# ---------- Members ----------

def test_owner_adds_and_lists_members(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)

    response = add_member(client, anna, project_id, user_id(client, ben))
    assert response.status_code == 201
    assert response.json()["role"] == "member"

    members = client.get(f"/projects/{project_id}/members", headers=ben).json()
    assert [(m["email"], m["role"]) for m in members] == [("anna@relay.de", "owner"), ("ben@relay.de", "member")]
    assert "hashed_password" not in str(members)


def test_member_rules(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)
    ben_id = user_id(client, ben)

    assert add_member(client, ben, project_id, ben_id).status_code == 403
    assert add_member(client, anna, project_id, 999).status_code == 404
    assert add_member(client, anna, project_id, ben_id).status_code == 201
    assert add_member(client, anna, project_id, ben_id).status_code == 409
    assert client.delete(f"/projects/{project_id}/members/{user_id(client, anna)}", headers=admin).status_code == 409


def test_members_only_in_approved_projects(client, login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    project_id = client.post("/projects", json={"project_name": "Wartet"}, headers=anna).json()["project_id"]

    assert add_member(client, anna, project_id, user_id(client, ben)).status_code == 422


def test_admin_adds_member_to_foreign_project(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)

    assert add_member(client, admin, project_id, user_id(client, ben)).status_code == 201


# ---------- Assignments ----------

def test_task_with_project_and_member(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)
    ben_id = user_id(client, ben)
    add_member(client, anna, project_id, ben_id)

    response = create_task(client, anna, project_id=project_id, assignee_ids=[ben_id, user_id(client, anna)])
    assert response.status_code == 200
    task = response.json()
    assert task["project_id"] == project_id
    assert sorted(a["email"] for a in task["assignees"]) == ["anna@relay.de", "ben@relay.de"]
    assert "hashed_password" not in str(task)


def test_assignment_rules(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)
    pending_id = client.post("/projects", json={"project_name": "Wartet"}, headers=anna).json()["project_id"]
    ben_id = user_id(client, ben)

    assert create_task(client, anna, project_id=project_id, assignee_ids=[ben_id]).status_code == 422
    assert create_task(client, anna, project_id=pending_id).status_code == 422
    assert create_task(client, anna, project_id=999).status_code == 404
    assert create_task(client, anna, assignee_ids=[ben_id]).status_code == 422


def test_remove_member_drops_assignments(client, login, admin_login, db):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)
    ben_id = user_id(client, ben)
    add_member(client, anna, project_id, ben_id)
    task_id = create_task(client, anna, project_id=project_id, assignee_ids=[ben_id]).json()["task_id"]

    assert client.delete(f"/projects/{project_id}/members/{ben_id}", headers=anna).status_code == 204

    member = db.scalar(select(ProjectAssignee).where(ProjectAssignee.project_id == project_id, ProjectAssignee.user_id == ben_id))
    assert member.left_at is not None
    tasks = client.get("/tasks/", headers=anna).json()
    assert next(t for t in tasks if t["task_id"] == task_id)["assignees"] == []

    assert add_member(client, anna, project_id, ben_id).status_code == 201


def test_filters(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    first = approved_project(client, anna, admin, "Erstes")
    second = approved_project(client, anna, admin, "Zweites")
    ben_id = user_id(client, ben)
    add_member(client, anna, first, ben_id)

    create_task(client, anna, title="Für Ben", project_id=first, assignee_ids=[ben_id])
    create_task(client, anna, title="Ohne Zuständige", project_id=first)
    create_task(client, anna, title="Im zweiten", project_id=second)
    create_task(client, anna, title="Ohne Projekt")

    titles = lambda url: sorted(t["title"] for t in client.get(url, headers=ben).json())
    assert titles("/tasks/?assigned_to=me") == ["Für Ben"]
    assert titles(f"/tasks/?project_id={first}") == ["Für Ben", "Ohne Zuständige"]
    assert titles(f"/tasks/?project_id={second}&assigned_to=me") == []


def test_tasks_without_project_still_work(client, login):
    anna = login("anna@relay.de")
    create_task(client, anna, title="Alt")

    tasks = client.get("/tasks/", headers=anna).json()
    assert tasks[0]["project_id"] is None
    assert tasks[0]["assignees"] == []


def test_admin_moves_task_to_other_project(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    first = approved_project(client, anna, admin, "Erstes")
    second = approved_project(client, anna, admin, "Zweites")
    ben_id = user_id(client, ben)
    add_member(client, anna, first, ben_id)
    task_id = create_task(client, anna, project_id=first, assignee_ids=[ben_id]).json()["task_id"]

    # Ben is not a member of the second project
    assert client.patch(f"/tasks/{task_id}", json={"project_id": second}, headers=admin).status_code == 422

    response = client.patch(f"/tasks/{task_id}", json={"project_id": second, "assignee_ids": []}, headers=admin)
    assert response.status_code == 200
    assert response.json()["project_id"] == second
    assert response.json()["assignees"] == []


def test_deleting_task_or_project_cleans_up(client, login, admin_login, db):
    anna = login("anna@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)
    anna_id = user_id(client, anna)
    first = create_task(client, anna, project_id=project_id, assignee_ids=[anna_id]).json()["task_id"]
    second = create_task(client, anna, project_id=project_id, assignee_ids=[anna_id]).json()["task_id"]

    assert client.delete(f"/tasks/{first}", headers=admin).status_code == 204
    assert db.scalars(select(TaskAssignee).where(TaskAssignee.task_id == first)).all() == []

    assert client.delete(f"/projects/{project_id}", headers=admin).status_code == 204
    db.expire_all()
    assert db.scalars(select(TaskAssignee).where(TaskAssignee.task_id == second)).all() == []


# ---------- Status ----------

def status_setup(client, login, admin_login):
    anna = login("anna@relay.de")
    ben = login("ben@relay.de")
    admin = admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)
    add_member(client, anna, project_id, user_id(client, ben))
    task = create_task(client, anna, project_id=project_id, assignee_ids=[user_id(client, ben)]).json()
    return anna, ben, f"/tasks/{task['task_id']}"


def test_assignee_and_owner_change_status(client, login, admin_login):
    anna, ben, url = status_setup(client, login, admin_login)

    response = client.patch(url, json={"status": "in_progress"}, headers=ben)
    assert response.status_code == 200
    assert response.json()["status"] == "in_progress"

    assert client.patch(url, json={"status": "done"}, headers=anna).status_code == 200
    assert client.get("/tasks/", headers=ben).json()[0]["status"] == "done"


def test_assignee_changes_only_status(client, login, admin_login):
    anna, ben, url = status_setup(client, login, admin_login)

    assert client.patch(url, json={"title": "Neu"}, headers=ben).status_code == 403
    assert client.patch(url, json={"status": "done", "title": "Neu"}, headers=ben).status_code == 403
    assert client.patch(url, json={"assignee_ids": []}, headers=ben).status_code == 403

    task = client.get("/tasks/", headers=ben).json()[0]
    assert (task["title"], task["status"], len(task["assignees"])) == ("Aufgabe", "open", 1)


def test_stranger_cannot_change_status(client, login, admin_login):
    anna, ben, url = status_setup(client, login, admin_login)
    clara = login("clara@relay.de")

    assert client.patch(url, json={"status": "done"}, headers=clara).status_code == 403
    assert client.get("/tasks/", headers=clara).json()[0]["status"] == "open"