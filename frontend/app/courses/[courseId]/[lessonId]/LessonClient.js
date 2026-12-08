"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { PageLoader } from "@/components/PageState";

function TheoryBlock({ block }) {
  if (block.type === "h") return <h2 className="mt-4 text-xl font-bold">{block.text}</h2>;
  if (block.type === "list")
    return (
      <ul className="flex list-disc flex-col gap-2 pl-6 text-[17px] leading-8">
        {block.items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    );
  if (block.type === "note")
    return (
      <p className="rounded-2xl border-l-4 border-[#1d6ad2] bg-[#eaf2fc] px-5 py-4 text-[15px] leading-7">
        {block.text}
      </p>
    );
  if (block.type === "code")
    return (
      <pre className="panel-ink mono overflow-x-auto p-5 text-sm leading-7 whitespace-pre text-white">{block.text}</pre>
    );
  return <p className="text-[17px] leading-8">{block.text}</p>;
}

// варианты ответа перемешиваются на экране, но в ответе отправляется исходный номер варианта
function shuffled(options) {
  const items = options.map((text, index) => ({ text, index }));
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

const STAGES = [
  ["learn", "Материал"],
  ["quiz", "Квиз"],
  ["result", "Результат"],
];

function Stepper({ stage }) {
  const current = STAGES.findIndex(([id]) => id === stage);
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Этапы урока">
      {STAGES.map(([id, label], i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={id} className="flex items-center gap-2">
            <span
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${
                active ? "bg-[#1d6ad2] text-white" : done ? "bg-[#e3eefb] text-[#1f64c4]" : "bg-[#eef3f9] text-[#5a6b84]"
              }`}
              aria-current={active ? "step" : undefined}
            >
              <span className="text-xs">{done ? "✓" : i + 1}</span>
              {label}
            </span>
            {i < STAGES.length - 1 && <span className="h-px w-5 bg-[#dbe5f2]" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function LessonClient() {
  const router = useRouter();
  const { courseId, lessonId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("learn");
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    async function load() {
      setData(null);
      setError("");
      setStage("learn");
      setQIndex(0);
      setAnswers({});
      setResult(null);
      try {
        setData(await apiFetch(`/api/courses/${courseId}/lessons/${lessonId}`));
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      }
    }
    load();
  }, [courseId, lessonId]);

  const quiz = useMemo(
    () => (data ? data.lesson.quiz.map((q) => ({ ...q, shown: shuffled(q.options) })) : []),
    [data]
  );

  function go(next) {
    setStage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startQuiz() {
    setAnswers({});
    setResult(null);
    setQIndex(0);
    go("quiz");
  }

  async function submit() {
    setSubmitError("");
    setSubmitting(true);
    try {
      const json = await apiFetch(`/api/courses/${courseId}/lessons/${lessonId}/quiz`, {
        method: "POST",
        body: { answers },
      });
      setResult(json);
      go("result");
    } catch (e) {
      if (e.status !== 401) setSubmitError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  function openPractice(practice) {
    if (practice.type === "analyze") {
      sessionStorage.setItem(
        "prefill",
        JSON.stringify({ sequence: practice.sequence, reference: practice.reference || "" })
      );
    }
    router.push("/analyze");
  }

  if (error) {
    return (
      <main className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8">
        <Link href="/courses" className="link text-sm">
          ← Все курсы
        </Link>
        <p className="alert-error mt-6">{error}</p>
      </main>
    );
  }
  if (!data) return <PageLoader />;

  const { course, lesson, progress } = data;
  const q = quiz[qIndex];
  const answeredCount = quiz.filter((x) => answers[x.id] !== undefined).length;
  const isLast = qIndex === quiz.length - 1;
  const byId = Object.fromEntries((result?.results || []).map((r) => [r.id, r]));

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        {/* шапка урока */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/courses" className="link text-sm">
            ← Все курсы
          </Link>
          {lesson.status !== "draft" && <Stepper stage={stage} />}
        </div>
        <p className="science-label mt-6">
          Уровень {course.level} · {course.level_name} · {course.title}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{lesson.title}</h1>
        <p className="muted mt-2 text-sm">
          {data.position && data.count ? `Урок ${data.position} из ${data.count}` : ""}
          {lesson.minutes ? ` · ${lesson.minutes} мин` : ""}
          {progress.passed && ` · пройден, лучший результат ${progress.best_correct}/${progress.total}`}
        </p>

        {lesson.status === "draft" && (
          <section className="card mt-8 p-6">
            <p className="font-bold">Урок готовится</p>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm leading-6">
              {lesson.outline.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {/* ---------- 1. материал ---------- */}
        {lesson.status !== "draft" && stage === "learn" && (
          <>
            <article className="card mt-8 flex min-w-0 flex-col gap-5 p-6 sm:p-10">
              {lesson.theory.map((block, i) => (
                <TheoryBlock key={i} block={block} />
              ))}
            </article>

            {lesson.practice && (
              <section className="science-panel mt-6 flex min-w-0 flex-wrap items-center justify-between gap-4 p-6">
                <div className="min-w-0 max-w-lg">
                  <p className="science-label">Практика в лаборатории</p>
                  <p className="mt-2 font-bold">{lesson.practice.title}</p>
                  <p className="muted mt-1 text-sm leading-6">{lesson.practice.task}</p>
                </div>
                <button type="button" onClick={() => openPractice(lesson.practice)} className="btn btn-ghost btn-sm">
                  Открыть в лаборатории
                </button>
              </section>
            )}

            {lesson.ask.length > 0 && (
              <details className="card mt-6 p-6">
                <summary className="cursor-pointer font-bold">Остались вопросы? Спросите ИИ-репетитора</summary>
                <ul className="muted mt-3 flex flex-col gap-1 text-sm">
                  {lesson.ask.map((x) => (
                    <li key={x}>— {x}</li>
                  ))}
                </ul>
                <Link href="/agent" className="btn btn-ghost btn-sm mt-4">
                  Открыть ИИ-репетитора
                </Link>
              </details>
            )}

            <section className="mt-8 flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#14233b] p-6 text-white sm:p-8">
              <div>
                <p className="text-xl font-bold">Готовы проверить себя?</p>
                <p className="mt-1 text-sm text-white/90">
                  {quiz.length} {plural(quiz.length, "вопрос", "вопроса", "вопросов")}, для прохождения нужно 70% верных ответов
                  {progress.passed ? `. Вы уже прошли урок: ${progress.best_correct}/${progress.total}` : ""}
                </p>
              </div>
              <button type="button" onClick={startQuiz} className="btn btn-primary">
                {progress.passed ? "Пройти квиз снова" : "Начать квиз"} →
              </button>
            </section>

            <nav className="mt-8 flex flex-wrap justify-between gap-3" aria-label="Уроки курса">
              {data.prev ? (
                <Link href={`/courses/${course.id}/${data.prev}`} className="btn btn-ghost btn-sm">
                  ← Предыдущий урок
                </Link>
              ) : (
                <span />
              )}
              {data.next && (
                <Link href={`/courses/${course.id}/${data.next}`} className="btn btn-ghost btn-sm">
                  Следующий урок →
                </Link>
              )}
            </nav>
          </>
        )}

        {/* ---------- 2. квиз: по одному вопросу ---------- */}
        {stage === "quiz" && q && (
          <section className="card mt-8 min-w-0 p-6 sm:p-10">
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="font-semibold text-[#1f64c4]">
                Вопрос {qIndex + 1} из {quiz.length}
              </span>
              <button type="button" onClick={() => go("learn")} className="link text-sm">
                ← К материалу
              </button>
            </div>
            <div className="mt-3 flex gap-1.5" aria-hidden="true">
              {quiz.map((x, i) => (
                <span
                  key={x.id}
                  className={`h-1.5 flex-1 rounded-full ${
                    i === qIndex ? "bg-[#1d6ad2]" : answers[x.id] !== undefined ? "bg-[#9cc3f2]" : "bg-[#dbe5f2]"
                  }`}
                />
              ))}
            </div>

            <h2 className="mt-8 text-2xl font-bold leading-snug">{q.question}</h2>
            <div className="mt-6 flex flex-col gap-3" role="radiogroup" aria-label={q.question}>
              {q.shown.map((opt, i) => {
                const chosen = answers[q.id] === opt.index;
                return (
                  <button
                    key={opt.index}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    onClick={() => setAnswers((p) => ({ ...p, [q.id]: opt.index }))}
                    className={`flex items-center gap-4 rounded-2xl border-2 px-5 py-4 text-left text-[16px] transition-colors ${
                      chosen
                        ? "border-[#1d6ad2] bg-[#eaf2fc]"
                        : "border-[#dbe5f2] bg-white hover:border-[#9cc3f2]"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                        chosen ? "bg-[#1d6ad2] text-white" : "bg-[#eef3f9] text-[#5a6b84]"
                      }`}
                    >
                      {"АБВГДЕ"[i]}
                    </span>
                    {opt.text}
                  </button>
                );
              })}
            </div>

            {submitError && <p className="alert-error mt-5">{submitError}</p>}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setQIndex((i) => i - 1)}
                disabled={qIndex === 0}
                className="btn btn-ghost btn-sm disabled:opacity-40"
              >
                ← Назад
              </button>
              {isLast ? (
                <button
                  type="button"
                  onClick={submit}
                  disabled={submitting || answeredCount < quiz.length}
                  className="btn btn-primary"
                >
                  {submitting ? (
                    <span className="spinner" />
                  ) : answeredCount < quiz.length ? (
                    `Отвечено ${answeredCount} из ${quiz.length}`
                  ) : (
                    "Проверить ответы"
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setQIndex((i) => i + 1)}
                  disabled={answers[q.id] === undefined}
                  className="btn btn-primary"
                >
                  Далее →
                </button>
              )}
            </div>
          </section>
        )}

        {/* ---------- 3. результат ---------- */}
        {stage === "result" && result && (
          <>
            <section
              className={`mt-8 rounded-3xl p-6 sm:p-10 ${
                result.passed ? "bg-[#1d6ad2] text-white" : "card"
              }`}
            >
              <p className="text-5xl font-extrabold">
                {result.correct}/{result.total}
              </p>
              <p className="mt-2 text-xl font-bold">
                {result.passed ? "Урок пройден!" : "Пока не хватает для прохождения"}
              </p>
              <p className={`mt-1 text-sm ${result.passed ? "text-white/90" : "muted"}`}>
                {result.xp_gained > 0 ? `+${result.xp_gained} XP · ` : ""}всего {result.xp} XP · ранг{" "}
                {result.rank.name}
              </p>
              {result.new_badges.length > 0 && (
                <p className="mt-4 font-semibold">Новые награды: {result.new_badges.map((b) => b.title).join(", ")}</p>
              )}
              {result.level_unlocked && (
                <p className="mt-4 inline-block rounded-xl bg-white px-4 py-2 font-semibold text-[#1f64c4]">
                  Открыт новый уровень: {result.level_unlocked}
                </p>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                {data.next && result.passed && (
                  <Link
                    href={`/courses/${course.id}/${data.next}`}
                    className="btn bg-white text-[#1f64c4] hover:bg-[#e3eefb]"
                  >
                    Следующий урок →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={startQuiz}
                  className={result.passed ? "btn border border-white/50 text-white" : "btn btn-primary"}
                >
                  Пройти ещё раз
                </button>
                <button
                  type="button"
                  onClick={() => go("learn")}
                  className={result.passed ? "btn border border-white/50 text-white" : "btn btn-ghost"}
                >
                  Повторить материал
                </button>
              </div>
            </section>

            <h2 className="mt-10 text-xl font-bold">Разбор ответов</h2>
            <ol className="mt-4 flex flex-col gap-3">
              {quiz.map((x, i) => {
                const r = byId[x.id];
                if (!r) return null;
                return (
                  <li key={x.id} className="card p-5">
                    <p className="font-semibold leading-6">
                      <span className={r.correct ? "text-[#1f7a4d]" : "text-[#c73a3a]"}>
                        {r.correct ? "✓ Верно" : "✗ Неверно"}
                      </span>
                      <span className="muted"> · вопрос {i + 1}</span>
                    </p>
                    <p className="mt-2 leading-6">{x.question}</p>
                    {!r.correct && (
                      <p className="mt-2 text-sm">
                        <span className="muted">Правильный ответ: </span>
                        <b>{x.options[r.answer]}</b>
                      </p>
                    )}
                    <p className="muted mt-2 text-sm leading-6">{r.explanation}</p>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </main>
  );
}
