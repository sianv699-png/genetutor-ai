"""Таблицы для тарифов и классов. Создаются автоматически при запуске сервера (create_all)."""
import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint

from database import Base
from models import utcnow


def aware(dt):
    """SQLite возвращает время без часового пояса: считаем его UTC."""
    if dt is not None and dt.tzinfo is None:
        return dt.replace(tzinfo=datetime.timezone.utc)
    return dt


class Subscription(Base):
    """Платный тариф пользователя: пробный период, демо или выданный вручную."""

    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    plan = Column(String(20), nullable=False, default="student")
    source = Column(String(20), nullable=False, default="trial")  # trial, demo, manual
    until = Column(DateTime(timezone=True), nullable=True)  # None — бессрочно
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class UsageEvent(Base):
    """Один запрос к ИИ: нужен для дневных лимитов бесплатного тарифа."""

    __tablename__ = "usage_events"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    kind = Column(String(20), nullable=False)  # explain, agent
    created_at = Column(DateTime(timezone=True), default=utcnow, index=True, nullable=False)


class Classroom(Base):
    """Класс или учебная группа преподавателя."""

    __tablename__ = "classrooms"

    id = Column(Integer, primary_key=True)
    teacher_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(100), nullable=False)
    code = Column(String(12), unique=True, index=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class ClassMember(Base):
    """Ученик в классе."""

    __tablename__ = "class_members"
    __table_args__ = (UniqueConstraint("class_id", "user_id", name="uq_class_member"),)

    id = Column(Integer, primary_key=True)
    class_id = Column(Integer, ForeignKey("classrooms.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    joined_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Assignment(Base):
    """Задание классу: кейс или урок, необязательный срок и комментарий преподавателя."""

    __tablename__ = "assignments"

    id = Column(Integer, primary_key=True)
    class_id = Column(Integer, ForeignKey("classrooms.id", ondelete="CASCADE"), index=True, nullable=False)
    kind = Column(String(10), nullable=False)  # case или lesson
    target_id = Column(String(120), nullable=False)  # id кейса или "курс/урок"
    title = Column(String(200), nullable=False)
    note = Column(String(500), nullable=False, default="")
    due_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
