"""ИИ-план урока для преподавателя: что разобрать, вопросы для разминки и какой кейс задать.

ИИ получает только сводку класса (темы, точность, примеры ошибок без имён учеников).
Если Gemini недоступен, план собирается по шаблону из тех же данных (резервный режим).
"""
import json

from ai_fallback import cache_get, cache_key, cache_put

# Кейсы из frontend/lib/cases.js: уровень, название и тема, которую кейс тренирует лучше всего
CASE_CATALOG = {
    "hbb-sickle": {"tier": 1, "title": "Серповидноклеточная анемия (HbS)", "topics": ["Свойства аминокислот", "Типы мутаций"]},
    "hbb-silent": {"tier": 1, "title": "Молчащая мутация", "topics": ["Генетический код", "Типы мутаций"]},
    "hbb-his3-snp": {"tier": 1, "title": "Безобидная замена в гемоглобине", "topics": ["Генетический код", "GC-состав и нуклеотиды"]},
    "hbb-hbc": {"tier": 2, "title": "Гемоглобин C (HbC)", "topics": ["Свойства аминокислот"]},
    "hbb-hbe": {"tier": 2, "title": "Гемоглобин E", "topics": ["Типы мутаций", "GC-состав и нуклеотиды"]},
    "hbb-d-punjab": {"tier": 2, "title": "Гемоглобин D-Пенджаб", "topics": ["Свойства аминокислот", "Транскрипция и трансляция"]},
    "tp53-d21-syn": {"tier": 2, "title": "TP53: синонимичная замена", "topics": ["Генетический код"]},
    "hbb-nonsense": {"tier": 3, "title": "Бета-талассемия: стоп-кодон в 40-м кодоне", "topics": ["Типы мутаций", "Транскрипция и трансляция"]},
    "hbb-k18-stop": {"tier": 3, "title": "Бета-талассемия: стоп-кодон в 18-м кодоне", "topics": ["Транскрипция и трансляция", "Генетический код"]},
    "hbb-o-arab": {"tier": 3, "title": "Гемоглобин O-Араб", "topics": ["Свойства аминокислот"]},
    "tp53-p72r": {"tier": 3, "title": "TP53: частый полиморфизм", "topics": ["GC-состав и нуклеотиды", "Типы мутаций"]},
    "tp53-g245s": {"tier": 3, "title": "TP53: замена глицина 245", "topics": ["Свойства аминокислот"]},
    "tp53-r175h": {"tier": 4, "title": "TP53: горячая точка R175", "topics": ["Свойства аминокислот"]},
    "tp53-r248w": {"tier": 4, "title": "TP53: горячая точка R248W", "topics": ["Свойства аминокислот", "GC-состав и нуклеотиды"]},
    "tp53-r248q": {"tier": 4, "title": "TP53: горячая точка R248Q", "topics": ["GC-состав и нуклеотиды"]},
    "tp53-r273h": {"tier": 4, "title": "TP53: горячая точка R273", "topics": ["Свойства аминокислот"]},
    "tp53-r306x": {"tier": 4, "title": "TP53: обрыв белка", "topics": ["Типы мутаций", "Транскрипция и трансляция"]},
    "hbb-start-loss": {"tier": 4, "title": "Бета-талассемия: потеря старт-кодона", "topics": ["Генетический код", "Транскрипция и трансляция"]},
}

# Подсказки для резервного режима: что объяснить и вопросы для разминки по каждой теме
TOPIC_GUIDE = {
    "Свойства аминокислот": {
        "explain": "Разделите аминокислоты на заряженные, полярные и гидрофобные и покажите на примере HbS, "
                   "почему замена заряженной глутаминовой кислоты на гидрофобный валин меняет поведение белка.",
        "warmup": [
            ("Почему замена глутаминовой кислоты на валин в гемоглобине опасна?",
             "Глутаминовая кислота заряжена, валин гидрофобен. Гидрофобный участок на поверхности HbS "
             "заставляет молекулы слипаться в волокна, и эритроциты деформируются."),
            ("Чем полярные аминокислоты отличаются от неполярных?",
             "Полярные взаимодействуют с водой и обычно находятся на поверхности белка, неполярные избегают воды "
             "и чаще спрятаны внутри."),
            ("Какие аминокислоты несут положительный заряд?", "Лизин, аргинин и, при пониженном pH, гистидин."),
        ],
    },
    "Типы мутаций": {
        "explain": "Сравните на доске три замены в одном кодоне: синонимичную, миссенс и нонсенс, "
                   "и обсудите, как каждая меняет белок.",
        "warmup": [
            ("Чем миссенс-мутация отличается от нонсенс-мутации?",
             "Миссенс меняет одну аминокислоту на другую, нонсенс превращает кодон в стоп-кодон и обрывает белок."),
            ("Почему синонимичная замена обычно не меняет белок?",
             "Код вырожден: новый кодон кодирует ту же аминокислоту."),
            ("Почему стоп-кодон в начале гена обычно опаснее, чем в конце?",
             "Белок обрывается раньше и теряет большую часть, а такая мРНК часто разрушается клеткой."),
        ],
    },
    "Генетический код": {
        "explain": "Разберите таблицу кодонов: стартовый кодон, три стоп-кодона и вырожденность кода "
                   "на примере GAG и GAA.",
        "warmup": [
            ("Сколько кодонов кодируют аминокислоты и сколько — стоп-сигналы?",
             "61 кодон кодирует аминокислоты, 3 — стоп-кодоны (TAA, TAG, TGA в ДНК)."),
            ("Какой кодон стартовый и какую аминокислоту он кодирует?", "ATG (AUG в мРНК), метионин."),
            ("Что значит, что генетический код вырожден?",
             "Одну аминокислоту могут кодировать несколько разных кодонов."),
        ],
    },
    "Транскрипция и трансляция": {
        "explain": "Пройдите путь от ДНК к белку: где идёт транскрипция, чем мРНК отличается от ДНК "
                   "и что делает рибосома на стоп-кодоне.",
        "warmup": [
            ("Чем транскрипция отличается от трансляции?",
             "Транскрипция — синтез мРНК по ДНК в ядре, трансляция — синтез белка по мРНК на рибосоме."),
            ("Какое основание в РНК заменяет тимин?", "Урацил (U)."),
            ("Что происходит, когда рибосома доходит до стоп-кодона?",
             "Синтез белка заканчивается, и белок отделяется от рибосомы."),
        ],
    },
    "GC-состав и нуклеотиды": {
        "explain": "Повторите правило комплементарности и посчитайте с классом GC-состав короткой "
                   "последовательности прямо на уроке.",
        "warmup": [
            ("Почему пары G–C прочнее пар A–T?", "Между G и C три водородные связи, между A и T — две."),
            ("Как посчитать GC-состав последовательности?",
             "Число букв G и C разделить на длину последовательности и умножить на 100%."),
            ("Какое основание комплементарно аденину в ДНК?", "Тимин."),
        ],
    },
}
DEFAULT_TOPIC = "Типы мутаций"


def _class_tier(data: dict) -> int:
    """Самый частый открытый уровень кейсов в классе."""
    tiers = [s["tier"] for s in data["students"] if s.get("tier")]
    if not tiers:
        return 1
    return max(set(tiers), key=tiers.count)


def _assigned_cases(data: dict) -> set:
    return {a["target_id"] for a in data.get("assignments", []) if a["kind"] == "case"}


def _pick_case(topic: str, tier: int, exclude: set) -> str:
    """Кейс по теме: сначала уровень класса, потом ближайшие уровни, без уже заданных."""
    candidates = [cid for cid, c in CASE_CATALOG.items() if topic in c["topics"] and cid not in exclude]
    if not candidates:
        candidates = [cid for cid in CASE_CATALOG if cid not in exclude] or list(CASE_CATALOG)
    return min(candidates, key=lambda cid: (abs(CASE_CATALOG[cid]["tier"] - tier), CASE_CATALOG[cid]["tier"]))


def _focus_topics(data: dict) -> list:
    """Слабые темы, а если их нет — самые низкие по точности (до трёх)."""
    names = [t["topic"] for t in data["weak_topics"]]
    for t in data["topics"]:
        if len(names) >= 3:
            break
        if t["topic"] not in names and t["accuracy"] < 90:
            names.append(t["topic"])
    names = [n for n in names if n in TOPIC_GUIDE]
    return names or [DEFAULT_TOPIC]


def _facts(data: dict) -> dict:
    """Сводка без имён и почты учеников: только то, что нужно для плана."""
    s = data["summary"]
    return {
        "students": s["students"],
        "active_week": s["active_week"],
        "avg_accuracy": s["avg_accuracy"],
        "tier": _class_tier(data),
        "topics": data["topics"],
        "weak_topics": [t["topic"] for t in data["weak_topics"]],
        "inactive": sum(1 for st in data["students"] if not st["active_week"]),
        "wrong_answers": data.get("_wrong", [])[:8],
        "assigned_cases": sorted(_assigned_cases(data)),
    }


def _summary_text(data: dict, facts: dict) -> str:
    parts = [f"В классе {facts['students']} учеников, за неделю занимались {facts['active_week']}."]
    if facts["avg_accuracy"] is not None:
        parts.append(f"Средняя точность ответов {facts['avg_accuracy']}%.")
    if data["weak_topics"]:
        weak = ", ".join(f"{t['topic']} ({t['accuracy']}%)" for t in data["weak_topics"])
        parts.append(f"Слабее всего: {weak}.")
    if facts["inactive"]:
        parts.append(f"Не заходили больше недели: {facts['inactive']}.")
    return " ".join(parts)


def offline_plan(data: dict) -> dict:
    facts = _facts(data)
    topics = _focus_topics(data)
    acc = {t["topic"]: t["accuracy"] for t in data["topics"]}
    focus = [
        {
            "topic": t,
            "why": f"точность класса {acc[t]}%" if t in acc else "тема ещё не тренировалась",
            "explain": TOPIC_GUIDE[t]["explain"],
        }
        for t in topics
    ]
    warmup = []
    for i in range(3):  # по вопросу с каждой темы по кругу
        t = topics[i % len(topics)]
        q, a = TOPIC_GUIDE[t]["warmup"][i // len(topics) % 3]
        warmup.append({"question": q, "answer": a})
    case_id = _pick_case(topics[0], facts["tier"], _assigned_cases(data))
    return {
        "summary": _summary_text(data, facts),
        "focus": focus,
        "warmup": warmup,
        "assign": {
            "case_id": case_id,
            "title": CASE_CATALOG[case_id]["title"],
            "reason": f"Кейс тренирует тему «{topics[0]}» и подходит классу по уровню.",
        },
        "mistakes": data.get("_wrong", [])[:3],
        "offline": True,
    }


def _prompt(facts: dict) -> str:
    catalog = [{"id": cid, "tier": c["tier"], "title": c["title"], "topics": c["topics"]}
               for cid, c in CASE_CATALOG.items()]
    return f"""Ты методист по биологии. Помоги учителю спланировать урок генетики на 20 минут.

Данные класса (JSON):
{json.dumps(facts, ensure_ascii=False)}

Кейсы, которые можно задать (JSON):
{json.dumps(catalog, ensure_ascii=False)}

Правила:
- Опирайся только на данные класса. Не придумывай цифры.
- focus: 1–3 темы, которые стоит разобрать. Для каждой: why — коротко, почему (с цифрой точности из данных),
  explain — 1–2 предложения, что и как объяснить. Учитывай типичные ошибки из wrong_answers.
- warmup: ровно 3 коротких вопроса для разминки в начале урока с краткими верными ответами.
- assign: один кейс из списка, которого нет в assigned_cases, подходящий по теме и уровню tier класса.
- Пиши по-русски, просто и конкретно.

Ответь только JSON:
{{"focus": [{{"topic": "...", "why": "...", "explain": "..."}}],
  "warmup": [{{"question": "...", "answer": "..."}}],
  "assign": {{"case_id": "...", "reason": "..."}}}}"""


def _llm_plan(data: dict, facts: dict) -> dict:
    import llm  # импорт здесь, чтобы модуль работал и без google-genai в тестах

    raw = llm._parse_json(llm._ask_models(_prompt(facts)))
    focus = [
        {"topic": str(f.get("topic", ""))[:80], "why": str(f.get("why", ""))[:200],
         "explain": str(f.get("explain", ""))[:600]}
        for f in raw.get("focus", [])[:3]
        if f.get("topic")
    ]
    warmup = [
        {"question": str(w.get("question", ""))[:300], "answer": str(w.get("answer", ""))[:400]}
        for w in raw.get("warmup", [])[:3]
        if w.get("question")
    ]
    case_id = (raw.get("assign") or {}).get("case_id")
    if not focus or len(warmup) < 3:
        raise ValueError("неполный ответ модели")
    if case_id not in CASE_CATALOG or case_id in _assigned_cases(data):
        case_id = _pick_case(focus[0]["topic"], facts["tier"], _assigned_cases(data))
        reason = f"Кейс тренирует тему «{focus[0]['topic']}» и подходит классу по уровню."
    else:
        reason = str(raw["assign"].get("reason", ""))[:300]
    return {
        "summary": _summary_text(data, facts),
        "focus": focus,
        "warmup": warmup,
        "assign": {"case_id": case_id, "title": CASE_CATALOG[case_id]["title"], "reason": reason},
        "mistakes": data.get("_wrong", [])[:3],
        "offline": False,
    }


def make_plan(data: dict) -> dict:
    """План с кэшем: те же данные класса — тот же ответ без нового запроса к ИИ."""
    facts = _facts(data)
    key = cache_key("class_plan", facts)
    cached = cache_get(key)
    if cached:
        return cached
    try:
        plan = _llm_plan(data, facts)
    except Exception as e:  # ИИ недоступен или ответил не по формату
        print(f"[class_plan] резервный режим: {e}")
        return offline_plan(data)
    cache_put(key, plan)
    return plan
