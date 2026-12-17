from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, or_, select, true, update
from sqlalchemy.orm import Session

from core.dependencies import get_current_user, require_admin
from core.roles import is_admin
from database import get_db
from models import Project, ProjectAssignee, Task, User
from schemas.project import ProjectCreate, ProjectOut, ProjectUpdate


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
    project = db.scalar(select(Project).where(Project.project_id == project_id, visible_to(current_user, db)))
    if project is None:
        raise HTTPException(status_code=404, detail="Projekt nicht gefunden")
    return project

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
    db.execute(update(Task).where(Task.project_id == project_id).values(project_id=None))
    db.execute(delete(ProjectAssignee).where(ProjectAssignee.project_id == project_id))
    db.delete(project)
    db.commit()