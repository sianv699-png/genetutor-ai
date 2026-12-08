"""Надёжность ИИ: кэш удачных ответов и резервный режим без ИИ.

1. Кэш. Удачный ответ Gemini сохраняется в файл ai_cache.json рядом с этим модулем.
   Повторный такой же запрос (тот же анализ и уровень, тот же ответ студента) берётся из кэша:
   быстрее, не тратит лимит и работает без интернета.
2. Резервный режим. Если ИИ недоступен (лимит, нет интернета, нет ключа) и в кэше ничего нет,
   объяснение и задания собираются по шаблонам из результатов анализа, а ответ студента
   оценивается по ключевым словам. Пользователь видит пометку, что это резервный режим.
"""
import hashlib
import json
import re
import threading
from pathlib import Path

from Bio.Data import CodonTable

CACHE_FILE = Path(__file__).resolve().parent / "ai_cache.json"
CACHE_LIMIT = 1000
_lock = threading.Lock()

OFFLINE_NOTE = "ИИ сейчас недоступен, поэтому объяснение составлено автоматически по результатам анализа."

AA_NAMES = {
    "A": "аланин", "R": "аргинин", "N": "аспарагин", "D": "аспарагиновая кислота", "C": "цистеин",
    "Q": "глутамин", "E": "глутаминовая кислота", "G": "глицин", "H": "гистидин", "I": "изолейцин",
    "L": "лейцин", "K": "лизин", "M": "метионин", "F": "фенилаланин", "P": "пролин", "S": "серин",
    "T": "треонин", "W": "триптофан", "Y": "тирозин", "V": "валин", "*": "стоп-кодон",
}


# ---------- кэш ----------

def cache_key(kind: str, payload) -> str:
    raw = json.dumps([kind, payload], ensure_ascii=False, sort_keys=True, default=str)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _load() -> dict:
    try:
        return json.loads(CACHE_FILE.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def cache_get(key: str):
    with _lock:
        return _load().get(key)


def cache_put(key: str, value) -> None:
    with _lock:
        data = _load()
        data[key] = value
        if len(data) > CACHE_LIMIT:  # старые записи удаляются первыми
            for k in list(data)[: len(data) - CACHE_LIMIT]:
                data.pop(k, None)
        tmp = CACHE_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        tmp.replace(CACHE_FILE)


# ---------- резервное объяснение и задания ----------

def _aa(letter: str) -> str:
    name = AA_NAMES.get(letter, letter)
    return name if letter == "*" else f"{name} ({letter})"


def _rna(codon: str) -> str:
    return codon.replace("T", "U")


def _describe(m: dict) -> str:
    pos, ref, alt = m.get("position"), m.get("ref"), m.get("alt")
    text = f"В позиции {pos} нуклеотид {ref} заменён на {alt}."
    if not m.get("ref_codon"):
        return text
    rc, ac, ra, aa = m["ref_codon"], m["alt_codon"], m["ref_aa"], m["alt_aa"]
    text += f" Кодон {m.get('codon_number')} {rc} стал {ac}."
    if ra == aa:
        text += (f" Оба кодона соответствуют одной аминокислоте ({AA_NAMES.get(ra, ra)}), поэтому белок не меняется: "
                 "это синонимичная замена, пример вырожденности генетического кода.")
    elif aa == "*":
        text += (f" Аминокислота {_aa(ra)} заменяется стоп-кодоном, и синтез белка обрывается "
                 "раньше времени: это нонсенс-мутация, обычно она сильно нарушает работу белка.")
    elif ra == "*":
        text += " Стоп-кодон исчез, и белок может стать длиннее обычного."
    else:
        text += (f" Аминокислота меняется: {_aa(ra)} → {_aa(aa)}. Это миссенс-мутация. "
                 "Насколько она опасна, зависит от свойств аминокислот и места в белке.")
    ml = m.get("ml")
    if ml and ml.get("probability") is not None:
        text += (f" Учебная нейросеть оценила вероятность патогенности в {round(ml['probability'] * 100)}% "
                 f"(«{ml.get('label', '')}»). Это ориентир для обучения, а не диагноз.")
    return text


def offline_explain(result: dict, tier: int = 0) -> dict:
    stats = result.get("stats", {}) or {}
    mutations = result.get("mutations")
    length, gc = stats.get("length"), stats.get("gc_percent")
    protein = (stats.get("protein") or "")[:12]
    parts = [f"Длина последовательности: {length} нт, GC-состав: {gc}%."]
    tasks = []

    if mutations:
        shown = mutations[:3]
        parts += [_describe(m) for m in shown]
        if len(mutations) > 3:
            parts.append(f"Всего найдено отличий: {len(mutations)}, выше описаны первые три.")
        m = next((x for x in shown if x.get("ref_codon")), None)
        if m:
            rc, ac, ra, aa = m["ref_codon"], m["alt_codon"], m["ref_aa"], m["alt_aa"]
            tasks.append({
                "question": f"Какую аминокислоту кодировал кодон {rc} и что кодирует {ac}?",
                "hint": "Найдите оба кодона в таблице генетического кода.",
                "answer": f"{rc} → {AA_NAMES.get(ra, ra)}, {ac} → {AA_NAMES.get(aa, aa)}.",
                "topic": "Генетический код",
            })
            kind = ("синонимичная" if ra == aa else "нонсенс-мутация" if aa == "*" else "миссенс-мутация")
            tasks.append({
                "question": f"К какому типу относится замена в позиции {m['position']} и почему?",
                "hint": "Сравните аминокислоты до и после замены.",
                "answer": f"Это {kind}: " + (
                    "аминокислота не изменилась." if ra == aa else
                    "вместо аминокислоты появился стоп-кодон." if aa == "*" else
                    "одна аминокислота заменилась другой."),
                "topic": "Типы мутаций",
            })
            tasks.append({
                "question": f"Как кодон {ac} будет записан в мРНК?",
                "hint": "При транскрипции T заменяется на U.",
                "answer": f"{_rna(ac)}.",
                "topic": "Транскрипция и трансляция",
            })
    elif mutations is not None:
        parts.append("Отличий от эталона нет: последовательности совпадают.")

    if not tasks:
        seq = result.get("sequence", "") or ""
        first = seq[:3]
        parts.append(f"При транскрипции T заменяется на U, а при трансляции кодоны читаются тройками; "
                     f"белок начинается так: {protein}.")
        tasks = [
            {"question": "Что показывает GC-состав и чему он равен для этой последовательности?",
             "hint": "Посчитайте долю G и C среди всех нуклеотидов.",
             "answer": f"Долю нуклеотидов G и C: {gc}%.", "topic": "GC-состав и нуклеотиды"},
            {"question": f"Как первый кодон {first} будет выглядеть в мРНК?",
             "hint": "Замените T на U.", "answer": f"{_rna(first)}.", "topic": "Транскрипция и трансляция"},
            {"question": f"Какую аминокислоту кодирует первый кодон {first}?",
             "hint": "Посмотрите таблицу генетического кода.",
             "answer": f"{AA_NAMES.get(protein[:1], protein[:1]).capitalize()}.", "topic": "Генетический код"},
        ]

    parts.append(OFFLINE_NOTE)
    return {"explanation": "\n\n".join([" ".join(parts[:-1]), parts[-1]]), "tasks": tasks, "offline": True}


# ---------- резервная проверка ответа ----------

def _words(text: str) -> set:
    tokens = re.findall(r"[a-zа-яё0-9]+", text.lower())
    return {t[:6] for t in tokens if len(t) >= 3}  # первые 6 букв, чтобы совпадали разные окончания


def offline_check(reference_answer: str, student_answer: str) -> dict:
    ref, stud = _words(reference_answer), _words(student_answer)
    share = len(ref & stud) / len(ref) if ref else 0
    if share >= 0.6:
        verdict, fb = "верно", "Ответ совпадает с эталоном по ключевым понятиям."
    elif share >= 0.3:
        verdict, fb = "частично верно", "Часть ключевых понятий есть, но ответ неполный. Сравните его с эталоном."
    else:
        verdict, fb = "неверно", "В ответе не хватает ключевых понятий. Попробуйте ещё раз или откройте подсказку."
    return {"verdict": verdict, "feedback": fb + " ИИ сейчас недоступен, поэтому ответ проверен автоматически.",
            "offline": True}


# ---------- резервный ответ агента ----------

_SEQ = re.compile(r"[ACGTUacgtu]{9,}")
_CODON = re.compile(r"\b[ACGTU]{3}\b")


def offline_agent(message: str, tools: dict) -> dict:
    """tools: словарь функций агента по имени. Возвращает ответ без ИИ, только по расчётам."""
    used = []
    seqs = _SEQ.findall(message)
    lines = []
    if len(seqs) >= 2:
        res = tools["compare_sequences"](seqs[0], seqs[1])
        used.append("compare_sequences")
        if "error" in res:
            lines.append("Не удалось сравнить: " + res["error"])
        elif res["mutations_count"] == 0:
            lines.append("Последовательности совпадают, мутаций нет.")
        else:
            lines.append(f"Найдено отличий: {res['mutations_count']}.")
            lines += [_describe(m) for m in res["mutations"][:3]]
            for m in res["mutations"][:1]:
                if m.get("ref_aa") and m.get("alt_aa") and m["ref_aa"] != m["alt_aa"] and "*" not in (m["ref_aa"], m["alt_aa"]):
                    pred = tools["predict_missense_impact"](m["ref_aa"], m["alt_aa"])
                    used.append("predict_missense_impact")
                    if "probability" in pred:
                        lines.append(f"Учебная нейросеть: {round(pred['probability'] * 100)}% («{pred['label']}»), это не диагноз.")
    elif len(seqs) == 1:
        res = tools["analyze_dna"](seqs[0])
        used.append("analyze_dna")
        if "error" in res:
            lines.append("Не удалось проанализировать: " + res["error"])
        else:
            lines.append(f"Длина: {res['length']} нт, GC-состав: {res['gc_percent']}%. "
                         f"РНК: {res['rna'][:60]}. Белок: {res['protein'][:20]}.")
    else:
        table = CodonTable.unambiguous_dna_by_id[1]
        for c in _CODON.findall(message.upper())[:4]:
            c = c.replace("U", "T")
            used.append("codon_lookup")
            if c in table.stop_codons:
                lines.append(f"{c} — стоп-кодон.")
            else:
                aa = table.forward_table.get(c)
                lines.append(f"Кодон {c} → {AA_NAMES.get(aa, aa)} ({aa}).")
    if not lines:
        lines.append("Сейчас ИИ-репетитор недоступен. Без ИИ я могу сравнить две последовательности, "
                     "посчитать GC-состав одной последовательности или перевести кодон в аминокислоту. "
                     "Пришлите последовательность или кодон.")
    else:
        lines.append("ИИ сейчас недоступен, поэтому ответ собран автоматически по расчётам. "
                     "Информация учебная и не является медицинской.")
    return {"reply": "\n".join(lines), "tools_used": used, "offline": True}
