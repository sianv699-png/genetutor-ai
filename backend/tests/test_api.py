"""Сквозные тесты API: вход, анализ, ИИ в резервном режиме, лимиты, курсы, классы."""

# начало гена HBB и та же последовательность с мутацией HbS (GAG → GTG в 7-м кодоне)
HBB = "ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCC"
HBS = "ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCC"


def analyze(client, headers):
    r = client.post("/api/analyze", json={"sequence": HBS, "reference": HBB}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


# ---------- вход ----------

def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_register_login_and_me(client):
    body = {"name": "Аружан", "email": "Aruzhan@Test.kz", "password": "secret123"}
    assert client.post("/api/register", json=body).status_code == 200
    # тот же email другим регистром — уже занят
    assert client.post("/api/register", json={**body, "email": "aruzhan@test.kz"}).status_code == 400
    r = client.post("/api/login", json={"email": "aruzhan@test.kz", "password": "secret123"})
    assert r.status_code == 200
    me = client.get("/api/me", headers={"Authorization": f"Bearer {r.json()['token']}"}).json()
    assert me["name"] == "Аружан"


def test_wrong_password_and_bad_token(client, make_user):
    make_user()
    assert client.post("/api/login", json={"email": "user1@test.kz", "password": "wrong"}).status_code == 401
    assert client.get("/api/me", headers={"Authorization": "Bearer abc"}).status_code == 401


def test_register_validation(client):
    assert client.post("/api/register", json={"name": "", "email": "a@b.kz", "password": "secret123"}).status_code == 400
    assert client.post("/api/register", json={"name": "A", "email": "no-at", "password": "secret123"}).status_code == 400
    assert client.post("/api/register", json={"name": "A", "email": "c@d.kz", "password": "123"}).status_code == 400


# ---------- анализ ----------

def test_analyze_finds_sickle_cell_mutation(client, make_user):
    data = analyze(client, make_user())
    assert data["mutations_total"] == 1
    m = data["mutations"][0]
    assert (m["position"], m["ref"], m["alt"]) == (20, "A", "T")
    assert (m["ref_aa"], m["alt_aa"]) == ("E", "V")
    assert m["effect"].startswith("миссенс")


def test_analyze_rejects_bad_input(client, make_user):
    h = make_user()
    r = client.post("/api/analyze", json={"sequence": "ATGXYZ", "reference": ""}, headers=h)
    assert r.status_code == 400
    r = client.post("/api/analyze", json={"sequence": HBS, "reference": HBB[:-3]}, headers=h)
    assert r.status_code == 400 and "Длины" in r.json()["detail"]


def test_analyze_requires_login(client):
    assert client.post("/api/analyze", json={"sequence": HBS}).status_code in (401, 403)


def test_guest_analyze_without_account(client):
    r = client.post("/api/guest/analyze", json={"sequence": HBS, "reference": HBB})
    assert r.status_code == 200 and r.json()["mutations_total"] == 1


# ---------- ИИ в резервном режиме ----------

def test_explain_works_when_ai_is_down(client, make_user):
    h = make_user()
    result = analyze(client, h)
    r = client.post("/api/explain", json={"result": result}, headers=h)
    assert r.status_code == 200
    data = r.json()
    assert data["offline"] is True
    assert len(data["tasks"]) == 3 and "валин" in data["explanation"]


def test_check_works_when_ai_is_down_and_counts_progress(client, make_user):
    h = make_user()
    result = analyze(client, h)
    r = client.post("/api/check", headers=h, json={
        "result": result, "question": "Какая аминокислота появляется вместо глутаминовой кислоты?",
        "reference_answer": "Валин, гидрофобная аминокислота", "student_answer": "валин гидрофобная",
        "topic": "Типы мутаций",
    })
    assert r.status_code == 200 and r.json()["offline"] is True
    progress = client.get("/api/progress", headers=h).json()
    assert progress["totals"]["attempts"] == 1 and progress["totals"]["analyses"] == 1


def test_agent_answers_in_fallback_mode(client, make_user):
    r = client.post("/api/agent", headers=make_user(), json={"message": f"Сравни {HBB} и {HBS}", "history": []})
    assert r.status_code == 200
    assert r.json()["offline"] is True and r.json()["reply"]


# ---------- тарифы и лимиты ----------

def test_free_plan_limit_and_trial(client, make_user):
    h = make_user()
    result = analyze(client, h)
    plan = client.get("/api/plan", headers=h).json()
    assert plan["plan"] == "free" and plan["limits"]["explain"]["limit"] == 5
    for _ in range(5):
        assert client.post("/api/explain", json={"result": result}, headers=h).status_code == 200
    r = client.post("/api/explain", json={"result": result}, headers=h)
    assert r.status_code == 429 and "бесплатном тарифе" in r.json()["detail"]

    assert client.post("/api/plan/trial", headers=h).json()["plan"] == "student"
    assert client.post("/api/explain", json={"result": result}, headers=h).status_code == 200
    assert client.post("/api/plan/trial", headers=h).status_code == 400  # второй раз нельзя


# ---------- курсы ----------

def test_courses_catalog_and_lesson_hides_answers(client, make_user):
    h = make_user()
    catalog = client.get("/api/courses", headers=h).json()
    first = catalog["levels"][0]["courses"][0]
    lesson_id = first["lessons"][0]["id"]
    lesson = client.get(f"/api/courses/{first['id']}/lessons/{lesson_id}", headers=h).json()
    assert lesson["lesson"]["quiz"], "в уроке должен быть квиз"
    assert all("answer" not in q for q in lesson["lesson"]["quiz"])


def test_quiz_submit_gives_xp_once(client, make_user):
    h = make_user()
    first = client.get("/api/courses", headers=h).json()["levels"][0]["courses"][0]
    cid, lid = first["id"], first["lessons"][0]["id"]
    import course_content

    course = next(c for c in course_content.load_courses() if c["id"] == cid)
    lesson = next(l for l in course["lessons"] if l["id"] == lid)
    answers = {q["id"]: q["answer"] for q in lesson["quiz"]}
    r1 = client.post(f"/api/courses/{cid}/lessons/{lid}/quiz", json={"answers": answers}, headers=h).json()
    assert r1["passed"] and r1["correct"] == r1["total"] and r1["xp_gained"] > 0
    r2 = client.post(f"/api/courses/{cid}/lessons/{lid}/quiz", json={"answers": answers}, headers=h).json()
    assert r2["xp_gained"] == 0


def test_locked_level_is_closed(client, make_user):
    h = make_user()
    catalog = client.get("/api/courses", headers=h).json()
    locked = [lv for lv in catalog["levels"] if not lv["unlocked"]]
    assert locked, "у нового пользователя верхние уровни закрыты"
    c = locked[0]["courses"][0]
    assert client.get(f"/api/courses/{c['id']}/lessons/{c['lessons'][0]['id']}", headers=h).status_code == 403


def test_course_cache_resets_when_file_changes(tmp_path, monkeypatch):
    import json

    import course_content

    src = sorted(course_content.COURSES_DIR.glob("*.json"))
    for p in src:
        (tmp_path / p.name).write_bytes(p.read_bytes())
    monkeypatch.setattr(course_content, "COURSES_DIR", tmp_path)
    monkeypatch.setitem(course_content._cache, "key", None)

    first = course_content.load_courses()
    assert course_content.load_courses() is first  # второй вызов — из памяти
    path = next(p for p in tmp_path.glob("*.json") if p.name != course_content.ROADMAP_FILE)
    data = json.loads(path.read_text(encoding="utf-8"))
    data["title"] = data["title"] + " (изменено)"
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    assert any(c["title"].endswith("(изменено)") for c in course_content.load_courses())


# ---------- кабинет преподавателя ----------

def test_teacher_class_flow(client, make_user):
    teacher, student, stranger = make_user("Учитель"), make_user("Ученик"), make_user("Чужой")
    cls = client.post("/api/classes", json={"name": "10 «Б»"}, headers=teacher).json()
    assert len(cls["code"]) == 6

    joined = client.post("/api/classes/join", json={"code": cls["code"].lower()}, headers=student)
    assert joined.status_code == 200
    assert client.get("/api/plan", headers=student).json()["plan"] == "school"

    detail = client.get(f"/api/classes/{cls['id']}", headers=teacher).json()
    assert [s["name"] for s in detail["students"]] == ["Ученик"]
    assert client.get(f"/api/classes/{cls['id']}", headers=stranger).status_code == 403
    assert client.post("/api/classes/join", json={"code": "ZZZZZZ"}, headers=stranger).status_code == 404


# ---------- технические ----------

def test_large_responses_are_gzipped(client, make_user):
    r = client.get("/api/courses", headers={**make_user(), "Accept-Encoding": "gzip"})
    assert r.headers.get("content-encoding") == "gzip"


def test_cors_allows_frontend(client):
    r = client.options("/api/health", headers={
        "Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET",
    })
    assert r.headers.get("access-control-allow-origin") == "http://localhost:3000"


# ---------- задания, карточка ученика, ИИ-план, приглашение ----------

def _class_with_student(client, make_user):
    teacher, student = make_user("Учитель"), make_user("Ученица")
    cls = client.post("/api/classes", json={"name": "11 «А»"}, headers=teacher).json()
    client.post("/api/classes/join", json={"code": cls["code"]}, headers=student)
    return teacher, student, cls


def test_preview_class_by_code_without_login(client, make_user):
    teacher = make_user("Гульнара")
    cls = client.post("/api/classes", json={"name": "Биология"}, headers=teacher).json()
    r = client.get(f"/api/classes/preview/{cls['code'].lower()}")
    assert r.status_code == 200 and r.json() == {"name": "Биология", "teacher": "Гульнара"}
    assert client.get("/api/classes/preview/NOPE00").status_code == 404


def test_assignment_lifecycle(client, make_user):
    teacher, student, cls = _class_with_student(client, make_user)
    url = f"/api/classes/{cls['id']}/assignments"
    assert client.post(url, json={"kind": "case", "target_id": "no-such"}, headers=teacher).status_code == 400
    assert client.post(url, json={"kind": "case", "target_id": "hbb-sickle", "due_date": "31.12"},
                       headers=teacher).status_code == 400
    r = client.post(url, json={"kind": "case", "target_id": "hbb-sickle", "due_date": "2020-01-01"}, headers=teacher)
    assert r.status_code == 200
    # чужой не может задавать задания
    assert client.post(url, json={"kind": "case", "target_id": "hbb-silent"}, headers=student).status_code == 403

    detail = client.get(f"/api/classes/{cls['id']}", headers=teacher).json()
    a = detail["assignments"][0]
    assert a["title"].startswith("Серповидноклеточная") and a["todo"] == 1 and a["overdue"] == 1

    mine = client.get("/api/classes/assignments/mine", headers=student).json()["assignments"]
    assert mine[0]["status"] == "todo" and mine[0]["overdue"] is True and mine[0]["class_name"] == "11 «А»"

    client.delete(f"{url}/{a['id']}", headers=teacher)
    assert client.get("/api/classes/assignments/mine", headers=student).json()["assignments"] == []


def test_lesson_assignment_becomes_done_after_quiz(client, make_user):
    teacher, student, cls = _class_with_student(client, make_user)
    import course_content

    course = course_content.load_courses()[0]
    lesson = next(l for l in course["lessons"] if l["status"] == "ready")
    target = f"{course['id']}/{lesson['id']}"
    client.post(f"/api/classes/{cls['id']}/assignments", json={"kind": "lesson", "target_id": target}, headers=teacher)
    answers = {q["id"]: q["answer"] for q in lesson["quiz"]}
    client.post(f"/api/courses/{course['id']}/lessons/{lesson['id']}/quiz", json={"answers": answers}, headers=student)
    mine = client.get("/api/classes/assignments/mine", headers=student).json()["assignments"]
    assert mine[0]["status"] == "done"


def test_student_card_for_teacher_only(client, make_user):
    teacher, student, cls = _class_with_student(client, make_user)
    sid = client.get(f"/api/classes/{cls['id']}", headers=teacher).json()["students"][0]["id"]
    card = client.get(f"/api/classes/{cls['id']}/students/{sid}", headers=teacher)
    assert card.status_code == 200 and card.json()["name"] == "Ученица"
    assert client.get(f"/api/classes/{cls['id']}/students/{sid}", headers=student).status_code == 403
    assert client.get(f"/api/classes/{cls['id']}/students/999999", headers=teacher).status_code == 404


def test_lesson_plan_works_without_ai(client, make_user):
    teacher, student, cls = _class_with_student(client, make_user)
    result = analyze(client, student)
    client.post("/api/check", headers=student, json={
        "result": result, "question": "Какие аминокислоты заряжены положительно?",
        "reference_answer": "Лизин, аргинин и гистидин", "student_answer": "не знаю",
        "topic": "Свойства аминокислот",
    })
    plan = client.post(f"/api/classes/{cls['id']}/plan", headers=teacher).json()
    assert plan["offline"] is True
    assert len(plan["warmup"]) == 3 and plan["focus"]
    from class_plan import CASE_CATALOG

    assert plan["assign"]["case_id"] in CASE_CATALOG
    assert plan["mistakes"][0]["answer"] == "не знаю"


def test_lesson_plan_uses_ai_answer_when_available(client, make_user, monkeypatch):
    import json

    import class_plan
    import llm

    teacher, student, cls = _class_with_student(client, make_user)
    answer = {
        "focus": [{"topic": "Типы мутаций", "why": "точность 50%", "explain": "Сравнить три замены."}],
        "warmup": [{"question": f"Вопрос {i}", "answer": "Ответ"} for i in range(3)],
        "assign": {"case_id": "hbb-nonsense", "reason": "Тренирует нонсенс-мутации."},
    }
    monkeypatch.setattr(llm, "_ask_models", lambda prompt: json.dumps(answer, ensure_ascii=False))
    monkeypatch.setattr(class_plan, "cache_put", lambda key, value: None)
    monkeypatch.setattr(class_plan, "cache_get", lambda key: None)
    plan = client.post(f"/api/classes/{cls['id']}/plan", headers=teacher).json()
    assert plan["offline"] is False
    assert plan["assign"] == {"case_id": "hbb-nonsense", "title": class_plan.CASE_CATALOG["hbb-nonsense"]["title"],
                              "reason": "Тренирует нонсенс-мутации."}


def test_assigned_lesson_opens_even_if_level_is_locked(client, make_user):
    teacher, student, cls = _class_with_student(client, make_user)
    catalog = client.get("/api/courses", headers=student).json()
    locked = next(lv for lv in catalog["levels"] if not lv["unlocked"])
    c = locked["courses"][0]
    lid = next(l["id"] for l in c["lessons"] if l["status"] == "ready")
    url = f"/api/courses/{c['id']}/lessons/{lid}"
    assert client.get(url, headers=student).status_code == 403
    client.post(f"/api/classes/{cls['id']}/assignments", json={"kind": "lesson", "target_id": f"{c['id']}/{lid}"},
                headers=teacher)
    assert client.get(url, headers=student).status_code == 200


def test_cors_allows_site_opened_from_phone_in_local_network(client):
    r = client.options("/api/health", headers={
        "Origin": "http://192.168.1.5:3000", "Access-Control-Request-Method": "GET",
    })
    assert r.headers.get("access-control-allow-origin") == "http://192.168.1.5:3000"
    r = client.options("/api/health", headers={
        "Origin": "https://evil.example", "Access-Control-Request-Method": "GET",
    })
    assert r.headers.get("access-control-allow-origin") is None
