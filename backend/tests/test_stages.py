import pytest
from sqlalchemy import select

from models import TaskEvent, TaskStage
from tests.test_assignments import add_member, approved_project, create_task, user_id


@pytest.fixture
def relay(client, login, admin_login):
    """Project with anna (owner) and ben, plus one relay task: ben analyses, anna does the rest."""
    anna, ben, admin = login("anna@relay.de"), login("ben@relay.de"), admin_login("chef@relay.de")
    project_id = approved_project(client, anna, admin)
    ids = {"anna": user_id(client, anna), "ben": user_id(client, ben), "chef": user_id(client, admin)}
    add_member(client, anna, project_id, ids["ben"])
    response = create_task(client, anna, project_id=project_id, stage_owners=owners(ids["ben"], ids["anna"]))
    assert response.status_code == 200
    return {"anna": anna, "ben": ben, "admin": admin, "ids": ids, "project_id": project_id, "task": response.json()}


def owners(analysis, rest):
    return {"analysis": analysis, "implementation": rest, "review": rest, "approval": rest}


def patch_task(client, relay, headers, **fields):
    return client.patch(f"/tasks/{relay['task']['task_id']}", json=fields, headers=headers)


def load_task(client, relay):
    tasks = client.get("/tasks/", headers=relay["anna"]).json()
    return next(t for t in tasks if t["task_id"] == relay["task"]["task_id"])


def assignee_ids(task):
    return [a["user_id"] for a in task["assignees"]]


# ---------- Create ----------

def test_create_relay_task(client, relay, db):
    task, ids = relay["task"], relay["ids"]

    assert task["stage"] == "analysis"
    assert task["stage_since"] is not None
    assert task["status"] == "open"
    assert assignee_ids(task) == [ids["ben"]]
    assert [(s["stage"], s["user"]["user_id"]) for s in task["stage_owners"]] == [
        ("analysis", ids["ben"]), ("implementation", ids["anna"]), ("review", ids["anna"]), ("approval", ids["anna"]),
    ]
    assert "hashed_password" not in str(task)

    event = db.scalars(select(TaskEvent)).one()
    assert (event.task_id, event.kind, event.actor_id) == (task["task_id"], "start", ids["anna"])
    assert (event.from_stage, event.to_stage, event.to_user_id) == (None, "analysis", ids["ben"])


def test_simple_task_has_no_stages(client, login, db):
    anna = login("anna@relay.de")

    task = create_task(client, anna).json()
    assert (task["stage"], task["stage_since"], task["stage_owners"]) == (None, None, [])
    assert db.scalars(select(TaskEvent)).all() == []


def test_create_rules(client, relay, db):
    anna, ids, project_id = relay["anna"], relay["ids"], relay["project_id"]
    valid = owners(ids["ben"], ids["anna"])
    missing = {k: v for k, v in valid.items() if k != "review"}

    assert create_task(client, anna, stage_owners=valid).status_code == 422
    assert create_task(client, anna, project_id=999, stage_owners=valid).status_code == 404
    assert create_task(client, anna, project_id=project_id, stage_owners=missing).status_code == 422
    assert create_task(client, anna, project_id=project_id, stage_owners={**valid, "deploy": ids["ben"]}).status_code == 422
    assert create_task(client, anna, project_id=project_id, stage_owners=owners(ids["ben"], ids["chef"])).status_code == 422
    assert create_task(client, anna, project_id=project_id, stage_owners=valid, assignee_ids=[ids["ben"]]).status_code == 422

    assert len(client.get("/tasks/", headers=anna).json()) == 1
    assert len(db.scalars(select(TaskEvent)).all()) == 1


def test_only_mine_shows_whose_turn_it_is(client, relay):
    assert len(client.get("/tasks/?assigned_to=me", headers=relay["ben"]).json()) == 1
    assert client.get("/tasks/?assigned_to=me", headers=relay["anna"]).json() == []


# ---------- Update ----------

def test_admin_changes_current_stage(client, relay):
    ids = relay["ids"]

    response = patch_task(client, relay, relay["admin"], stage_owners=owners(ids["anna"], ids["ben"]))
    assert response.status_code == 200
    task = response.json()
    assert assignee_ids(task) == [ids["anna"]]
    assert [s["user"]["user_id"] for s in task["stage_owners"]] == [ids["anna"], ids["ben"], ids["ben"], ids["ben"]]
    assert (task["stage"], task["stage_since"]) == ("analysis", relay["task"]["stage_since"])


def test_admin_changes_later_stage(client, relay):
    ids = relay["ids"]

    task = patch_task(client, relay, relay["admin"], stage_owners=owners(ids["ben"], ids["ben"])).json()
    assert assignee_ids(task) == [ids["ben"]]
    assert [s["user"]["user_id"] for s in task["stage_owners"]] == [ids["ben"]] * 4


def test_update_rules(client, relay):
    admin, ids = relay["admin"], relay["ids"]

    assert patch_task(client, relay, admin, assignee_ids=[ids["anna"]]).status_code == 422
    assert patch_task(client, relay, admin, stage_owners=None).status_code == 422
    assert patch_task(client, relay, admin, stage_owners=owners(ids["ben"], ids["chef"])).status_code == 422
    assert patch_task(client, relay, admin, title="Neu", status="done").status_code == 422
    assert patch_task(client, relay, relay["ben"], status="done").status_code == 422
    assert patch_task(client, relay, relay["ben"], stage_owners=owners(ids["anna"], ids["anna"])).status_code == 403
    assert load_task(client, relay) == relay["task"]

    assert patch_task(client, relay, relay["ben"], status="in_progress").status_code == 200
    assert patch_task(client, relay, admin, title="Neu", project_id=relay["project_id"]).json()["title"] == "Neu"


def test_simple_task_cannot_get_stages(client, relay):
    ids = relay["ids"]
    task_id = create_task(client, relay["anna"], project_id=relay["project_id"]).json()["task_id"]

    response = client.patch(f"/tasks/{task_id}", json={"stage_owners": owners(ids["ben"], ids["anna"])}, headers=relay["admin"])
    assert response.status_code == 422


def test_project_change_needs_new_owners(client, relay):
    anna, admin, ids = relay["anna"], relay["admin"], relay["ids"]
    second = approved_project(client, anna, admin, "Zweites")

    assert patch_task(client, relay, admin, project_id=second).status_code == 422
    assert patch_task(client, relay, admin, project_id=None).status_code == 422
    assert patch_task(client, relay, admin, project_id=None, stage_owners=owners(ids["anna"], ids["anna"])).status_code == 422
    # Ben is not a member of the second project
    assert patch_task(client, relay, admin, project_id=second, stage_owners=owners(ids["ben"], ids["anna"])).status_code == 422
    assert load_task(client, relay) == relay["task"]

    response = patch_task(client, relay, admin, project_id=second, stage_owners=owners(ids["anna"], ids["anna"]))
    assert response.status_code == 200
    assert response.json()["project_id"] == second
    assert assignee_ids(response.json()) == [ids["anna"]]


# ---------- Cleanup ----------

def test_deleting_task_removes_stages_and_events(client, relay, db):
    ids = relay["ids"]
    other = create_task(client, relay["anna"], project_id=relay["project_id"], stage_owners=owners(ids["ben"], ids["anna"])).json()["task_id"]

    assert client.delete(f"/tasks/{relay['task']['task_id']}", headers=relay["admin"]).status_code == 204
    assert {s.task_id for s in db.scalars(select(TaskStage))} == {other}
    assert {e.task_id for e in db.scalars(select(TaskEvent))} == {other}


def test_deleting_project_makes_task_simple(client, relay, db):
    assert client.delete(f"/projects/{relay['project_id']}", headers=relay["admin"]).status_code == 204

    task = load_task(client, relay)
    assert (task["project_id"], task["stage"], task["stage_since"]) == (None, None, None)
    assert (task["assignees"], task["stage_owners"]) == ([], [])
    assert db.scalars(select(TaskStage)).all() == []


def test_leaving_member_leaves_stage_empty(client, relay):
    anna, admin, ids = relay["anna"], relay["admin"], relay["ids"]
    assert client.delete(f"/projects/{relay['project_id']}/members/{ids['ben']}", headers=anna).status_code == 204

    task = load_task(client, relay)
    assert task["stage"] == "analysis"
    assert task["assignees"] == []
    assert [s["stage"] for s in task["stage_owners"]] == ["implementation", "review", "approval"]

    response = patch_task(client, relay, admin, stage_owners=owners(ids["anna"], ids["anna"]))
    assert response.status_code == 200
    assert assignee_ids(response.json()) == [ids["anna"]]
    assert len(response.json()["stage_owners"]) == 4
