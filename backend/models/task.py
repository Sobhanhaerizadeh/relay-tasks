from datetime import date, datetime
from sqlalchemy import ForeignKey, Text, case, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base

STAGES = ("analysis", "implementation", "review", "approval")


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = {"sqlite_autoincrement": True}

    task_id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(default="open")
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.user_id"))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    priority: Mapped[str] = mapped_column(default="medium", server_default="medium")
    due_date: Mapped[date | None]
    project_id: Mapped[int | None] = mapped_column(ForeignKey("projects.project_id"))
    assignees: Mapped[list["User"]] = relationship(secondary="task_assignees", lazy="selectin", order_by="User.user_id")
    # Empty for simple tasks, one of STAGES for relay tasks
    stage: Mapped[str | None]
    stage_since: Mapped[datetime | None]
    stage_owners: Mapped[list["TaskStage"]] = relationship(
        lazy="selectin",
        cascade="all, delete-orphan",
        order_by=lambda: case({stage: i for i, stage in enumerate(STAGES)}, value=TaskStage.stage),
    )


class TaskAssignee(Base):
    __tablename__ = "task_assignees"
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.task_id"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.user_id"), primary_key=True)


class TaskStage(Base):
    __tablename__ = "task_stages"
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.task_id"), primary_key=True)
    stage: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.user_id"))
    user: Mapped["User"] = relationship(lazy="joined")


class TaskEvent(Base):
    __tablename__ = "task_events"
    __table_args__ = {"sqlite_autoincrement": True}

    event_id: Mapped[int] = mapped_column(primary_key=True)
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.task_id"), index=True)
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.user_id"))
    kind: Mapped[str]  # start, handoff, return, done
    from_stage: Mapped[str | None]
    to_stage: Mapped[str | None]
    to_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.user_id"))
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    actor: Mapped["User"] = relationship(foreign_keys=actor_id, lazy="joined")
    to_user: Mapped["User | None"] = relationship(foreign_keys=to_user_id, lazy="joined")
