import pytest

from tests.test_assignments import add_member, approved_project, create_task, user_id


@pytest.fixture
def relay(client, login, admin_login):
    """Relay task: ben analyses, anna implements and reviews, clara approves."""
    people = {"anna": login("anna@relay.de"), "ben": login("ben@relay.de"), "clara": login("clara@relay.de"),
              "admin": admin_login("chef@relay.de")}
    ids = {name: user_id(client, headers) for name, headers in people.items()}
    project_id = approved_project(client, people["anna"], people["admin"])
    add_member(client, people["anna"], project_id, ids["ben"])
    add_member(client, people["anna"], project_id, ids["clara"])
    stage_owners = {"analysis": ids["ben"], "implementation": ids["anna"], "review": ids["anna"], "approval": ids["clara"]}
    task = create_task(client, people["anna"], project_id=project_id, stage_owners=stage_owners).json()
    return {**people, "ids": ids, "project_id": project_id, "task_id": task["task_id"], "stage_owners": stage_owners}


def handoff(client, relay, who, from_stage, **fields):
    return client.post(f"/tasks/{relay['task_id']}/handoff", json={"from_stage": from_stage, **fields}, headers=relay[who])


def give_back(client, relay, who, from_stage, note="Bitte Tests ergänzen"):
    return client.post(f"/tasks/{relay['task_id']}/return", json={"from_stage": from_stage, "note": note}, headers=relay[who])


def history(client, relay):
    return client.get(f"/tasks/{relay['task_id']}/history", headers=relay["ben"]).json()


def state(response):
    assert response.status_code == 200, response.text
    task = response.json()
    return task["stage"], task["status"], [a["email"].split("@")[0] for a in task["assignees"]]


# ---------- Happy path ----------

def test_task_runs_through_all_stages(client, relay):
    assert state(handoff(client, relay, "ben", "analysis", note="  Anforderungen stehen im Ticket ")) == ("implementation", "in_progress", ["anna"])
    assert state(handoff(client, relay, "anna", "implementation", note="   ")) == ("review", "in_progress", ["anna"])
    assert state(handoff(client, relay, "anna", "review")) == ("approval", "in_progress", ["clara"])
    assert state(handoff(client, relay, "clara", "approval")) == ("approval", "done", ["clara"])

    events = history(client, relay)
    assert [(e["kind"], e["from_stage"], e["to_stage"]) for e in events] == [
        ("start", None, "analysis"),
        ("handoff", "analysis", "implementation"),
        ("handoff", "implementation", "review"),
        ("handoff", "review", "approval"),
        ("done", "approval", None),
    ]
    ids = relay["ids"]
    assert [e["actor"]["user_id"] for e in events] == [ids["anna"], ids["ben"], ids["anna"], ids["anna"], ids["clara"]]
    assert [e["to_user"] and e["to_user"]["user_id"] for e in events] == [ids["ben"], ids["anna"], ids["anna"], ids["clara"], None]
    assert [e["note"] for e in events] == [None, "Anforderungen stehen im Ticket", None, None, None]
    assert "hashed_password" not in str(events)


def test_review_returns_with_reason(client, relay):
    handoff(client, relay, "ben", "analysis")
    handoff(client, relay, "anna", "implementation")

    assert state(give_back(client, relay, "anna", "review")) == ("implementation", "in_progress", ["anna"])
    event = history(client, relay)[-1]
    assert (event["kind"], event["from_stage"], event["to_stage"], event["note"]) == ("return", "review", "implementation", "Bitte Tests ergänzen")


def test_approval_returns_to_review(client, relay):
    for who, stage in (("ben", "analysis"), ("anna", "implementation"), ("anna", "review")):
        handoff(client, relay, who, stage)

    assert state(give_back(client, relay, "clara", "approval")) == ("review", "in_progress", ["anna"])


def test_admin_may_move_any_task(client, relay):
    assert state(handoff(client, relay, "admin", "analysis")) == ("implementation", "in_progress", ["anna"])
    assert history(client, relay)[-1]["actor"]["user_id"] == relay["ids"]["admin"]


# ---------- Rules ----------

def test_double_click_moves_only_one_stage(client, relay):
    handoff(client, relay, "ben", "analysis")

    # Anna owns the next two stages, so only from_stage protects her from skipping one
    assert state(handoff(client, relay, "anna", "implementation")) == ("review", "in_progress", ["anna"])
    assert handoff(client, relay, "anna", "implementation").status_code == 409
    assert len(history(client, relay)) == 3


def test_only_current_person(client, relay):
    assert handoff(client, relay, "anna", "analysis").status_code == 403
    assert handoff(client, relay, "clara", "analysis").status_code == 403
    assert len(history(client, relay)) == 1

    handoff(client, relay, "ben", "analysis")
    handoff(client, relay, "anna", "implementation")
    assert give_back(client, relay, "ben", "review").status_code == 403


def test_return_rules(client, relay):
    assert give_back(client, relay, "ben", "analysis").status_code == 409
    handoff(client, relay, "ben", "analysis")
    assert give_back(client, relay, "anna", "implementation").status_code == 409
    handoff(client, relay, "anna", "implementation")

    assert give_back(client, relay, "anna", "review", note="   ").status_code == 422
    url = f"/tasks/{relay['task_id']}/return"
    assert client.post(url, json={"from_stage": "review"}, headers=relay["anna"]).status_code == 422
    assert len(history(client, relay)) == 3


def test_simple_and_unknown_tasks(client, relay):
    anna = relay["anna"]
    simple = create_task(client, anna).json()["task_id"]
    body = {"from_stage": "analysis", "note": "Text"}

    for action in ("handoff", "return"):
        assert client.post(f"/tasks/{simple}/{action}", json=body, headers=anna).status_code == 409
        assert client.post(f"/tasks/999/{action}", json=body, headers=anna).status_code == 404
        assert client.post(f"/tasks/{relay['task_id']}/{action}", json=body).status_code == 401
    assert client.get(f"/tasks/{simple}/history", headers=anna).json() == []
    assert client.get("/tasks/999/history", headers=anna).status_code == 404
    assert client.get(f"/tasks/{relay['task_id']}/history").status_code == 401


def test_done_task_cannot_move(client, relay):
    for who, stage in (("ben", "analysis"), ("anna", "implementation"), ("anna", "review"), ("clara", "approval")):
        handoff(client, relay, who, stage)

    assert handoff(client, relay, "clara", "approval").status_code == 409
    assert give_back(client, relay, "clara", "approval").status_code == 409
    assert len(history(client, relay)) == 5


def test_inactive_project(client, relay):
    project_url = f"/projects/{relay['project_id']}"
    client.post(f"{project_url}/deactivate", headers=relay["admin"])
    assert handoff(client, relay, "ben", "analysis").status_code == 409

    client.post(f"{project_url}/activate", headers=relay["admin"])
    assert handoff(client, relay, "ben", "analysis").status_code == 200


def test_next_stage_without_person(client, relay):
    for who, stage in (("ben", "analysis"), ("anna", "implementation")):
        handoff(client, relay, who, stage)
    client.delete(f"/projects/{relay['project_id']}/members/{relay['ids']['clara']}", headers=relay["anna"])

    response = handoff(client, relay, "anna", "review")
    assert response.status_code == 422
    assert "Freigabe" in response.json()["detail"]
    assert len(history(client, relay)) == 3

    stage_owners = {**relay["stage_owners"], "approval": relay["ids"]["ben"]}
    client.patch(f"/tasks/{relay['task_id']}", json={"stage_owners": stage_owners}, headers=relay["admin"])
    assert state(handoff(client, relay, "anna", "review")) == ("approval", "in_progress", ["ben"])
