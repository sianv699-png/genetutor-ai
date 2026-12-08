"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { PageLoader } from "@/components/PageState";
import AssignmentsPanel from "@/components/teacher/AssignmentsPanel";
import InviteDialog from "@/components/teacher/InviteDialog";
import LessonPlan from "@/components/teacher/LessonPlan";
import StudentDialog from "@/components/teacher/StudentDialog";
import { accClass, lastSeen } from "@/components/teacher/utils";

const SORTS = {
  name: ["По имени", (a, b) => a.name.localeCompare(b.name, "ru")],
  accuracy: ["По точности", (a, b) => (a.accuracy ?? -1) - (b.accuracy ?? -1)],
  progress: ["По урокам", (a, b) => b.lessons_passed - a.lessons_passed || b.xp - a.xp],
  activity: ["По активности", (a, b) => (b.last_active || "").localeCompare(a.last_active || "")],
};

function downloadCsv(cls) {
  const head = ["Ученик", "Email", "Уровень", "Уроков", "Кейсов", "XP", "Ответов", "Точность, %", "Просрочено заданий", "Последняя активность", "Слабые темы"];
  const rows = cls.students.map((s) => [
    s.name, s.email, s.level, s.lessons_passed, s.cases_passed, s.xp, s.attempts,
    s.accuracy ?? "", s.overdue, s.last_active ? s.last_active.slice(0, 10) : "", s.weak_topics.join("; "),
  ]);
  const csv = [head, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${cls.name}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Teacher() {
  const [classes, setClasses] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [name, setName] = useState("");
  const [sort, setSort] = useState("name");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [studentId, setStudentId] = useState(null);
  const [prefill, setPrefill] = useState(null);

  const currentId = useRef(null);

  // детали класса грузим при выборе вкладки (а не в эффекте): так нет лишних перерисовок
  const selectClass = useCallback((id) => {
    currentId.current = id;
    setSelected(id);
    setDetail(null);
    if (!id) return;
    apiFetch(`/api/classes/${id}`)
      .then((d) => {
        if (currentId.current === id) setDetail(d);
      })
      .catch((e) => e.status !== 401 && setError(e.message));
  }, []);

  // обновить данные текущего класса без мигания (после изменения заданий)
  const reloadDetail = useCallback(() => {
    const id = currentId.current;
    if (!id) return;
    apiFetch(`/api/classes/${id}`)
      .then((d) => currentId.current === id && setDetail(d))
      .catch((e) => e.status !== 401 && setError(e.message));
  }, []);

  function assignFromPlan(p) {
    setPrefill(p);
    document.getElementById("assignments")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  useEffect(() => {
    async function loadClasses() {
      try {
        const data = await apiFetch("/api/classes");
        setClasses(data.teaching);
        if (data.teaching.length) selectClass(data.teaching[0].id);
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      }
    }
    loadClasses();
  }, [selectClass]);

  const students = useMemo(() => {
    if (!detail) return [];
    return [...detail.students].sort(SORTS[sort][1]);
  }, [detail, sort]);

  async function createClass(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const c = await apiFetch("/api/classes", { method: "POST", body: { name } });
      setName("");
      setClasses((prev) => [...(prev || []), c]);
      selectClass(c.id);
    } catch (e2) {
      if (e2.status !== 401) setError(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeStudent(s) {
    if (!window.confirm(`Убрать ${s.name} из класса? Прогресс ученика сохранится.`)) return;
    try {
      await apiFetch(`/api/classes/${detail.id}/students/${s.id}`, { method: "DELETE" });
      setDetail((d) => ({ ...d, students: d.students.filter((x) => x.id !== s.id) }));
      setClasses((prev) => prev.map((c) => (c.id === detail.id ? { ...c, students: c.students - 1 } : c)));
    } catch (e) {
      if (e.status !== 401) setError(e.message);
    }
  }

  if (classes === null && !error) return <PageLoader />;

  const createForm = (
    <form onSubmit={createClass} className="flex w-full flex-col gap-3 sm:flex-row">
      <input
        className="input flex-1"
        placeholder="Например: Биология, 10 «Б»"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={100}
        aria-label="Название класса"
      />
      <button type="submit" disabled={busy || !name.trim()} className="btn btn-primary">
        {busy ? <span className="spinner" /> : "Создать класс"}
      </button>
    </form>
  );

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <span className="science-label">Кабинет преподавателя</span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Прогресс вашего класса</h1>
        <p className="muted mt-3 max-w-2xl leading-7">
          Создайте класс, раздайте ученикам код и смотрите, кто занимается, какие темы даются хуже и кому
          нужна помощь.
        </p>

        {error && <p className="alert-error mt-6">{error}</p>}

        {classes && classes.length === 0 ? (
          <section className="science-panel mt-8 p-8 sm:p-10">
            <h2 className="text-xl font-bold">Создайте первый класс</h2>
            <ol className="muted mt-3 flex flex-col gap-1 text-sm leading-6">
              <li>1. Назовите класс или группу.</li>
              <li>2. Покажите ученикам код: они вводят его в своём профиле.</li>
              <li>3. Здесь появятся их уроки, кейсы, точность ответов и слабые темы.</li>
            </ol>
            <div className="mt-6 max-w-xl">{createForm}</div>
          </section>
        ) : (
          classes && (
            <>
              <div className="mt-8 flex flex-wrap items-center gap-2">
                <div className="contents" role="tablist" aria-label="Классы">
                {classes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={selected === c.id}
                    onClick={() => selectClass(c.id)}
                    className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                      selected === c.id
                        ? "border-[#1d6ad2] bg-[#1d6ad2] text-white"
                        : "border-[#dbe5f2] bg-white text-[#34465f] hover:border-[#1d6ad2]"
                    }`}
                  >
                    {c.name}
                    <span className={`ml-2 text-xs ${selected === c.id ? "text-white/90" : "muted"}`}>{c.students}</span>
                  </button>
                ))}
                </div>
                <details className="relative">
                  <summary className="btn btn-ghost btn-sm cursor-pointer list-none">+ Новый класс</summary>
                  <div className="card absolute left-0 z-10 mt-2 w-[min(28rem,85vw)] p-4">{createForm}</div>
                </details>
              </div>

              {!detail ? (
                <div className="flex min-h-[30vh] items-center justify-center">
                  <span className="spinner" />
                </div>
              ) : (
                <>
                  <section className="mt-6 grid min-w-0 gap-4 lg:grid-cols-[1fr_2fr]">
                    <div className="card flex flex-col justify-between p-6">
                      <div>
                        <p className="muted text-xs">Код для учеников</p>
                        <p className="mono mt-2 text-4xl font-bold tracking-[0.2em] text-[#1d6ad2]">{detail.code}</p>
                        <p className="muted mt-2 text-xs leading-5">
                          Ученики сканируют QR-код или вводят код в профиле: «Мой класс».
                        </p>
                      </div>
                      <button type="button" onClick={() => setInviteOpen(true)} className="btn btn-primary btn-sm mt-4 self-start">
                        Пригласить учеников: QR и ссылка
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-2">
                      {[
                        ["Учеников", detail.summary.students],
                        ["Активны за неделю", detail.summary.active_week],
                        ["Средняя точность", detail.summary.avg_accuracy === null ? "—" : `${detail.summary.avg_accuracy}%`],
                        ["Пройдено уроков", detail.summary.lessons_passed],
                      ].map(([label, value]) => (
                        <div key={label} className="card min-w-0 p-5">
                          <p className="text-3xl font-bold text-[#1d6ad2]">{value}</p>
                          <p className="muted mt-1 text-sm">{label}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <LessonPlan key={detail.id} classId={detail.id} onAssign={assignFromPlan} />

                  <AssignmentsPanel
                    detail={detail}
                    prefill={prefill}
                    onPrefillUsed={() => setPrefill(null)}
                    onChanged={reloadDetail}
                  />

                  {detail.topics.length > 0 && (
                    <section className="card mt-6 p-6">
                      <div className="flex flex-wrap items-baseline justify-between gap-3">
                        <h2 className="text-lg font-bold">Темы класса</h2>
                        <span className="muted text-xs">Точность ответов всех учеников, от слабых к сильным</span>
                      </div>
                      <div className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">
                        {detail.topics.map((t) => (
                          <div key={t.topic}>
                            <div className="flex justify-between gap-3 text-sm">
                              <span>{t.topic}</span>
                              <span className="muted text-xs">
                                {t.accuracy}% · ответов: {t.attempts}
                              </span>
                            </div>
                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#dbe5f2]">
                              <div className={`h-2 rounded-full ${accClass(t.accuracy)}`} style={{ width: `${Math.max(t.accuracy, 3)}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      {detail.weak_topics.length > 0 && (
                        <p className="mt-5 rounded-2xl border-l-4 border-[#e0a526] bg-[#fff7e6] p-4 text-sm leading-6">
                          <b>Стоит разобрать на уроке:</b> {detail.weak_topics.map((t) => t.topic).join(", ")}.
                        </p>
                      )}
                    </section>
                  )}

                  <section className="card mt-6 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dbe5f2] px-6 py-4">
                      <h2 className="text-lg font-bold">Ученики</h2>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={sort}
                          onChange={(e) => setSort(e.target.value)}
                          className="h-9 rounded-full border border-[#dbe5f2] bg-white px-3 text-sm text-[#14233b] focus:border-[#1d6ad2] focus:outline-none"
                          aria-label="Сортировка"
                        >
                          {Object.entries(SORTS).map(([k, [label]]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => downloadCsv(detail)}
                          disabled={!students.length}
                          className="btn btn-ghost btn-sm"
                        >
                          Скачать CSV
                        </button>
                      </div>
                    </div>

                    {students.length === 0 ? (
                      <p className="muted p-6 text-sm leading-6">
                        Пока никто не присоединился. Покажите ученикам код <b className="mono">{detail.code}</b>.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[820px] text-left text-sm">
                          <thead className="bg-[#f8fbfe] text-xs text-[#5b6b82]">
                            <tr>
                              <th className="px-6 py-3 font-semibold">Ученик</th>
                              <th className="px-3 py-3 font-semibold">Уровень</th>
                              <th className="px-3 py-3 font-semibold">Уроки · кейсы</th>
                              <th className="px-3 py-3 font-semibold">Точность</th>
                              <th className="px-3 py-3 font-semibold">Слабые темы</th>
                              <th className="px-3 py-3 font-semibold">Был(а)</th>
                              <th className="px-3 py-3" />
                            </tr>
                          </thead>
                          <tbody>
                            {students.map((s) => (
                              <tr key={s.id} className="border-t border-[#eef3f9] align-top">
                                <td className="px-6 py-3">
                                  <button
                                    type="button"
                                    onClick={() => setStudentId(s.id)}
                                    className="text-left font-semibold text-[#14233b] underline-offset-2 hover:text-[#1d6ad2] hover:underline"
                                  >
                                    {s.name}
                                  </button>
                                  <p className="muted text-xs">{s.email}</p>
                                  {s.overdue > 0 && (
                                    <span className="badge b-red mt-1">просрочено заданий: {s.overdue}</span>
                                  )}
                                </td>
                                <td className="px-3 py-3">
                                  <p>{s.level}</p>
                                  <p className="muted text-xs">
                                    {s.rank} · {s.xp} XP
                                  </p>
                                </td>
                                <td className="px-3 py-3">
                                  {s.lessons_passed} · {s.cases_passed}
                                </td>
                                <td className="px-3 py-3">
                                  {s.accuracy === null ? (
                                    <span className="muted">—</span>
                                  ) : (
                                    <div className="w-24">
                                      <span className="font-semibold">{s.accuracy}%</span>
                                      <span className="muted text-xs"> · {s.attempts}</span>
                                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#dbe5f2]">
                                        <div className={`h-1.5 rounded-full ${accClass(s.accuracy)}`} style={{ width: `${s.accuracy}%` }} />
                                      </div>
                                    </div>
                                  )}
                                </td>
                                <td className="max-w-[14rem] px-3 py-3 text-xs leading-5">
                                  {s.weak_topics.length ? s.weak_topics.join(", ") : <span className="muted">—</span>}
                                </td>
                                <td className="whitespace-nowrap px-3 py-3">
                                  <span className={s.active_week ? "" : "font-semibold text-[#c73a3a]"}>{lastSeen(s.last_active)}</span>
                                </td>
                                <td className="px-3 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => removeStudent(s)}
                                    className="text-xs text-[#5a6b84] hover:text-[#c73a3a]"
                                    aria-label={`Убрать ${s.name} из класса`}
                                  >
                                    Убрать
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                  <p className="muted mt-4 text-xs leading-5">
                    Красным отмечены ученики, которые не занимались больше недели. Ученики класса получают доступ
                    уровня «Студент» на время пилота.
                  </p>
                </>
              )}
            </>
          )
        )}

        {detail && (
          <>
            <InviteDialog open={inviteOpen} onClose={() => setInviteOpen(false)} cls={detail} />
            <StudentDialog classId={detail.id} studentId={studentId} onClose={() => setStudentId(null)} />
          </>
        )}

        <p className="mt-10 text-sm">
          <Link href="/pricing" className="link">
            Условия для школ и вузов →
          </Link>
        </p>
      </div>
    </main>
  );
}
