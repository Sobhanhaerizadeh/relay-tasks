from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from core.dependencies import get_current_user, require_admin
from database import get_db
from models import Task, User
from schemas.task import TaskCreate, TaskUpdate, TaskOut


router = APIRouter(
    prefix="/tasks",
    tags=["Tasks"]
)


@router.get(
    "/",
    response_model=list[TaskOut],
    summary="Alle Tasks abrufen"
)
def get_tasks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Das Team sieht alle Aufgaben, die neueste zuerst
    return db.scalars(select(Task).order_by(Task.task_id.desc())).all()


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
    new_task = Task(**task.model_dump(), owner_id=current_user.user_id)
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task

@router.patch(
    "/{task_id}",
    response_model=TaskOut,
    summary="Task bearbeiten (nur Admins)"
)
def update_task(
    task_id: int,
    changes: TaskUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Aufgabe nicht gefunden")

    for key, value in changes.model_dump(exclude_unset=True).items():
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

    db.delete(task)
    db.commit()