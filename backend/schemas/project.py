from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ProjectStatus = Literal["pending", "approved", "rejected", "inactive"]


class ProjectCreate(BaseModel):
    project_name: str = Field(min_length=1, max_length=100)
    description: str | None = None


class ProjectUpdate(BaseModel):
    project_name: str = Field(default=None, min_length=1, max_length=100)
    description: str | None = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    project_id: int
    project_name: str
    description: str | None
    status: ProjectStatus
    owner_id: int
    approved_by: int | None
    approved_at: datetime | None
    created_at: datetime


class MemberAdd(BaseModel):
    user_id: int


class MemberOut(BaseModel):
    user_id: int
    username: str | None
    email: str
    role: str
    joined_at: datetime