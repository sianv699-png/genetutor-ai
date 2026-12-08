"""Создаёт демо-аккаунт с готовым прогрессом для защиты проекта.

Запуск из папки backend:  python seed_demo.py
Повторный запуск пересоздаёт аккаунт с нуля.
Логин и пароль можно задать в .env: DEMO_EMAIL, DEMO_PASSWORD.

Также создаёт демо-преподавателя (DEMO_TEACHER_EMAIL, по умолчанию teacher@genetutor.kz,
пароль тот же) с классом «Генетика, 11 «А» (демо)», кодом DEMO11 и учениками с разным прогрессом.
"""
import datetime
import os
import random
import secrets

from analysis import basic_stats, compact_result, find_mutations
from auth import hash_password
from database import Base, SessionLocal, engine
from models import Analysis, CaseProgress, LessonProgress, TaskAttempt, User
from school_models import Assignment, ClassMember, Classroom, Subscription, UsageEvent

try:
    from ml.predict import predict_missense
except Exception:  # без модели демо всё равно создастся
    predict_missense = None

DEMO_EMAIL = os.getenv("DEMO_EMAIL", "demo@genetutor.kz")
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo12345")
DEMO_NAME = "Алия (демо)"
TEACHER_EMAIL = os.getenv("DEMO_TEACHER_EMAIL", "teacher@genetutor.kz")
TEACHER_NAME = "Гульнара Сериковна (демо)"
CLASS_NAME = "Генетика, 11 «А» (демо)"
CLASS_CODE = "DEMO11"

# (имя, доля верных ответов, ответов, дней с последней активности, кейсов, уроков)
CLASSMATES = [
    ("Айдана Касымова", 0.92, 18, 0, 6, 9),
    ("Тимур Сагинтаев", 0.55, 14, 1, 2, 4),
    ("Дарья Миронова", 0.78, 11, 2, 4, 6),
    ("Ерлан Бекенов", 0.40, 9, 3, 1, 3),
    ("Мадина Жумабаева", 0.85, 7, 4, 3, 5),
    ("Артём Петренко", 0.66, 5, 9, 1, 2),
    ("Камила Нурланова", 0.0, 0, None, 0, 0),
]
CASE_ORDER = ["hbb-sickle", "hbb-silent", "hbb-his3-snp", "hbb-hbc", "hbb-hbe", "hbb-d-punjab", "tp53-d21-syn"]
LESSON_ORDER = [
    ("genetics-basics", "dna"), ("genetics-basics", "genes-chromosomes"), ("genetics-basics", "complementarity"),
    ("genetics-basics", "heredity"), ("central-dogma", "transcription"), ("central-dogma", "codons"),
    ("central-dogma", "translation"), ("hereditary-diseases", "inheritance-types"),
    ("hereditary-diseases", "pedigrees"),
]

# референсные кодирующие последовательности NCBI: HBB NM_000518.4, TP53 NM_000546.5
HBB = (
    "ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGG"
    "CTGCTGGTGGTCTACCCTTGGACCCAGAGGTTCTTTGAGTCCTTTGGGGATCTGTCCACTCCTGATGCTGTTATGGGCAACCCTAAGGTGAAG"
    "GCTCATGGCAAGAAAGTGCTCGGTGCCTTTAGTGATGGCCTGGCTCACCTGGACAACCTCAAGGGCACCTTTGCCACACTGAGTGAGCTGCAC"
    "TGTGACAAGCTGCACGTGGATCCTGAGAACTTCAGGCTCCTGGGCAACGTGCTGGTCTGTGTGCTGGCCCATCACTTTGGCAAAGAATTCACC"
    "CCACCAGTGCAGGCTGCCTATCAGAAAGTGGTGGCTGGTGTGGCTAATGCCCTGGCCCACAAGTATCACTAA"
)
assert len(HBB) == 444

# (дней назад, позиция, было, стало) — анализы на гене HBB
ANALYSES = [(6, 20, "A", "T"), (5, 21, "G", "A"), (4, 19, "G", "A"), (2, 79, "G", "A"), (1, 118, "C", "T"), (0, 9, "T", "C")]

# (дней назад, тема, вопрос, ответ студента, вердикт)
ATTEMPTS = [
    (6, "Генетический код", "Какую аминокислоту кодирует GAG, а какую GTG?", "GAG — глутамат, GTG — валин", "верно"),
    (6, "Типы мутаций", "Почему замену GAG → GTG относят к миссенс?", "потому что меняется аминокислота", "верно"),
    (6, "Свойства аминокислот", "Чем валин отличается от глутамата?", "валин больше", "частично верно"),
    (5, "Типы мутаций", "Почему замена GAG → GAA синонимичная?", "оба кодона кодируют глутамат", "верно"),
    (5, "Генетический код", "Что такое вырожденность генетического кода?", "одну аминокислоту кодируют несколько кодонов", "верно"),
    (5, "Транскрипция и трансляция", "Как кодон GTG записывается в мРНК?", "GUG", "верно"),
    (4, "Свойства аминокислот", "Как меняется заряд при замене глутамата на лизин?", "становится положительным", "верно"),
    (4, "Типы мутаций", "Чем HbC отличается от HbS?", "другая аминокислота в том же кодоне", "верно"),
    (4, "GC-состав и нуклеотиды", "Как посчитать GC-состав?", "доля G и C", "верно"),
    (3, "Транскрипция и трансляция", "Что происходит на стоп-кодоне?", "рибосома останавливается", "частично верно"),
    (3, "Свойства аминокислот", "Почему гидрофобный валин опасен на поверхности белка?", "не знаю", "неверно"),
    (2, "Генетический код", "Какой кодон стартовый?", "AUG", "верно"),
    (2, "Типы мутаций", "К какому типу относится замена GAG → AAG в 27-м кодоне?", "миссенс", "верно"),
    (2, "Свойства аминокислот", "Почему HbE носители обычно здоровы?", "одна копия нормального гена", "частично верно"),
    (1, "Типы мутаций", "Почему нонсенс-мутации обычно тяжелее миссенс?", "белок обрывается", "верно"),
    (1, "Транскрипция и трансляция", "Где обрывается белок при замене CAG → TAG в 40-м кодоне?", "на 40-м кодоне", "верно"),
    (1, "GC-состав и нуклеотиды", "Почему пары G–C прочнее пар A–T?", "три водородные связи", "верно"),
    (0, "Генетический код", "Какую аминокислоту кодирует CAC?", "гистидин", "верно"),
    (0, "Типы мутаций", "Почему замена CAT → CAC не меняет белок?", "оба кодируют гистидин", "верно"),
    (0, "Свойства аминокислот", "Какие аминокислоты заряжены положительно?", "лизин", "частично верно"),
]

CASE_POINTS = {"hbb-sickle": 5.0, "hbb-silent": 4.0, "hbb-his3-snp": 3.5, "hbb-hbc": 3.0, "hbb-hbe": 1.5}

# (курс, урок, лучший результат, вопросов)
LESSONS = [
    ("genetics-basics", "dna", 4, 4), ("genetics-basics", "genes-chromosomes", 4, 4),
    ("genetics-basics", "complementarity", 3, 4), ("genetics-basics", "heredity", 4, 4),
    ("central-dogma", "transcription", 4, 4), ("central-dogma", "codons", 3, 4),
    ("hereditary-diseases", "inheritance-types", 4, 4),
]


def ago(days: int, hour: int = 12) -> datetime.datetime:
    now = datetime.datetime.now(datetime.timezone.utc)
    return (now - datetime.timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0)


def make_result(pos, ref, alt):
    seq = HBB[:pos - 1] + alt + HBB[pos:]
    result = {"sequence": seq, "stats": basic_stats(seq), "reference": HBB}
    mutations = find_mutations(HBB, seq)
    for m in mutations:
        if predict_missense and m.get("ref_aa") and m.get("alt_aa"):
            try:
                pred = predict_missense(m["ref_aa"], m["alt_aa"])
                if pred:
                    m["ml"] = pred
            except Exception:
                pass
    result["mutations"] = mutations
    result["mutations_total"] = len(mutations)
    return compact_result(result)


def delete_user(db, email):
    """Удаляет пользователя со всеми его данными (в SQLite каскад по внешним ключам не срабатывает)."""
    old = db.query(User).filter(User.email == email).first()
    if not old:
        return
    for cls in db.query(Classroom).filter(Classroom.teacher_id == old.id).all():
        db.query(ClassMember).filter(ClassMember.class_id == cls.id).delete()
        db.query(Assignment).filter(Assignment.class_id == cls.id).delete()
        db.delete(cls)
    for model in (CaseProgress, LessonProgress, ClassMember, Subscription, UsageEvent):
        db.query(model).filter(model.user_id == old.id).delete()
    db.delete(old)
    db.commit()


def seed_main_demo(db):
    user = User(name=DEMO_NAME, email=DEMO_EMAIL, password_hash=hash_password(DEMO_PASSWORD), created_at=ago(10))
    db.add(user)
    db.commit()
    db.refresh(user)

    for days, pos, ref, alt in ANALYSES:
        db.add(Analysis(user_id=user.id, result=make_result(pos, ref, alt), created_at=ago(days, 10)))
    for i, (days, topic, question, answer, verdict) in enumerate(ATTEMPTS):
        db.add(TaskAttempt(user_id=user.id, topic=topic, question=question, student_answer=answer,
                           verdict=verdict, created_at=ago(days, 11 + i % 6)))
    for case_id, points in CASE_POINTS.items():
        db.add(CaseProgress(user_id=user.id, case_id=case_id, points=points))
    for course_id, lesson_id, correct, total in LESSONS:
        db.add(LessonProgress(user_id=user.id, course_id=course_id, lesson_id=lesson_id, best_correct=correct,
                              total=total, passed=correct / total >= 0.7, attempts=1))
    # демо-аккаунт на тарифе «Студент», чтобы на защите не упереться в дневные лимиты
    db.add(Subscription(user_id=user.id, plan="student", source="demo", until=None))
    db.commit()
    return user


def seed_classmate(db, index, name, skill, n_attempts, last_days, n_cases, n_lessons):
    rnd = random.Random(index)
    user = User(name=name, email=f"demo-student{index}@genetutor.kz",
                password_hash=hash_password(secrets.token_hex(16)), created_at=ago(12))
    db.add(user)
    db.commit()
    db.refresh(user)
    for i in range(n_attempts):
        days, topic, question, answer, _ = ATTEMPTS[(i * 3 + index) % len(ATTEMPTS)]
        r = rnd.random()
        verdict = "верно" if r < skill else ("частично верно" if r < skill + (1 - skill) / 2 else "неверно")
        db.add(TaskAttempt(user_id=user.id, topic=topic, question=question, student_answer=answer,
                           verdict=verdict, created_at=ago(last_days + i % 4, 9 + i % 8)))
    for i in range(min(n_attempts // 3, len(ANALYSES))):
        _, pos, ref, alt = ANALYSES[i]
        db.add(Analysis(user_id=user.id, result=make_result(pos, ref, alt), created_at=ago(last_days + i % 3, 10)))
    for i, case_id in enumerate(CASE_ORDER[:n_cases]):
        db.add(CaseProgress(user_id=user.id, case_id=case_id, points=3.0 + (i + index) % 3))
    for course_id, lesson_id in LESSON_ORDER[:n_lessons]:
        correct = 4 if rnd.random() < skill else 3
        db.add(LessonProgress(user_id=user.id, course_id=course_id, lesson_id=lesson_id, best_correct=correct,
                              total=4, passed=True, attempts=1, updated_at=ago(last_days or 0, 15)))
    db.commit()
    return user


def main():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        delete_user(db, DEMO_EMAIL)
        delete_user(db, TEACHER_EMAIL)
        for i in range(1, len(CLASSMATES) + 1):
            delete_user(db, f"demo-student{i}@genetutor.kz")
        old_class = db.query(Classroom).filter(Classroom.code == CLASS_CODE).first()
        if old_class:  # код занят классом другого пользователя
            db.query(ClassMember).filter(ClassMember.class_id == old_class.id).delete()
            db.query(Assignment).filter(Assignment.class_id == old_class.id).delete()
            db.delete(old_class)
            db.commit()

        demo = seed_main_demo(db)

        teacher = User(name=TEACHER_NAME, email=TEACHER_EMAIL, password_hash=hash_password(DEMO_PASSWORD),
                       created_at=ago(14))
        db.add(teacher)
        db.commit()
        db.refresh(teacher)
        cls = Classroom(teacher_id=teacher.id, name=CLASS_NAME, code=CLASS_CODE, created_at=ago(13))
        db.add(cls)
        db.commit()
        db.refresh(cls)

        members = [demo]
        for i, row in enumerate(CLASSMATES, start=1):
            members.append(seed_classmate(db, i, *row))
        for m in members:
            db.add(ClassMember(class_id=cls.id, user_id=m.id, joined_at=ago(12)))
        # задания классу: одно уже с прошедшим сроком, два — на ближайшие дни
        today = datetime.datetime.now(datetime.timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        for kind, target, title, due_days, note, created in [
            ("case", "hbb-sickle", "Серповидноклеточная анемия (HbS)", -4, "Разберите кейс до урока.", 10),
            ("lesson", "central-dogma/codons", "От ДНК к белку: Кодоны и генетический код", 3, "", 2),
            ("case", "hbb-hbe", "Гемоглобин E", 6, "Сравните с HbS: что общего и чем они отличаются?", 1),
        ]:
            db.add(Assignment(class_id=cls.id, kind=kind, target_id=target, title=title, note=note,
                              due_at=today + datetime.timedelta(days=due_days), created_at=ago(created)))
        db.commit()

    print(f"Демо-аккаунт готов: {DEMO_EMAIL} / {DEMO_PASSWORD}")
    print(f"Анализов: {len(ANALYSES)}, ответов: {len(ATTEMPTS)}, кейсов: {len(CASE_POINTS)}, уроков: {len(LESSONS)}")
    print(f"Демо-преподаватель: {TEACHER_EMAIL} / {DEMO_PASSWORD}, класс «{CLASS_NAME}», код {CLASS_CODE}, "
          f"учеников: {len(members)}")


if __name__ == "__main__":
    main()
