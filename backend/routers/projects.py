from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, or_, select, true, update
from sqlalchemy.orm import Session
from core.dependencies import get_current_user, require_admin
from core.roles import is_admin
from database import get_db
from models import Project, ProjectAssignee, Task, TaskAssignee, TaskStage, User
from schemas.project import MemberAdd, MemberOut, ProjectCreate, ProjectOut, ProjectUpdate


router = APIRouter(
    prefix="/projects",
    tags=["Projects"]
)


def get_project_or_404(project_id: int, db: Session) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Projekt nicht gefunden")
    return project


def visible_to(user: User, db: Session):
    # pending and rejected projects are private to their owner and admins
    if is_admin(user, db):
        return true()
    return or_(Project.status.in_(("approved", "inactive")), Project.owner_id == user.user_id)


def get_visible_project_or_404(project_id: int, user: User, db: Session) -> Project:
    project = db.scalar(select(Project).where(Project.project_id == project_id, visible_to(user, db)))
    if project is None:
        raise HTTPException(status_code=404, detail="Projekt nicht gefunden")
    return project


def get_active_member(project_id: int, user_id: int, db: Session) -> ProjectAssignee | None:
    return db.scalar(select(ProjectAssignee).where(
        ProjectAssignee.project_id == project_id,
        ProjectAssignee.user_id == user_id,
        ProjectAssignee.left_at.is_(None),
    ))


def tasks_of(project_id: int):
    return select(Task.task_id).where(Task.project_id == project_id)



def require_owner_or_admin(project: Project, user: User, db: Session) -> None:
    if project.owner_id != user.user_id and not is_admin(user, db):
        raise HTTPException(status_code=403, detail="Nur Admin oder Owner dürfen das")


@router.get(
    "",
    response_model=list[ProjectOut],
    summary="Alle Projekte abrufen"
)
def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(Project).where(visible_to(current_user, db)).order_by(Project.project_id.desc())
    return db.scalars(query).all()


@router.post(
    "",
    response_model=ProjectOut,
    status_code=201,
    summary="Projekt vorschlagen"
)
def create_project(
    data: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Never trust owner_id from the request body
    project = Project(**data.model_dump(), owner_id=current_user.user_id)

    if is_admin(current_user, db):
        project.status = "approved"
        project.approved_by = current_user.user_id
        project.approved_at = datetime.now(timezone.utc)

    db.add(project)
    db.flush()  # assigns project_id

    db.add(ProjectAssignee(project_id=project.project_id, user_id=current_user.user_id, role="owner"))
    db.commit()
    db.refresh(project)
    return project


@router.get(
    "/{project_id}",
    response_model=ProjectOut,
    summary="Ein Projekt abrufen"
)
def get_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_visible_project_or_404(project_id, current_user, db)

@router.patch(
    "/{project_id}",
    response_model=ProjectOut,
    summary="Projekt bearbeiten (Admin immer, Owner nur solange es wartet)"
)
def update_project(
    project_id: int,
    changes: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)

    if not is_admin(current_user, db):
        if project.owner_id != current_user.user_id:
            raise HTTPException(status_code=403, detail="Du darfst dieses Projekt nicht bearbeiten")
        if project.status != "pending":
            raise HTTPException(status_code=409, detail="Das Projekt ist schon entschieden und kann nicht mehr bearbeitet werden")

    for key, value in changes.model_dump(exclude_unset=True).items():
        setattr(project, key, value)

    db.commit()
    db.refresh(project)
    return project


@router.post(
    "/{project_id}/approve",
    response_model=ProjectOut,
    summary="Projekt genehmigen (nur Admins)"
)
def approve_project(
    project_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)
    if project.status not in ("pending", "rejected"):
        raise HTTPException(status_code=409, detail="Nur wartende oder abgelehnte Projekte können genehmigt werden")

    project.status = "approved"
    project.approved_by = admin.user_id
    project.approved_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(project)
    return project


@router.post(
    "/{project_id}/reject",
    response_model=ProjectOut,
    summary="Projekt ablehnen (nur Admins)"
)
def reject_project(
    project_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)
    if project.status != "pending":
        raise HTTPException(status_code=409, detail="Über dieses Projekt wurde schon entschieden")

    project.status = "rejected"
    db.commit()
    db.refresh(project)
    return project


@router.post(
    "/{project_id}/deactivate",
    response_model=ProjectOut,
    summary="Projekt deaktivieren (Owner oder Admin)"
)
def deactivate_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)
    require_owner_or_admin(project, current_user, db)
    if project.status != "approved":
        raise HTTPException(status_code=409, detail="Nur aktive Projekte können deaktiviert werden")

    project.status = "inactive"
    db.commit()
    db.refresh(project)
    return project


@router.post(
    "/{project_id}/activate",
    response_model=ProjectOut,
    summary="Projekt wieder aktivieren (Owner oder Admin)"
)
def activate_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)
    require_owner_or_admin(project, current_user, db)
    if project.status != "inactive":
        raise HTTPException(status_code=409, detail="Das Projekt ist nicht deaktiviert")

    project.status = "approved"
    db.commit()
    db.refresh(project)
    return project


@router.delete(
    "/{project_id}",
    status_code=204,
    summary="Projekt löschen (Admin immer, Owner nur wartend oder abgelehnt)"
)
def delete_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)

    if not is_admin(current_user, db):
        is_owner = project.owner_id == current_user.user_id
        if not is_owner or project.status not in ("pending", "rejected"):
            raise HTTPException(status_code=403, detail="Du darfst dieses Projekt nicht löschen")

    # SQLite does not enforce foreign keys, so clean up references manually
    db.execute(delete(TaskAssignee).where(TaskAssignee.task_id.in_(tasks_of(project_id))))
    db.execute(delete(TaskStage).where(TaskStage.task_id.in_(tasks_of(project_id))))
    db.execute(update(Task).where(Task.project_id == project_id).values(project_id=None, stage=None, stage_since=None))
    db.execute(delete(ProjectAssignee).where(ProjectAssignee.project_id == project_id))
    db.delete(project)
    db.commit()


@router.get(
    "/{project_id}/members",
    response_model=list[MemberOut],
    summary="Aktive Mitglieder eines Projekts"
)
def list_members(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_visible_project_or_404(project_id, current_user, db)
    rows = db.execute(
        select(ProjectAssignee, User)
        .join(User, User.user_id == ProjectAssignee.user_id)
        .where(ProjectAssignee.project_id == project_id, ProjectAssignee.left_at.is_(None))
        .order_by(ProjectAssignee.project_assignees_id)
    ).all()
    return [
        MemberOut(user_id=user.user_id, username=user.username, email=user.email, role=member.role, joined_at=member.joined_at)
        for member, user in rows
    ]


@router.post(
    "/{project_id}/members",
    response_model=MemberOut,
    status_code=201,
    summary="Mitglied hinzufügen (Owner oder Admin)"
)
def add_member(
    project_id: int,
    data: MemberAdd,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)
    require_owner_or_admin(project, current_user, db)
    if project.status != "approved":
        raise HTTPException(status_code=422, detail="Mitglieder gibt es nur in aktiven Projekten")

    user = db.get(User, data.user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User nicht gefunden")
    if get_active_member(project_id, data.user_id, db):
        raise HTTPException(status_code=409, detail="Ist schon Mitglied")

    member = ProjectAssignee(project_id=project_id, user_id=data.user_id, role="member")
    db.add(member)
    db.commit()
    db.refresh(member)
    return MemberOut(user_id=user.user_id, username=user.username, email=user.email, role=member.role, joined_at=member.joined_at)


@router.delete(
    "/{project_id}/members/{user_id}",
    status_code=204,
    summary="Mitglied entfernen (Owner oder Admin)"
)
def remove_member(
    project_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_project_or_404(project_id, db)
    require_owner_or_admin(project, current_user, db)
    if user_id == project.owner_id:
        raise HTTPException(status_code=409, detail="Der Owner kann nicht entfernt werden")

    member = get_active_member(project_id, user_id, db)
    if member is None:
        raise HTTPException(status_code=404, detail="Ist kein Mitglied")

    # Keep the row for history, only mark when the person left
    member.left_at = datetime.now(timezone.utc)
    db.execute(delete(TaskAssignee).where(TaskAssignee.user_id == user_id, TaskAssignee.task_id.in_(tasks_of(project_id))))
    db.execute(delete(TaskStage).where(TaskStage.user_id == user_id, TaskStage.task_id.in_(tasks_of(project_id))))
    db.commit()