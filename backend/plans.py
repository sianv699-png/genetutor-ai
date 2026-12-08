"""Тарифы и дневные лимиты ИИ для бесплатного тарифа.

Бесплатный: 5 ИИ-объяснений и 10 сообщений репетитору в день (по UTC).
«Студент»: без лимитов (пробный период 7 дней или выдан вручную).
«Школа»: без лимитов для преподавателя и учеников его классов.
Отключить лимиты целиком: LIMITS_ENABLED=0 в .env.
"""
import datetime
import os

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import get_current_user
from database import SessionLocal, get_db
from models import User, utcnow
from school_models import ClassMember, Classroom, Subscription, UsageEvent, aware

LIMITS_ENABLED = os.getenv("LIMITS_ENABLED", "1") != "0"
TRIAL_DAYS = 7
FREE_LIMITS = {"explain": 5, "agent": 10}
LIMIT_TEXT = {
    "explain": "ИИ-объяснений в день",
    "agent": "сообщений репетитору в день",
}
PLAN_NAMES = {"free": "Бесплатный", "student": "Студент", "school": "Школа или вуз"}

router = APIRouter(prefix="/api/plan")


def _today_start():
    now = utcnow()
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


def current_plan(db: Session, user_id: int):
    """(тариф, подписка или None). Подписка важнее школы, школа важнее бесплатного."""
    sub = db.query(Subscription).filter(Subscription.user_id == user_id).first()
    if sub and (sub.until is None or aware(sub.until) > utcnow()):
        return sub.plan, sub
    in_class = (
        db.query(ClassMember.id).filter(ClassMember.user_id == user_id).first()
        or db.query(Classroom.id).filter(Classroom.teacher_id == user_id).first()
    )
    if in_class:
        return "school", sub
    return "free", sub


def _used_today(db: Session, user_id: int) -> dict:
    start = _today_start()
    rows = (
        db.query(UsageEvent.kind)
        .filter(UsageEvent.user_id == user_id, UsageEvent.created_at >= start)
        .all()
    )
    used = {k: 0 for k in FREE_LIMITS}
    for (kind,) in rows:
        if kind in used:
            used[kind] += 1
    return used


def use_quota(user_id: int, kind: str):
    """Списывает один ИИ-запрос. На бесплатном тарифе выдаёт 429, если дневной лимит исчерпан."""
    with SessionLocal() as db:
        plan, _ = current_plan(db, user_id)
        if LIMITS_ENABLED and plan == "free" and kind in FREE_LIMITS:
            used = _used_today(db, user_id)[kind]
            if used >= FREE_LIMITS[kind]:
                raise HTTPException(
                    status_code=429,
                    detail=(
                        f"На бесплатном тарифе доступно {FREE_LIMITS[kind]} {LIMIT_TEXT[kind]}. "
                        "Лимит обновится завтра, или включите пробный период «Студент» на странице тарифов."
                    ),
                )
        db.add(UsageEvent(user_id=user_id, kind=kind))
        db.commit()


def plan_info(db: Session, user_id: int) -> dict:
    plan, sub = current_plan(db, user_id)
    used = _used_today(db, user_id)
    unlimited = plan != "free" or not LIMITS_ENABLED
    return {
        "plan": plan,
        "plan_name": PLAN_NAMES[plan],
        "until": aware(sub.until).isoformat() if sub and sub.until and plan == sub.plan else None,
        "source": sub.source if sub and plan == sub.plan else None,
        "trial_available": sub is None,
        "unlimited": unlimited,
        "limits": {
            k: {"limit": None if unlimited else FREE_LIMITS[k], "used": used[k], "label": LIMIT_TEXT[k]}
            for k in FREE_LIMITS
        },
    }


@router.get("")
def get_plan(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return plan_info(db, user.id)


@router.post("/trial")
def start_trial(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sub = db.query(Subscription).filter(Subscription.user_id == user.id).first()
    if sub is not None:
        raise HTTPException(status_code=400, detail="Пробный период уже был использован")
    db.add(
        Subscription(
            user_id=user.id,
            plan="student",
            source="trial",
            until=utcnow() + datetime.timedelta(days=TRIAL_DAYS),
        )
    )
    db.commit()
    return plan_info(db, user.id)
