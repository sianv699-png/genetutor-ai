"""Кабинет преподавателя: классы, коды приглашения, задания и прогресс учеников.

Преподавателем считается любой, кто создал класс. Ученик вступает по коду из профиля
или по ссылке /join/КОД.
"""
import datetime
import secrets

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import get_current_user
from class_plan import CASE_CATALOG, make_plan
from course_content import CourseError, lesson_xp, load_courses, rank
from database import get_db
from models import Analysis, CaseProgress, LessonProgress, TaskAttempt, User, utcnow
from progress import CASE_PASS_POINTS, WEAK_ACCURACY, build_progress, tier_status
from school_models import Assignment, ClassMember, Classroom, aware

router = APIRouter(prefix="/api/classes")

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # без похожих O/0 и I/1
MAX_CLASSES = 20
MAX_STUDENTS = 200
MAX_ASSIGNMENTS = 50


class ClassIn(BaseModel):
    name: str


class JoinIn(BaseModel):
    code: str


class AssignmentIn(BaseModel):
    kind: str  # case или lesson
    target_id: str  # id кейса или "курс/урок"
    due_date: str = ""  # ГГГГ-ММ-ДД, необязательно
    note: str = ""


def _norm_code(code: str) -> str:
    return code.strip().upper().replace(" ", "")


def _new_code(db: Session) -> str:
    for _ in range(20):
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if not db.query(Classroom.id).filter(Classroom.code == code).first():
            return code
    raise HTTPException(status_code=500, detail="Не удалось создать код класса, попробуйте ещё раз")


def _own_class(db: Session, class_id: int, user: User) -> Classroom:
    c = db.get(Classroom, class_id)
    if not c:
        raise HTTPException(status_code=404, detail="Класс не найден")
    if c.teacher_id != user.id:
        raise HTTPException(status_code=403, detail="Это не ваш класс")
    return c


def _group(rows, key="user_id"):
    out = {}
    for r in rows:
        out.setdefault(getattr(r, key), []).append(r)
    return out


def _lesson_titles() -> dict:
    """{"курс/урок": "Курс: урок"} для всех готовых уроков."""
    try:
        courses = load_courses()
    except CourseError:
        return {}
    return {
        f"{c['id']}/{l['id']}": f"{c['title']}: {l['title']}"
        for c in courses
        for l in c["lessons"]
        if l["status"] == "ready"
    }


def _status(a: Assignment, case_points: dict, lessons: dict) -> str:
    """done — выполнено, started — начато, todo — не начато."""
    if a.kind == "case":
        p = case_points.get(a.target_id, 0.0)
        return "done" if p >= CASE_PASS_POINTS else ("started" if p > 0 else "todo")
    row = lessons.get(a.target_id)
    if row is None:
        return "todo"
    return "done" if row.passed else "started"


def _due_iso(a: Assignment):
    return aware(a.due_at).date().isoformat() if a.due_at else None


def _is_overdue(a: Assignment, status: str, now) -> bool:
    # срок — конец указанного дня по UTC
    return bool(a.due_at) and status != "done" and aware(a.due_at) + datetime.timedelta(days=1) <= now


# ---------- список, создание, вступление ----------

@router.get("")
def my_classes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    teaching = db.query(Classroom).filter(Classroom.teacher_id == user.id).order_by(Classroom.created_at).all()
    counts = {}
    if teaching:
        for (cid,) in db.query(ClassMember.class_id).filter(ClassMember.class_id.in_([c.id for c in teaching])):
            counts[cid] = counts.get(cid, 0) + 1
    joined = (
        db.query(Classroom, User.name)
        .join(ClassMember, ClassMember.class_id == Classroom.id)
        .join(User, User.id == Classroom.teacher_id)
        .filter(ClassMember.user_id == user.id)
        .all()
    )
    return {
        "teaching": [
            {"id": c.id, "name": c.name, "code": c.code, "students": counts.get(c.id, 0)} for c in teaching
        ],
        "joined": [{"id": c.id, "name": c.name, "teacher": teacher} for c, teacher in joined],
    }


@router.post("")
def create_class(data: ClassIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    name = data.name.strip()
    if not name or len(name) > 100:
        raise HTTPException(status_code=400, detail="Введите название класса (до 100 символов)")
    if db.query(Classroom).filter(Classroom.teacher_id == user.id).count() >= MAX_CLASSES:
        raise HTTPException(status_code=400, detail=f"Можно создать не больше {MAX_CLASSES} классов")
    c = Classroom(teacher_id=user.id, name=name, code=_new_code(db))
    db.add(c)
    db.commit()
    db.refresh(c)
    return {"id": c.id, "name": c.name, "code": c.code, "students": 0}


@router.get("/preview/{code}")
def preview_class(code: str, db: Session = Depends(get_db)):
    """Название класса по коду — для страницы приглашения, без входа."""
    c = db.query(Classroom).filter(Classroom.code == _norm_code(code)).first()
    if not c:
        raise HTTPException(status_code=404, detail="Класс с таким кодом не найден")
    teacher = db.get(User, c.teacher_id)
    return {"name": c.name, "teacher": teacher.name if teacher else ""}


@router.post("/join")
def join_class(data: JoinIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    code = _norm_code(data.code)
    c = db.query(Classroom).filter(Classroom.code == code).first()
    if not c:
        raise HTTPException(status_code=404, detail="Класс с таким кодом не найден")
    if c.teacher_id == user.id:
        raise HTTPException(status_code=400, detail="Это ваш собственный класс")
    exists = db.query(ClassMember).filter(ClassMember.class_id == c.id, ClassMember.user_id == user.id).first()
    if not exists:
        if db.query(ClassMember).filter(ClassMember.class_id == c.id).count() >= MAX_STUDENTS:
            raise HTTPException(status_code=400, detail="В классе уже максимальное число учеников")
        db.add(ClassMember(class_id=c.id, user_id=user.id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
    teacher = db.get(User, c.teacher_id)
    return {"id": c.id, "name": c.name, "teacher": teacher.name if teacher else "", "already": bool(exists)}


# ---------- задания ученика ----------

@router.get("/assignments/mine")
def my_assignments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Задания из всех классов ученика с его статусом."""
    rows = (
        db.query(Assignment, Classroom.name)
        .join(Classroom, Classroom.id == Assignment.class_id)
        .join(ClassMember, ClassMember.class_id == Classroom.id)
        .filter(ClassMember.user_id == user.id)
        .all()
    )
    if not rows:
        return {"assignments": []}
    case_points = {
        r.case_id: float(r.points) for r in db.query(CaseProgress).filter(CaseProgress.user_id == user.id)
    }
    lessons = {
        f"{r.course_id}/{r.lesson_id}": r for r in db.query(LessonProgress).filter(LessonProgress.user_id == user.id)
    }
    now = utcnow()
    out = []
    for a, class_name in rows:
        st = _status(a, case_points, lessons)
        out.append({
            "id": a.id, "kind": a.kind, "target_id": a.target_id, "title": a.title, "note": a.note,
            "due": _due_iso(a), "class_name": class_name, "status": st, "overdue": _is_overdue(a, st, now),
        })
    # сначала невыполненные, ближайший срок выше
    out.sort(key=lambda x: (x["status"] == "done", x["due"] or "9999", x["id"]))
    return {"assignments": out}


# ---------- управление классом ----------

@router.delete("/{class_id}/membership")
def leave_class(class_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(ClassMember).filter(ClassMember.class_id == class_id, ClassMember.user_id == user.id).delete()
    db.commit()
    return {"ok": True}


@router.delete("/{class_id}")
def delete_class(class_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = _own_class(db, class_id, user)
    db.query(ClassMember).filter(ClassMember.class_id == c.id).delete()
    db.query(Assignment).filter(Assignment.class_id == c.id).delete()
    db.delete(c)
    db.commit()
    return {"ok": True}


@router.delete("/{class_id}/students/{student_id}")
def remove_student(
    class_id: int, student_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    c = _own_class(db, class_id, user)
    db.query(ClassMember).filter(ClassMember.class_id == c.id, ClassMember.user_id == student_id).delete()
    db.commit()
    return {"ok": True}


@router.post("/{class_id}/assignments")
def create_assignment(
    class_id: int, data: AssignmentIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    c = _own_class(db, class_id, user)
    if data.kind == "case":
        if data.target_id not in CASE_CATALOG:
            raise HTTPException(status_code=400, detail="Такого кейса нет")
        title = CASE_CATALOG[data.target_id]["title"]
    elif data.kind == "lesson":
        titles = _lesson_titles()
        if data.target_id not in titles:
            raise HTTPException(status_code=400, detail="Такого урока нет")
        title = titles[data.target_id]
    else:
        raise HTTPException(status_code=400, detail="Тип задания: кейс или урок")

    due = None
    if data.due_date:
        try:
            d = datetime.date.fromisoformat(data.due_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Срок в формате ГГГГ-ММ-ДД")
        due = datetime.datetime(d.year, d.month, d.day, tzinfo=datetime.timezone.utc)

    if db.query(Assignment).filter(Assignment.class_id == c.id).count() >= MAX_ASSIGNMENTS:
        raise HTTPException(status_code=400, detail=f"В классе не больше {MAX_ASSIGNMENTS} заданий")
    a = Assignment(class_id=c.id, kind=data.kind, target_id=data.target_id, title=title,
                   note=data.note.strip()[:500], due_at=due)
    db.add(a)
    db.commit()
    return {"id": a.id}


@router.delete("/{class_id}/assignments/{assignment_id}")
def delete_assignment(
    class_id: int, assignment_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    c = _own_class(db, class_id, user)
    db.query(Assignment).filter(Assignment.class_id == c.id, Assignment.id == assignment_id).delete()
    db.commit()
    return {"ok": True}


# ---------- сводка по классу ----------

def class_data(db: Session, c: Classroom) -> dict:
    """Ученики, темы, задания и сводка класса. Используется в кабинете и для ИИ-плана."""
    members = (
        db.query(User, ClassMember.joined_at)
        .join(ClassMember, ClassMember.user_id == User.id)
        .filter(ClassMember.class_id == c.id)
        .all()
    )
    ids = [u.id for u, _ in members]

    attempts, analyses, cases, lessons = {}, {}, {}, {}
    if ids:
        attempts = _group(db.query(TaskAttempt).filter(TaskAttempt.user_id.in_(ids)).all())
        analyses = _group(db.query(Analysis.user_id, Analysis.created_at).filter(Analysis.user_id.in_(ids)).all())
        cases = _group(db.query(CaseProgress).filter(CaseProgress.user_id.in_(ids)).all())
        lessons = _group(db.query(LessonProgress).filter(LessonProgress.user_id.in_(ids)).all())
    assignments = db.query(Assignment).filter(Assignment.class_id == c.id).order_by(Assignment.created_at).all()

    now = utcnow()
    week_ago = now - datetime.timedelta(days=7)
    students = []
    topic_sum = {}
    a_stats = {a.id: {"done": 0, "started": 0, "todo": 0, "overdue": 0, "students": {}} for a in assignments}
    wrong_answers = []

    for u, joined_at in members:
        att = attempts.get(u.id, [])
        an_dates = [a.created_at for a in analyses.get(u.id, [])]
        case_points = {r.case_id: float(r.points) for r in cases.get(u.id, [])}
        les = lessons.get(u.id, [])
        les_map = {f"{l.course_id}/{l.lesson_id}": l for l in les}
        prog = build_progress(u, att, an_dates, case_points=case_points)

        moments = [aware(a.created_at) for a in att] + [aware(d) for d in an_dates]
        moments += [aware(l.updated_at) for l in les if l.updated_at]
        last = max(moments) if moments else None
        xp = sum(lesson_xp(l.best_correct, l.total) for l in les)

        for t in prog["by_topic"]:
            s = topic_sum.setdefault(t["topic"], {"attempts": 0, "points": 0.0})
            s["attempts"] += t["attempts"]
            s["points"] += t["accuracy"] / 100 * t["attempts"]

        for a in att:
            if a.verdict != "верно":
                wrong_answers.append((aware(a.created_at), a.topic, a.question, a.student_answer, a.verdict))

        overdue_n = 0
        for a in assignments:
            st = _status(a, case_points, les_map)
            s = a_stats[a.id]
            s[st] += 1
            s["students"][u.id] = st
            if _is_overdue(a, st, now):
                s["overdue"] += 1
                overdue_n += 1

        students.append({
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "joined": aware(joined_at).isoformat(),
            "level": prog["level"]["name"],
            "tier": tier_status(case_points)["unlocked"],
            "cases_passed": sum(1 for p in case_points.values() if p >= CASE_PASS_POINTS),
            "lessons_passed": sum(1 for l in les if l.passed),
            "xp": xp,
            "rank": rank(xp)["name"],
            "analyses": prog["totals"]["analyses"],
            "attempts": prog["totals"]["attempts"],
            "accuracy": prog["totals"]["accuracy"],
            "streak": prog["totals"]["streak"],
            "weak_topics": prog["weak_topics"],
            "overdue": overdue_n,
            "last_active": last.isoformat() if last else None,
            "active_week": bool(last and last >= week_ago),
        })

    students.sort(key=lambda s: s["name"].lower())
    with_acc = [s["accuracy"] for s in students if s["accuracy"] is not None]
    class_topics = [
        {"topic": t, "attempts": v["attempts"], "accuracy": round(v["points"] / v["attempts"] * 100)}
        for t, v in topic_sum.items()
        if v["attempts"]
    ]
    class_topics.sort(key=lambda t: t["accuracy"])
    weak = [t for t in class_topics if t["attempts"] >= 3 and t["accuracy"] < WEAK_ACCURACY][:3]
    wrong_answers.sort(key=lambda w: w[0], reverse=True)

    return {
        "id": c.id,
        "name": c.name,
        "code": c.code,
        "created": aware(c.created_at).isoformat(),
        "summary": {
            "students": len(students),
            "active_week": sum(1 for s in students if s["active_week"]),
            "avg_accuracy": round(sum(with_acc) / len(with_acc)) if with_acc else None,
            "lessons_passed": sum(s["lessons_passed"] for s in students),
            "cases_passed": sum(s["cases_passed"] for s in students),
        },
        "topics": class_topics,
        "weak_topics": weak,
        "students": students,
        "assignments": [
            {
                "id": a.id, "kind": a.kind, "target_id": a.target_id, "title": a.title, "note": a.note,
                "due": _due_iso(a), "created": aware(a.created_at).isoformat(),
                **{k: a_stats[a.id][k] for k in ("done", "started", "todo", "overdue")},
                "students": a_stats[a.id]["students"],
            }
            for a in assignments
        ],
        # для ИИ-плана: последние неверные и частично верные ответы класса
        "_wrong": [
            {"topic": t, "question": q, "answer": ans, "verdict": v} for _, t, q, ans, v in wrong_answers[:12]
        ],
    }


@router.get("/{class_id}")
def class_detail(class_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = class_data(db, _own_class(db, class_id, user))
    data.pop("_wrong")
    return data


@router.post("/{class_id}/plan")
def lesson_plan(class_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """ИИ-план урока по слабым темам и ошибкам класса (с резервным режимом без ИИ)."""
    data = class_data(db, _own_class(db, class_id, user))
    return make_plan(data)


@router.get("/{class_id}/students/{student_id}")
def student_detail(
    class_id: int, student_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Карточка ученика для преподавателя: темы, ответы, уроки, кейсы, задания."""
    c = _own_class(db, class_id, user)
    member = (
        db.query(ClassMember).filter(ClassMember.class_id == c.id, ClassMember.user_id == student_id).first()
    )
    student = db.get(User, student_id) if member else None
    if not student:
        raise HTTPException(status_code=404, detail="Ученик не найден в этом классе")

    att = db.query(TaskAttempt).filter(TaskAttempt.user_id == student.id).all()
    an_dates = [r[0] for r in db.query(Analysis.created_at).filter(Analysis.user_id == student.id)]
    case_points = {
        r.case_id: float(r.points) for r in db.query(CaseProgress).filter(CaseProgress.user_id == student.id)
    }
    les = db.query(LessonProgress).filter(LessonProgress.user_id == student.id).all()
    les_map = {f"{l.course_id}/{l.lesson_id}": l for l in les}
    prog = build_progress(student, att, an_dates, case_points=case_points)
    titles = _lesson_titles()
    now = utcnow()

    recent = sorted(att, key=lambda a: aware(a.created_at), reverse=True)[:15]
    assignments = db.query(Assignment).filter(Assignment.class_id == c.id).order_by(Assignment.created_at).all()
    return {
        "id": student.id,
        "name": student.name,
        "email": student.email,
        "joined": aware(member.joined_at).isoformat(),
        "level": prog["level"],
        "totals": prog["totals"],
        "by_topic": prog["by_topic"],
        "weak_topics": prog["weak_topics"],
        "last7": prog["last7"],
        "answers": [
            {"question": a.question, "answer": a.student_answer, "verdict": a.verdict, "topic": a.topic,
             "date": aware(a.created_at).isoformat()}
            for a in recent
        ],
        "lessons": [
            {"id": key, "title": titles.get(key, key), "passed": bool(l.passed),
             "score": f"{l.best_correct}/{l.total}"}
            for key, l in les_map.items()
        ],
        "cases": [
            {"id": cid, "title": CASE_CATALOG.get(cid, {}).get("title", cid), "points": p,
             "passed": p >= CASE_PASS_POINTS}
            for cid, p in sorted(case_points.items(), key=lambda kv: CASE_CATALOG.get(kv[0], {}).get("tier", 9))
        ],
        "assignments": [
            {"id": a.id, "title": a.title, "kind": a.kind, "due": _due_iso(a), "status": (st := _status(a, case_points, les_map)),
             "overdue": _is_overdue(a, st, now)}
            for a in assignments
        ],
    }
