"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { PageError, PageLoader } from "@/components/PageState";

function ProgressBar({ fraction }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#dbe5f2]" aria-hidden="true">
      <div className="h-2 rounded-full bg-[#1d6ad2]" style={{ width: `${Math.round(fraction * 100)}%` }} />
    </div>
  );
}

function LessonRow({ courseId, lesson, unlocked }) {
  const icon = lesson.passed ? "✓" : lesson.status === "draft" ? "…" : "○";
  const iconClass = lesson.passed ? "text-[#1f7a4d]" : "muted";
  const content = (
    <>
      <span className={`mono w-5 shrink-0 text-center font-bold ${iconClass}`} aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-semibold">{lesson.title}</span>
        {lesson.status === "draft" && <span className="muted ml-2 text-xs">готовится</span>}
      </span>
      {lesson.minutes && <span className="muted shrink-0 text-xs">{lesson.minutes} мин</span>}
      {lesson.passed && (
        <span className="muted shrink-0 text-xs">
          {lesson.best_correct}/{lesson.total}
        </span>
      )}
    </>
  );
  const base = "flex min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-sm";
  if (!unlocked || lesson.status === "draft") {
    return <li className={`${base} text-[#5a6b84]`}>{content}</li>;
  }
  return (
    <li>
      <Link href={`/courses/${courseId}/${lesson.id}`} className={`${base} hover:bg-[#2B2D42]/5`}>
        {content}
      </Link>
    </li>
  );
}

export default function Courses() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        setData(await apiFetch("/api/courses"));
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      }
    }
    load();
  }, []);

  // переход из меню вида /courses#level-3: прокручиваем к уровню, когда курсы загрузились
  useEffect(() => {
    if (!data || !window.location.hash) return;
    const el = document.getElementById(window.location.hash.slice(1));
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [data]);

  if (error) return <PageError message={error} />;
  if (!data) return <PageLoader />;

  const { rank } = data;

  // первый непройденный урок в открытых уровнях — для кнопки «Продолжить»
  let nextUp = null;
  for (const level of data.levels) {
    if (!level.unlocked) continue;
    for (const course of level.courses) {
      const lesson = course.lessons.find((l) => l.status === "ready" && !l.passed);
      if (lesson) {
        nextUp = { course, lesson, level };
        break;
      }
    }
    if (nextUp) break;
  }
  const started = data.levels.some((lv) => lv.courses.some((c) => c.lessons.some((l) => l.passed)));

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto w-full max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <span className="science-label">Курсы</span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">Учебный путь</h1>
        <p className="muted mt-4 max-w-2xl leading-7">
          Четыре уровня: от основ ДНК до анализа настоящих генетических вариантов. Каждый урок —
          теория, квиз и практика в лаборатории GeneTutor. Чтобы открыть следующий уровень, пройдите
          курс текущего или кейсы этого уровня.
        </p>

        {/* продолжить обучение */}
        {nextUp ? (
          <Link
            href={`/courses/${nextUp.course.id}/${nextUp.lesson.id}`}
            className="mt-8 flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#1d6ad2] p-5 text-white transition-colors hover:bg-[#1f64c4] sm:p-6"
          >
            <div className="min-w-0">
              <p className="text-sm text-white/90">
                {started ? "Продолжить обучение" : "Начните с первого урока"} · Уровень {nextUp.level.level},{" "}
                {nextUp.course.title}
              </p>
              <p className="mt-1 text-xl font-bold sm:text-2xl">{nextUp.lesson.title}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-5 py-2 text-sm font-bold text-[#1f64c4]">
              {started ? "Продолжить" : "Начать"} · {nextUp.lesson.minutes} мин →
            </span>
          </Link>
        ) : (
          <p className="card mt-8 p-5 font-semibold">Все открытые уроки пройдены. Отличная работа!</p>
        )}

        {/* XP, ранг и бейджи */}
        <section className="card mt-8 min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="label">Ранг</p>
              <p className="mt-1 text-2xl font-bold">{rank.name}</p>
            </div>
            <p className="text-right">
              <span className="text-2xl font-bold">{data.xp}</span>
              <span className="muted ml-1 text-sm">XP</span>
            </p>
          </div>
          <div className="mt-4">
            <ProgressBar fraction={rank.fraction} />
            <p className="muted mt-2 text-xs">
              {rank.next_name
                ? `До ранга ${rank.next_name}: ${rank.next_at - data.xp} XP`
                : "Максимальный ранг"}
            </p>
          </div>
          <ul className="mt-5 flex flex-wrap gap-2">
            {data.badges.map((b) => (
              <li
                key={b.id}
                title={b.description}
                className={`badge ${b.earned ? "b-lav" : "border border-dashed border-[#c9d5e4] bg-[#f6f9fc] text-[#5a6b84]"}`}
              >
                {b.earned ? "★ " : "☆ "}
                {b.title}
              </li>
            ))}
          </ul>
        </section>

        {/* быстрый переход по уровням */}
        <nav className="mt-8 flex flex-wrap gap-2" aria-label="Уровни">
          {data.levels.map((lv) => {
            const ready = lv.courses.flatMap((c) => c.lessons.filter((l) => l.status === "ready"));
            const done = ready.filter((l) => l.passed).length;
            return (
              <a
                key={lv.level}
                href={`#level-${lv.level}`}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                  lv.unlocked
                    ? "border-[#dbe5f2] bg-white hover:border-[#1d6ad2] hover:text-[#1d6ad2]"
                    : "border-transparent bg-[#eaf1f9] text-[#5a6b84]"
                }`}
              >
                {lv.unlocked ? "" : "🔒 "}
                {lv.level}. {lv.name}
                <span className="ml-2 text-xs font-normal text-[#5a6b84]">
                  {done}/{ready.length}
                </span>
              </a>
            );
          })}
        </nav>

        {/* уровни и курсы */}
        <div className="mt-8 flex flex-col gap-8">
          {data.levels.map((level) => (
            <section key={level.level} id={`level-${level.level}`} className="min-w-0 scroll-mt-28">
              <div className="flex flex-wrap items-center gap-3">
                <span className="science-label">
                  Уровень {level.level} / {level.name}
                </span>
                {!level.unlocked && <span className="muted text-xs">🔒 закрыт</span>}
              </div>

              {level.courses.map((course) => (
                <article
                  key={course.id}
                  className={`card mt-3 min-w-0 p-5 sm:p-6 ${level.unlocked ? "" : "border-dashed! bg-[#f6f9fc]!"}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold sm:text-2xl">{course.title}</h2>
                      <p className="muted mt-1 text-xs">{course.audience}</p>
                    </div>
                    {course.completed && <span className="badge b-lav">Курс пройден</span>}
                  </div>
                  <p className="mt-3 text-sm leading-6">{course.description}</p>
                  {(() => {
                    const ready = course.lessons.filter((l) => l.status === "ready");
                    const done = ready.filter((l) => l.passed).length;
                    return (
                      <div className="mt-4 flex items-center gap-3">
                        <div className="flex-1">
                          <ProgressBar fraction={ready.length ? done / ready.length : 0} />
                        </div>
                        <span className="muted shrink-0 text-xs">
                          Пройдено {done} из {ready.length}
                        </span>
                      </div>
                    );
                  })()}
                  <ul className="mt-4 flex flex-col gap-1">
                    {course.lessons.map((lesson) => (
                      <LessonRow
                        key={lesson.id}
                        courseId={course.id}
                        lesson={lesson}
                        unlocked={level.unlocked}
                      />
                    ))}
                  </ul>
                  {!level.unlocked && (
                    <p className="muted mt-3 text-xs">
                      Откроется после курса предыдущего уровня или кейсов уровня «{level.name}».
                    </p>
                  )}
                </article>
              ))}
            </section>
          ))}
        </div>

        {/* дорожная карта */}
        {data.roadmap.length > 0 && (
          <section className="mt-14 min-w-0">
            <span className="science-label">В планах</span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Что появится дальше</h2>
            <ul className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.roadmap.map((item) => (
                <li key={item.title} className="card min-w-0 border-dashed! bg-[#f6f9fc]! p-4">
                  <p className="muted text-[11px]">{item.kind === "course" ? "Курс" : "Функция"}</p>
                  <p className="mt-1 font-semibold">{item.title}</p>
                  <p className="muted mt-1 text-xs leading-5">
                    {item.audience}
                    {item.note ? `. ${item.note}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
