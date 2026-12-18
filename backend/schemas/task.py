from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field
from schemas.user import UserPublic

# Nur diese drei Werte sind erlaubt
Priority = Literal["low", "medium", "high"]
Status = Literal["open", "in_progress", "done"]
Stage = Literal["analysis", "implementation", "review", "approval"]


class StageOwners(BaseModel):
    model_config = ConfigDict(extra="forbid")

    analysis: int
    implementation: int
    review: int
    approval: int


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    priority: Priority = "medium"
    due_date: date | None = None
    project_id: int | None = None
    assignee_ids: list[int] = []
    stage_owners: StageOwners | None = None


class TaskUpdate(BaseModel):
    title: str = Field(default=None, min_length=1, max_length=200)
    priority: Priority = None
    status: Status = None
    description: str | None = None
    due_date: date | None = None
    project_id: int | None = None
    assignee_ids: list[int] = None
    stage_owners: StageOwners = None


class StageOwnerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    stage: Stage
    user: UserPublic


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    task_id: int
    title: str
    description: str | None
    status: str
    priority: Priority
    due_date: date | None
    owner_id: int
    created_at: datetime
    project_id: int | None
    assignees: list[UserPublic]
    stage: Stage | None
    stage_since: datetime | None
    stage_owners: list[StageOwnerOut]