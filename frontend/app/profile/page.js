"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { openAssignment } from "@/lib/assignments";
import { STATUS, dueLabel } from "@/components/teacher/utils";
import { PageError, PageLoader } from "@/components/PageState";
import { verdictBadge } from "@/lib/ui";

function fillClass(accuracy) {
  if (accuracy >= 80) return "bg-[#1f9d6b]";
  if (accuracy >= 60) return "bg-[#e0a526]";
  return "bg-[#d64545]";
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

function weekday(isoDate) {
  return new Date(isoDate + "T00:00:00Z").toLocaleDateString("ru-RU", { weekday: "short", timeZone: "UTC" });
}

function Bar({ value, className = "bg-[#1d6ad2]" }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#dbe5f2]" aria-hidden="true">
      <div className={`h-2 rounded-full ${className}`} style={{ width: `${Math.round(Math.min(value, 1) * 100)}%` }} />
    </div>
  );
}

export default function Profile() {
  const [data, setData] = useState(null);
  const [courses, setCourses] = useState(null);
  const [plan, setPlan] = useState(null);
  const [classes, setClasses] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const router = useRouter();
  const [code, setCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      // прогресс обязателен, остальное — дополнительные блоки: их ошибка не ломает страницу
      const optional = (path) => apiFetch(path).catch(() => null);
      try {
        const [progress, catalog, planInfo, classInfo, mine] = await Promise.all([
          apiFetch("/api/progress"),
          optional("/api/courses"),
          optional("/api/plan"),
          optional("/api/classes"),
          optional("/api/classes/assignments/mine"),
        ]);
        setAssignments(mine?.assignments || []);
        setData(progress);
        setCourses(catalog);
        setPlan(planInfo);
        setClasses(classInfo);
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      }
    }
    load();
  }, []);

  async function joinClass(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setJoining(true);
    setJoinError("");
    try {
      const data = await apiFetch("/api/classes/join", { method: "POST", body: { code } });
      setCode("");
      setClasses((prev) => ({
        teaching: prev ? prev.teaching : [],
        joined: [...(prev ? prev.joined.filter((c) => c.id !== data.id) : []), data],
      }));
      setPlan(await apiFetch("/api/plan").catch(() => null));
      const mine = await apiFetch("/api/classes/assignments/mine").catch(() => null);
      setAssignments(mine?.assignments || []);
    } catch (e) {
      if (e.status !== 401) setJoinError(e.message);
    } finally {
      setJoining(false);
    }
  }

  if (error) return <PageError message={error} />;
  if (!data) return <PageLoader />;

  const { user, totals, level, by_topic, weak_topics, last7, achievements, recent } = data;
  const maxDay = Math.max(1, ...last7.map((d) => d.count));
  const isEmpty = totals.attempts === 0 && totals.analyses === 0;
  const earned = achievements.filter((a) => a.earned).length;

  // прогресс по курсам и первый непройденный урок
  let lessonsDone = 0;
  let lessonsTotal = 0;
  let nextUp = null;
  if (courses) {
    for (const lv of courses.levels) {
      for (const c of lv.courses) {
        for (const l of c.lessons) {
          if (l.status !== "ready") continue;
          lessonsTotal += 1;
          if (l.passed) lessonsDone += 1;
          else if (!nextUp && lv.unlocked) nextUp = { course: c, lesson: l };
        }
      }
    }
  }

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        {/* шапка профиля */}
        <section className="flex min-w-0 flex-wrap items-center gap-5">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-[#1d6ad2] to-[#1f64c4] text-3xl font-bold text-white">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-3xl font-bold tracking-tight sm:text-4xl">{user.name}</h1>
            <p className="muted mt-1 truncate text-sm">
              {user.email} · с нами с {formatDate(user.joined)}
            </p>
          </div>
          <Link href={nextUp ? `/courses/${nextUp.course.id}/${nextUp.lesson.id}` : "/courses"} className="btn btn-primary w-full sm:w-auto">
            {nextUp ? "Продолжить обучение" : "К курсам"}
          </Link>
        </section>

        {/* уровни */}
        <section className="mt-8 grid min-w-0 gap-4 md:grid-cols-3">
          <div className="card p-5">
            <p className="muted text-xs">Уровень по кейсам</p>
            <p className="mt-1 text-2xl font-bold">{level.name}</p>
            <div className="mt-3">
              <Bar value={level.fraction} />
            </div>
            <p className="muted mt-2 text-xs leading-5">
              {level.next_name
                ? `Пройдено ${level.cases_done} из ${level.cases_needed} кейсов, дальше «${level.next_name}»`
                : "Максимальный уровень"}
            </p>
          </div>
          <div className="card p-5">
            <p className="muted text-xs">Ранг в курсах</p>
            <p className="mt-1 text-2xl font-bold">{courses ? courses.rank.name : "—"}</p>
            <div className="mt-3">
              <Bar value={courses ? courses.rank.fraction : 0} />
            </div>
            <p className="muted mt-2 text-xs leading-5">
              {courses
                ? `${courses.xp} XP${courses.rank.next_name ? ` · до ${courses.rank.next_name}: ${courses.rank.next_at - courses.xp} XP` : ""}`
                : "Курсы недоступны"}
            </p>
          </div>
          <div className="card p-5">
            <p className="muted text-xs">Уроки</p>
            <p className="mt-1 text-2xl font-bold">
              {lessonsDone} <span className="muted text-base font-semibold">из {lessonsTotal}</span>
            </p>
            <div className="mt-3">
              <Bar value={lessonsTotal ? lessonsDone / lessonsTotal : 0} />
            </div>
            <p className="muted mt-2 truncate text-xs leading-5">
              {nextUp ? `Следующий: ${nextUp.lesson.title}` : "Все открытые уроки пройдены"}
            </p>
          </div>
        </section>

        {(plan || classes) && (
          <section className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
            {plan && (
              <div className="card flex min-w-0 flex-col p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="muted text-xs">Тариф</p>
                  <Link href="/pricing" className="link text-xs">
                    Все тарифы
                  </Link>
                </div>
                <p className="mt-1 text-xl font-bold">
                  {plan.plan_name}
                  {plan.source === "trial" && plan.until && (
                    <span className="badge b-blue ml-2 align-middle">
                      пробный до {new Date(plan.until).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
                    </span>
                  )}
                </p>
                {plan.unlimited ? (
                  <p className="muted mt-2 text-sm leading-6">ИИ-объяснения и репетитор без дневных лимитов.</p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2">
                    {Object.entries(plan.limits).map(([k, l]) => (
                      <li key={k}>
                        <div className="flex justify-between gap-3 text-sm">
                          <span>{k === "explain" ? "ИИ-объяснения сегодня" : "Сообщения репетитору сегодня"}</span>
                          <span className="muted text-xs">
                            {l.used} из {l.limit}
                          </span>
                        </div>
                        <div className="mt-1">
                          <Bar value={l.used / l.limit} className={l.used >= l.limit ? "bg-[#d64545]" : "bg-[#1d6ad2]"} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {classes && (
              <div className="card flex min-w-0 flex-col p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="muted text-xs">Мой класс</p>
                  <Link href="/teacher" className="link text-xs">
                    {classes.teaching.length ? "Кабинет преподавателя" : "Я преподаватель"}
                  </Link>
                </div>
                {classes.joined.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1">
                    {classes.joined.map((c) => (
                      <li key={c.id} className="text-sm">
                        <span className="font-bold">{c.name}</span>
                        <span className="muted"> · {c.teacher}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="muted mt-2 text-xs leading-5">
                  {classes.joined.length
                    ? "Преподаватель видит ваши уроки, кейсы и ответы на задания."
                    : "Введите код от преподавателя, чтобы он видел ваш прогресс."}
                </p>
                <form onSubmit={joinClass} className="mt-3 flex gap-2">
                  <input
                    className="input mono h-10 flex-1 uppercase"
                    placeholder="Код класса"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    maxLength={12}
                    aria-label="Код класса"
                  />
                  <button type="submit" disabled={joining || !code.trim()} className="btn btn-primary btn-sm">
                    {joining ? <span className="spinner" /> : "Вступить"}
                  </button>
                </form>
                {joinError && <p className="mt-2 text-xs text-[#c73a3a]">{joinError}</p>}
              </div>
            )}
          </section>
        )}

        {assignments.length > 0 && (
          <section className="card mt-4 p-5" aria-label="Задания от преподавателя">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold">Задания от преподавателя</h2>
              <span className="muted text-xs">
                выполнено {assignments.filter((a) => a.status === "done").length} из {assignments.length}
              </span>
            </div>
            <ul className="mt-3 divide-y divide-[#eef3f9]">
              {assignments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {a.kind === "case" ? "Кейс" : "Урок"}: {a.title}
                    </p>
                    <p className={`text-xs ${a.overdue ? "font-semibold text-[#c73a3a]" : "muted"}`}>
                      {a.class_name} · {a.overdue ? "срок прошёл" : dueLabel(a.due)}
                      {a.note ? ` · ${a.note}` : ""}
                    </p>
                  </div>
                  <span className={a.overdue ? "badge b-red" : STATUS[a.status].badge}>
                    {a.overdue ? "просрочено" : STATUS[a.status].label}
                  </span>
                  {a.status !== "done" && (
                    <button type="button" onClick={() => openAssignment(a, router)} className="btn btn-primary btn-sm">
                      {a.status === "started" ? "Продолжить" : "Начать"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {isEmpty && (
          <section className="science-panel mt-6 p-8 text-center">
            <h2 className="text-xl font-bold">Здесь появится ваш прогресс</h2>
            <p className="muted mx-auto mt-2 max-w-md text-sm leading-6">
              Пройдите первый урок или разберите кейс: баллы, темы и достижения будут считаться автоматически.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/courses" className="btn btn-primary">
                Начать первый урок
              </Link>
              <Link href="/cases" className="btn btn-ghost">
                Выбрать кейс
              </Link>
            </div>
          </section>
        )}

        {/* показатели */}
        <section className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            ["Анализов", totals.analyses, ""],
            ["Ответов на задания", totals.attempts, ""],
            ["Точность", totals.accuracy === null ? "—" : `${totals.accuracy}%`, ""],
            ["Дней подряд", totals.streak, `активных дней: ${totals.active_days}`],
          ].map(([label, value, hint]) => (
            <div key={label} className="card min-w-0 p-5">
              <p className="text-3xl font-bold text-[#1f64c4]">{value}</p>
              <p className="muted mt-1 text-sm">{label}</p>
              {hint && <p className="muted mt-0.5 text-xs">{hint}</p>}
            </div>
          ))}
        </section>

        {!isEmpty && (
        <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[1.2fr_1fr]">
          {/* темы */}
          <section className="card min-w-0 p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold">Успехи по темам</h2>
              {totals.attempts > 0 && (
                <span className="muted flex gap-3 text-xs">
                  <span><span className="text-[#16855a]">●</span> {totals.correct} верно</span>
                  <span><span className="text-[#e0a526]">●</span> {totals.partial} частично</span>
                  <span><span className="text-[#c73a3a]">●</span> {totals.wrong} неверно</span>
                </span>
              )}
            </div>
            {by_topic.length === 0 ? (
              <p className="muted mt-3 text-sm">Ответьте на задания, и здесь появится статистика по темам.</p>
            ) : (
              <ul className="mt-5 flex flex-col gap-4">
                {by_topic.map((t) => (
                  <li key={t.topic}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span>{t.topic}</span>
                      <span className="muted shrink-0 text-xs">
                        {t.accuracy}% · ответов: {t.attempts}
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <Bar value={Math.max(t.accuracy, 3) / 100} className={fillClass(t.accuracy)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {weak_topics.length > 0 && (
              <div className="mt-6 rounded-2xl border-l-4 border-[#e0a526] bg-[#fff7e6] p-4 text-sm">
                <p className="font-bold">Стоит повторить</p>
                <p className="mt-1 leading-6">{weak_topics.join(", ")}</p>
                <Link href="/agent" className="link mt-2 inline-block">
                  Попросить репетитора объяснить тему →
                </Link>
              </div>
            )}
          </section>

          {/* активность */}
          <section className="card flex min-w-0 flex-col p-6">
            <h2 className="text-lg font-bold">Активность за 7 дней</h2>
            <p className="muted mt-1 text-xs">Анализы и ответы на задания</p>
            <div className="mt-6 flex min-h-44 flex-1 items-end gap-3">
              {last7.map((d) => (
                <div key={d.date} className="flex h-full flex-1 flex-col items-center gap-2">
                  <span className="muted h-4 text-xs">{d.count > 0 ? d.count : ""}</span>
                  <div className="flex h-28 w-full flex-1 items-end lg:h-auto lg:min-h-28">
                    <div
                      className={`w-full rounded-t-lg ${d.count > 0 ? "bg-[#1d6ad2]" : "bg-[#dbe5f2]"}`}
                      style={{ height: `${d.count > 0 ? Math.max((d.count / maxDay) * 100, 8) : 4}%` }}
                    />
                  </div>
                  <span className="muted text-xs">{weekday(d.date)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        )}

        {/* достижения */}
        <section className="mt-8">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Достижения</h2>
            <span className="muted text-sm">
              {earned} из {achievements.length}
              {courses ? ` · бейджей курсов: ${courses.badges.filter((b) => b.earned).length}` : ""}
            </span>
          </div>
          <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...achievements, ...(courses ? courses.badges : [])].map((a) => (
              <div
                key={a.title}
                className={`flex gap-3 rounded-2xl border p-4 ${
                  a.earned ? "border-[#c6dbf5] bg-white" : "border-dashed border-[#c9d5e4] bg-[#f6f9fc]"
                }`}
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold ${
                    a.earned ? "bg-[#1d6ad2] text-white" : "bg-[#eef3f9] text-[#5a6b84]"
                  }`}
                  aria-hidden="true"
                >
                  {a.earned ? "★" : "☆"}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{a.title}</p>
                  <p className="muted mt-1 text-xs leading-5">{a.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* последние ответы */}
        {recent.length > 0 && (
        <section className="card mt-8 overflow-hidden">
          <div className="border-b border-[#dbe5f2] px-6 py-4">
            <h2 className="text-lg font-bold">Последние ответы</h2>
          </div>
          {recent.length === 0 ? (
            <p className="muted p-6 text-sm">Пока нет ответов.</p>
          ) : (
            <ul>
              {recent.map((r, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dbe5f2] px-6 py-3 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-6">{r.question}</p>
                    <p className="muted mt-0.5 text-xs">
                      {r.topic} · {formatDate(r.date)}
                    </p>
                  </div>
                  <span className={verdictBadge(r.verdict)}>{r.verdict}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}

        <p className="muted mt-6 text-xs leading-5">
          Ответы сохраняются только для расчёта прогресса. Баллы: верный ответ 1, частично верный 0.5,
          неверный 0. Дни считаются по времени UTC.
        </p>
      </div>
    </main>
  );
}
