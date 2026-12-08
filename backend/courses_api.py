"""API курсов: каталог с прогрессом, уроки, проверка квизов, XP, ранги и бейджи.

Уровни курсов совпадают с уровнями из progress.py (Любопытный → Школьник → Студент → Профессор).
Уровень открывается, если пройден курс предыдущего уровня ИЛИ уровень уже открыт кейсами.
Правильные ответы хранятся только на сервере и отдаются только после отправки квиза.
"""
import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from course_content import CourseError, lesson_xp, load_courses, load_roadmap, rank, PASS_SHARE
from database import get_db
from models import CaseProgress, LessonProgress, User
from progress import TIERS, tier_status

router = APIRouter(prefix="/api/courses")

BADGES = [
    ("first-lesson", "Первый урок", "Пройдите первый урок"),
    ("perfect", "Отличник", "Ответьте на все вопросы квиза без ошибок"),
    ("first-course", "Первый курс", "Пройдите все готовые уроки одного курса"),
    ("mutation-hunter", "Mutation Hunter", "Пройдите курс уровня «Студент»"),
    ("researcher", "Genetics Researcher", "Пройдите все курсы"),
]
TIER_NAMES = {t["id"]: t["name"] for t in TIERS}


class QuizIn(BaseModel):
    answers: dict[str, int] = Field(default_factory=dict)


def _courses():
    try:
        return load_courses()
    except CourseError as e:  # ошибка в файлах курсов видна сразу, а не падением сервера
        raise HTTPException(status_code=500, detail=f"Ошибка в файлах курсов: {e}")


def _assigned(db: Session, user: User, course_id: str, lesson_id: str) -> bool:
    """Урок задан преподавателем одному из классов ученика: открыт, даже если уровень ещё закрыт."""
    from school_models import Assignment, ClassMember

    return (
        db.query(Assignment.id)
        .join(ClassMember, ClassMember.class_id == Assignment.class_id)
        .filter(
            ClassMember.user_id == user.id,
            Assignment.kind == "lesson",
            Assignment.target_id == f"{course_id}/{lesson_id}",
        )
        .first()
        is not None
    )


def _ready(course):
    return [l for l in course["lessons"] if l["status"] == "ready"]


def _state(db: Session, user: User):
    """Курсы, прогресс пользователя, открытые уровни, XP и бейджи."""
    courses = _courses()
    rows = db.query(LessonProgress).filter(LessonProgress.user_id == user.id).all()
    prog = {(r.course_id, r.lesson_id): r for r in rows}

    case_points = {
        r.case_id: float(r.points)
        for r in db.query(CaseProgress).filter(CaseProgress.user_id == user.id).all()
    }
    case_tier = tier_status(case_points)["unlocked"]

    completed = {}
    for c in courses:
        ready = _ready(c)
        completed[c["id"]] = bool(ready) and all(
            (c["id"], l["id"]) in prog and prog[(c["id"], l["id"])].passed for l in ready
        )

    # открытие уровней: по кейсам или по пройденным курсам предыдущего уровня
    unlocked_max = max(1, case_tier)
    for level in sorted({c["level"] for c in courses}):
        level_courses = [c for c in courses if c["level"] == level]
        # на уровне может быть несколько курсов: следующий уровень открывает любой пройденный
        if level <= unlocked_max and any(completed[c["id"]] for c in level_courses):
            unlocked_max = max(unlocked_max, level + 1)

    xp = sum(lesson_xp(r.best_correct, r.total) for r in rows)
    earned = {
        "first-lesson": any(r.passed for r in rows),
        "perfect": any(r.total and r.best_correct == r.total for r in rows),
        "first-course": any(completed.values()),
        "mutation-hunter": any(completed[c["id"]] for c in courses if c["level"] == 3),
        "researcher": bool(courses) and all(completed.values()),
    }
    return courses, prog, completed, unlocked_max, xp, earned


def _badges(earned):
    return [{"id": b, "title": t, "description": d, "earned": earned[b]} for b, t, d in BADGES]


def _find(courses, course_id, lesson_id):
    course = next((c for c in courses if c["id"] == course_id), None)
    if course is None:
        raise HTTPException(status_code=404, detail="Курс не найден")
    idx = next((i for i, l in enumerate(course["lessons"]) if l["id"] == lesson_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail="Урок не найден")
    return course, idx


def _lesson_progress(prog, course_id, lesson_id):
    r = prog.get((course_id, lesson_id))
    if r is None:
        return {"passed": False, "best_correct": 0, "total": 0, "attempts": 0}
    return {"passed": bool(r.passed), "best_correct": r.best_correct, "total": r.total, "attempts": r.attempts}


@router.get("")
def catalog(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    courses, prog, completed, unlocked_max, xp, earned = _state(db, user)
    levels = sorted({c["level"] for c in courses})
    return {
        "xp": xp,
        "rank": rank(xp),
        "badges": _badges(earned),
        "pass_percent": round(PASS_SHARE * 100),
        "levels": [
            {
                "level": lvl,
                "name": TIER_NAMES.get(lvl, f"Уровень {lvl}"),
                "unlocked": lvl <= unlocked_max,
                "courses": [
                    {
                        "id": c["id"],
                        "title": c["title"],
                        "audience": c.get("audience", ""),
                        "description": c.get("description", ""),
                        "completed": completed[c["id"]],
                        "lessons": [
                            {
                                "id": l["id"],
                                "title": l["title"],
                                "minutes": l.get("minutes"),
                                "status": l["status"],
                                **_lesson_progress(prog, c["id"], l["id"]),
                            }
                            for l in c["lessons"]
                        ],
                    }
                    for c in courses
                    if c["level"] == lvl
                ],
            }
            for lvl in levels
        ],
        "roadmap": load_roadmap(),
    }


@router.get("/{course_id}/lessons/{lesson_id}")
def get_lesson(course_id: str, lesson_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    courses, prog, _, unlocked_max, _, _ = _state(db, user)
    course, idx = _find(courses, course_id, lesson_id)
    if course["level"] > unlocked_max and not _assigned(db, user, course_id, lesson_id):
        raise HTTPException(status_code=403, detail="Этот уровень ещё закрыт. Пройдите курс предыдущего уровня.")
    lesson = course["lessons"][idx]
    ready_ids = [l["id"] for l in course["lessons"]]
    return {
        "course": {"id": course["id"], "title": course["title"], "level": course["level"],
                   "level_name": TIER_NAMES.get(course["level"], "")},
        "lesson": {
            "id": lesson["id"],
            "title": lesson["title"],
            "minutes": lesson.get("minutes"),
            "status": lesson["status"],
            "outline": lesson.get("outline", []),
            "theory": lesson.get("theory", []),
            # без правильных ответов и объяснений
            "quiz": [{"id": q["id"], "question": q["question"], "options": q["options"]} for q in lesson.get("quiz", [])],
            "practice": lesson.get("practice"),
            "ask": lesson.get("ask", []),
        },
        "progress": _lesson_progress(prog, course_id, lesson_id),
        "position": idx + 1,
        "count": len(ready_ids),
        "prev": ready_ids[idx - 1] if idx > 0 else None,
        "next": ready_ids[idx + 1] if idx + 1 < len(ready_ids) else None,
    }


@router.post("/{course_id}/lessons/{lesson_id}/quiz")
def submit_quiz(
    course_id: str,
    lesson_id: str,
    data: QuizIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    courses, prog, _, unlocked_max, xp_before, earned_before = _state(db, user)
    course, idx = _find(courses, course_id, lesson_id)
    if course["level"] > unlocked_max and not _assigned(db, user, course_id, lesson_id):
        raise HTTPException(status_code=403, detail="Этот уровень ещё закрыт.")
    lesson = course["lessons"][idx]
    if lesson["status"] != "ready":
        raise HTTPException(status_code=400, detail="Этот урок ещё готовится.")

    quiz = lesson["quiz"]
    results = []
    for q in quiz:
        chosen = data.answers.get(q["id"])
        results.append({
            "id": q["id"],
            "chosen": chosen,
            "answer": q["answer"],
            "correct": chosen == q["answer"],
            "explanation": q["explanation"],
        })
    correct = sum(r["correct"] for r in results)
    total = len(quiz)
    passed = correct / total >= PASS_SHARE

    row = prog.get((course_id, lesson_id))
    if row is None:
        row = LessonProgress(user_id=user.id, course_id=course_id, lesson_id=lesson_id,
                             best_correct=0, total=total, passed=False, attempts=0)
        db.add(row)
    row.attempts = (row.attempts or 0) + 1
    row.total = total
    if correct >= (row.best_correct or 0):  # XP считается по лучшей попытке, повтор не даёт XP дважды
        row.best_correct = correct
    row.passed = bool(row.passed) or passed
    row.updated_at = datetime.datetime.now(datetime.timezone.utc)
    db.commit()

    _, _, _, unlocked_after, xp_after, earned_after = _state(db, user)
    new_badges = [b for b in _badges(earned_after) if b["earned"] and not earned_before[b["id"]]]
    return {
        "correct": correct,
        "total": total,
        "passed": passed,
        "results": results,
        "xp_gained": xp_after - xp_before,
        "xp": xp_after,
        "rank": rank(xp_after),
        "new_badges": new_badges,
        "level_unlocked": TIER_NAMES.get(unlocked_after) if unlocked_after > unlocked_max else None,
    }
