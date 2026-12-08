from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# Nur diese drei Werte sind erlaubt
Priority = Literal["low", "medium", "high"]
Status = Literal["open", "in_progress", "done"]

class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    priority: Priority = "medium"
    due_date: date | None = None


class TaskUpdate(BaseModel):
    title: str = Field(default=None, min_length=1, max_length=200)
    priority: Priority = None
    status: Status = None
    description: str | None = None
    due_date: date | None = None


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