"""Содержимое курсов: загрузка и проверка JSON-файлов из папки courses/.

Один файл = один курс. Биологи могут редактировать файлы, не трогая код.
Проверить файлы после правок:  python course_content.py
"""
import json
from pathlib import Path

COURSES_DIR = Path(__file__).resolve().parent / "courses"
ROADMAP_FILE = "_roadmap.json"

PASS_SHARE = 0.7  # урок пройден, если в квизе не меньше 70% правильных ответов
BLOCK_TYPES = {"h", "p", "list", "note", "code"}
PRACTICE_TYPES = {"analyze", "upload"}
LEVELS = {1, 2, 3, 4}

# (минимум XP, название ранга) — ранги из ресёрча
RANKS = [(0, "Beginner"), (120, "DNA Explorer"), (350, "Mutation Hunter"), (700, "Genetics Master")]


class CourseError(Exception):
    pass


def lesson_xp(correct: int, total: int) -> int:
    """XP за урок по лучшему результату квиза: 10 за прохождение, 5 за каждый верный ответ, 10 за идеальный."""
    if total == 0 or correct / total < PASS_SHARE:
        return 0
    return 10 + 5 * correct + (10 if correct == total else 0)


def rank(xp: int) -> dict:
    idx = 0
    for i, (threshold, _) in enumerate(RANKS):
        if xp >= threshold:
            idx = i
    name = RANKS[idx][1]
    if idx + 1 < len(RANKS):
        low, (nxt_at, nxt_name) = RANKS[idx][0], RANKS[idx + 1]
        return {"name": name, "next_name": nxt_name, "next_at": nxt_at,
                "fraction": round(min((xp - low) / (nxt_at - low), 1.0), 3)}
    return {"name": name, "next_name": None, "next_at": None, "fraction": 1.0}


def _check_lesson(lesson: dict, where: str):
    for key in ("id", "title", "status"):
        if not lesson.get(key):
            raise CourseError(f"{where}: у урока нет поля «{key}»")
    where = f"{where}, урок «{lesson['id']}»"
    if lesson["status"] == "draft":
        if not isinstance(lesson.get("outline", []), list):
            raise CourseError(f"{where}: outline должен быть списком строк")
        return
    if lesson["status"] != "ready":
        raise CourseError(f"{where}: status должен быть ready или draft")

    theory = lesson.get("theory")
    if not isinstance(theory, list) or not theory:
        raise CourseError(f"{where}: нет теории (theory)")
    for i, b in enumerate(theory, 1):
        if b.get("type") not in BLOCK_TYPES:
            raise CourseError(f"{where}: блок теории {i} имеет неизвестный type «{b.get('type')}»")
        if b["type"] == "list":
            if not isinstance(b.get("items"), list) or not b["items"]:
                raise CourseError(f"{where}: блок-список {i} без items")
        elif not b.get("text"):
            raise CourseError(f"{where}: блок теории {i} без text")

    quiz = lesson.get("quiz")
    if not isinstance(quiz, list) or not quiz:
        raise CourseError(f"{where}: нет вопросов квиза (quiz)")
    ids = set()
    for q in quiz:
        qid = q.get("id")
        if not qid or qid in ids:
            raise CourseError(f"{where}: у вопроса нет id или id повторяется")
        ids.add(qid)
        opts = q.get("options")
        if not q.get("question") or not isinstance(opts, list) or len(opts) < 2:
            raise CourseError(f"{where}, вопрос {qid}: нужен текст и минимум 2 варианта")
        if not isinstance(q.get("answer"), int) or not 0 <= q["answer"] < len(opts):
            raise CourseError(f"{where}, вопрос {qid}: answer — номер правильного варианта с нуля (0..{len(opts) - 1})")
        if not q.get("explanation"):
            raise CourseError(f"{where}, вопрос {qid}: нет объяснения (explanation)")

    practice = lesson.get("practice")
    if practice:
        if practice.get("type") not in PRACTICE_TYPES:
            raise CourseError(f"{where}: practice.type должен быть analyze или upload")
        if practice["type"] == "analyze" and not practice.get("sequence"):
            raise CourseError(f"{where}: для практики analyze нужна sequence")


def _check_course(course: dict, fname: str):
    for key in ("id", "title", "level", "lessons"):
        if key not in course:
            raise CourseError(f"{fname}: нет поля «{key}»")
    if course["level"] not in LEVELS:
        raise CourseError(f"{fname}: level должен быть от 1 до 4")
    seen = set()
    for lesson in course["lessons"]:
        _check_lesson(lesson, fname)
        if lesson["id"] in seen:
            raise CourseError(f"{fname}: id урока «{lesson['id']}» повторяется")
        seen.add(lesson["id"])


_cache = {"key": None, "courses": None}


def _files_key() -> tuple:
    """Отпечаток папки курсов: имена, время изменения и размер файлов."""
    return tuple(
        (p.name, p.stat().st_mtime_ns, p.stat().st_size) for p in sorted(COURSES_DIR.glob("*.json"))
    )


def load_courses() -> list:
    """Все курсы, отсортированные по уровню и порядку.

    Файлы читаются и проверяются один раз и хранятся в памяти. Если какой-то файл изменился,
    кэш сбрасывается сам, поэтому правки видны без перезапуска сервера."""
    key = _files_key()
    if _cache["key"] == key:
        return _cache["courses"]
    courses = _load_courses_from_disk()
    _cache["key"], _cache["courses"] = key, courses
    return courses


def _load_courses_from_disk() -> list:
    courses, ids = [], set()
    for path in sorted(COURSES_DIR.glob("*.json")):
        if path.name == ROADMAP_FILE:
            continue
        try:
            course = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            raise CourseError(f"{path.name}: ошибка в JSON, строка {e.lineno}: {e.msg}")
        _check_course(course, path.name)
        if course["id"] in ids:
            raise CourseError(f"{path.name}: id курса «{course['id']}» уже используется")
        ids.add(course["id"])
        courses.append(course)
    courses.sort(key=lambda c: (c["level"], c.get("order", 0)))
    return courses


def load_roadmap() -> list:
    path = COURSES_DIR / ROADMAP_FILE
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else []


if __name__ == "__main__":
    try:
        cs = load_courses()
    except CourseError as e:
        print("ОШИБКА:", e)
        raise SystemExit(1)
    for c in cs:
        ready = [l for l in c["lessons"] if l["status"] == "ready"]
        print(f"Уровень {c['level']}: {c['title']} — уроков {len(c['lessons'])}, готовых {len(ready)}")
    print(f"Пунктов дорожной карты: {len(load_roadmap())}")
    print("Все файлы курсов в порядке.")
