# Заменить CASE_TIERS в backend/progress.py на этот словарь.
# Первые 4 кейса — ваши существующие, остальные 10 — новые из cases_new.json.
CASE_TIERS = {
    # уровень 1 — Любопытный
    "hbb-sickle": 1,
    "hbb-silent": 1,
    "hbb-his3-snp": 1,
    # уровень 2 — Школьник
    "hbb-hbc": 2,
    "hbb-hbe": 2,
    "hbb-d-punjab": 2,
    # уровень 3 — Студент
    "hbb-nonsense": 3,
    "hbb-k18-stop": 3,
    "hbb-o-arab": 3,
    "tp53-p72r": 3,
    # уровень 4 — Профессор
    "tp53-r175h": 4,
    "tp53-r248w": 4,
    "tp53-r273h": 4,
    "tp53-r306x": 4,
}
