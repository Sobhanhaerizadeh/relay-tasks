from datetime import datetime
from sqlalchemy import ForeignKey, Index, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column
from database import Base


class Project(Base):
    __tablename__ = "projects"
    __table_args__ = {"sqlite_autoincrement": True}

    project_id: Mapped[int] = mapped_column(primary_key=True)
    project_name: Mapped[str]
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(default="pending", server_default="pending")
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.user_id"))
    approved_by: Mapped[int | None] = mapped_column(ForeignKey("users.user_id"))
    approved_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class ProjectAssignee(Base):
    __tablename__ = "project_assignees"
    __table_args__ = (
        Index("uq_active_member", "project_id", "user_id", unique=True,
              sqlite_where=text("left_at IS NULL")),
        {"sqlite_autoincrement": True},
    )

    project_assignees_id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.project_id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.user_id"))
    role: Mapped[str] = mapped_column(default="member", server_default="member")
    joined_at: Mapped[datetime] = mapped_column(server_default=func.now())
    left_at: Mapped[datetime | None]