from datetime import datetime, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session
from core.dependencies import get_current_user, require_admin
from core.roles import is_admin
from database import get_db
from models import STAGES, Project, ProjectAssignee, Task, TaskEvent, TaskStage, User
from schemas.task import TaskCreate, TaskUpdate, TaskOut


router = APIRouter(
    prefix="/tasks",
    tags=["Tasks"]
)

def check_assignment(project_id: int | None, assignee_ids: list[int], db: Session) -> list[User]:
    if project_id is None:
        if assignee_ids:
            raise HTTPException(status_code=422, detail="Zuständige gibt es nur in Projekten")
        return []

    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Projekt nicht gefunden")
    if project.status != "approved":
        raise HTTPException(status_code=422, detail="Aufgaben gibt es nur in aktiven Projekten")

    members = set(db.scalars(select(ProjectAssignee.user_id).where(
        ProjectAssignee.project_id == project_id,
        ProjectAssignee.left_at.is_(None),
    )))
    if not set(assignee_ids) <= members:
        raise HTTPException(status_code=422, detail="Zuständige müssen aktive Mitglieder des Projekts sein")

    return list(db.scalars(select(User).where(User.user_id.in_(assignee_ids))))

def set_stage_owners(task: Task, project_id: int | None, stage_owners: dict[str, int], db: Session):
    if project_id is None:
        raise HTTPException(status_code=422, detail="Staffel-Aufgaben brauchen ein Projekt")

    users = {u.user_id: u for u in check_assignment(project_id, list(stage_owners.values()), db)}
    task.stage_owners = [TaskStage(stage=stage, user_id=user_id) for stage, user_id in stage_owners.items()]
    # In a relay task, assignees is always exactly the person whose turn it is
    task.assignees = [users[stage_owners[task.stage]]]

def update_relay_task(task: Task, values: dict, stage_owners: dict[str, int] | None, db: Session):
    if "assignee_ids" in values:
        raise HTTPException(status_code=422, detail="Bei Staffel-Aufgaben bestimmen die Etappen, wer zuständig ist")
    if values.get("status") == "done" and task.status != "done":
        raise HTTPException(status_code=422, detail="Staffel-Aufgaben werden erst mit der letzten Übergabe erledigt")

    project_id = values.get("project_id", task.project_id)
    if project_id != task.project_id and stage_owners is None:
        raise HTTPException(status_code=422, detail="Beim Projektwechsel müssen alle Etappen neu besetzt werden")
    if stage_owners is not None:
        set_stage_owners(task, project_id, stage_owners, db)

def check_edit_rights(task: Task, values: dict, user: User, db: Session):
    if is_admin(user, db):
        return

    involved = {task.owner_id} | {u.user_id for u in task.assignees}
    if user.user_id not in involved:
        raise HTTPException(status_code=403, detail="Du darfst nur deine eigenen Aufgaben ändern")
    if set(values) - {"status"}:
        raise HTTPException(status_code=403, detail="Du darfst nur den Status ändern")

@router.get(
    "/",
    response_model=list[TaskOut],
    summary="Alle Tasks abrufen"
)

def get_tasks(
    project_id: int | None = None,
    assigned_to: Literal["me"] | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(Task).order_by(Task.task_id.desc())
    if project_id is not None:
        query = query.where(Task.project_id == project_id)
    if assigned_to == "me":
        query = query.where(Task.assignees.any(User.user_id == current_user.user_id))
    return db.scalars(query).all()


@router.post(
    "/",
    response_model=TaskOut,
    summary="Neue Task erstellen"
)
def create_task(
    task: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # owner_id kommt immer vom eingeloggten User, nie vom Frontend
    new_task = Task(**task.model_dump(exclude={"assignee_ids", "stage_owners"}), owner_id=current_user.user_id)

    if task.stage_owners is None:
        new_task.assignees = check_assignment(task.project_id, task.assignee_ids, db)
        db.add(new_task)
    else:
        if task.assignee_ids:
            raise HTTPException(status_code=422, detail="Bei Staffel-Aufgaben bestimmen die Etappen, wer zuständig ist")
        new_task.stage = STAGES[0]
        new_task.stage_since = datetime.now(timezone.utc)
        set_stage_owners(new_task, task.project_id, task.stage_owners.model_dump(), db)
        db.add(new_task)
        db.flush()  # assigns task_id
        db.add(TaskEvent(
            task_id=new_task.task_id,
            actor_id=current_user.user_id,
            kind="start",
            to_stage=new_task.stage,
            to_user_id=new_task.assignees[0].user_id,
        ))

    db.commit()
    db.refresh(new_task)
    return new_task

@router.patch(
    "/{task_id}",
    response_model=TaskOut,
    summary="Task bearbeiten (Zuständige und Ersteller: nur Status)"
)
def update_task(
    task_id: int,
    changes: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Aufgabe nicht gefunden")

    values = changes.model_dump(exclude_unset=True)
    check_edit_rights(task, values, current_user, db)
    stage_owners = values.pop("stage_owners", None)

    if task.stage is not None:
        update_relay_task(task, values, stage_owners, db)
    elif stage_owners is not None:
        raise HTTPException(status_code=422, detail="Etappen gibt es nur bei Staffel-Aufgaben")
    elif "project_id" in values or "assignee_ids" in values:
        project_id = values.get("project_id", task.project_id)
        assignee_ids = values.pop("assignee_ids", [u.user_id for u in task.assignees])
        task.assignees = check_assignment(project_id, assignee_ids, db)

    for key, value in values.items():
        setattr(task, key, value)
    db.commit()
    db.refresh(task)
    return task


@router.delete(
    "/{task_id}",
    status_code=204,
    summary="Task löschen (nur Admins)"
)
def delete_task(
    task_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Aufgabe nicht gefunden")

    db.execute(delete(TaskEvent).where(TaskEvent.task_id == task_id))
    db.delete(task)
    db.commit()