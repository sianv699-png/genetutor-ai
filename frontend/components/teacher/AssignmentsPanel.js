"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { CASES, TIER_INFO } from "@/lib/cases";
import { STATUS, dueLabel } from "./utils";

function inDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function AssignmentForm({ classId, prefill, onDone, onCancel }) {
  const [kind, setKind] = useState(prefill?.kind || "case");
  const [target, setTarget] = useState(prefill?.target_id || "");
  const [due, setDue] = useState(inDays(7));
  const [note, setNote] = useState("");
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function chooseKind(k) {
    setKind(k);
    setTarget("");
    if (k === "lesson" && !lessons) {
      try {
        const catalog = await apiFetch("/api/courses");
        setLessons(
          catalog.levels.flatMap((lv) =>
            lv.courses.map((c) => ({
              group: `Уровень ${lv.level}. ${c.title}`,
              items: c.lessons.filter((l) => l.status === "ready").map((l) => ({ id: `${c.id}/${l.id}`, title: l.title })),
            }))
          )
        );
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      }
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!target) {
      setError(kind === "case" ? "Выберите кейс" : "Выберите урок");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/classes/${classId}/assignments`, {
        method: "POST",
        body: { kind, target_id: target, due_date: due, note },
      });
      onDone();
    } catch (e2) {
      if (e2.status !== 401) setError(e2.message);
    } finally {
      setBusy(false);
    }
  }

  const caseGroups = [1, 2, 3, 4].map((t) => ({
    group: `Уровень ${t}. ${TIER_INFO[t].name}`,
    items: CASES.filter((c) => c.tier === t).map((c) => ({ id: c.id, title: c.title })),
  }));
  const groups = kind === "case" ? caseGroups : lessons || [];

  return (
    <form onSubmit={submit} className="rounded-2xl border border-[#c6dbf5] bg-[#f6f9fe] p-5">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Тип задания">
        {[
          ["case", "Кейс"],
          ["lesson", "Урок"],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => chooseKind(k)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${
              kind === k ? "border-[#1d6ad2] bg-[#1d6ad2] text-white" : "border-[#dbe5f2] bg-white text-[#34465f]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_11rem]">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="label">{kind === "case" ? "Кейс" : "Урок"}</span>
          <select className="input" value={target} onChange={(e) => setTarget(e.target.value)} disabled={kind === "lesson" && !lessons}>
            <option value="">{kind === "lesson" && !lessons ? "Загрузка уроков..." : "Выберите..."}</option>
            {groups.map((g) => (
              <optgroup key={g.group} label={g.group}>
                {g.items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Срок</span>
          <input type="date" className="input" value={due} min={inDays(0)} onChange={(e) => setDue(e.target.value)} />
        </label>
      </div>
      <label className="mt-4 flex flex-col gap-1.5">
        <span className="label">Комментарий для учеников (необязательно)</span>
        <input
          className="input"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Например: обратите внимание на свойства аминокислот"
        />
      </label>
      {error && <p className="alert-error mt-4">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? <span className="spinner" /> : "Задать классу"}
        </button>
        <button type="button" onClick={onCancel} className="btn btn-ghost">
          Отмена
        </button>
      </div>
    </form>
  );
}

function AssignmentCard({ a, students, onDelete }) {
  const [open, setOpen] = useState(false);
  const total = a.done + a.started + a.todo;
  const share = total ? a.done / total : 0;
  const byStatus = { done: [], started: [], todo: [] };
  for (const s of students) {
    const st = a.students[s.id];
    if (st) byStatus[st].push(s.name);
  }

  return (
    <li className="rounded-2xl border border-[#dbe5f2] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge b-lav">{a.kind === "case" ? "Кейс" : "Урок"}</span>
            <span className={`text-xs font-semibold ${a.overdue ? "text-[#c73a3a]" : "muted"}`}>{dueLabel(a.due)}</span>
          </div>
          <p className="mt-2 font-bold">{a.title}</p>
          {a.note && <p className="muted mt-1 text-sm leading-6">{a.note}</p>}
        </div>
        <button
          type="button"
          onClick={() => onDelete(a)}
          className="text-xs text-[#5a6b84] hover:text-[#c73a3a]"
          aria-label={`Удалить задание «${a.title}»`}
        >
          Удалить
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#dbe5f2]" aria-hidden="true">
          <div className="h-2 rounded-full bg-[#1f9d6b]" style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
        <span className="text-sm font-semibold">
          {a.done} из {total}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {a.started > 0 && <span className="badge b-amber">начали: {a.started}</span>}
        {a.todo > 0 && <span className="badge">не начали: {a.todo}</span>}
        {a.overdue > 0 && <span className="badge b-red">просрочили: {a.overdue}</span>}
        <button type="button" onClick={() => setOpen((v) => !v)} className="link ml-auto" aria-expanded={open}>
          {open ? "Скрыть учеников" : "Кто выполнил"}
        </button>
      </div>
      {open && (
        <div className="mt-4 grid gap-3 border-t border-[#eef3f9] pt-4 sm:grid-cols-3">
          {["done", "started", "todo"].map((st) => (
            <div key={st}>
              <p className="text-xs font-bold">
                <span className={STATUS[st].badge}>{STATUS[st].label}</span>
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {byStatus[st].length ? byStatus[st].map((n) => <li key={n}>{n}</li>) : <li className="muted">—</li>}
              </ul>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

export default function AssignmentsPanel({ detail, prefill, onPrefillUsed, onChanged }) {
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState("");
  const showForm = formOpen || Boolean(prefill);

  function closeForm() {
    setFormOpen(false);
    onPrefillUsed?.();
  }

  async function remove(a) {
    if (!window.confirm(`Удалить задание «${a.title}»? Прогресс учеников сохранится.`)) return;
    try {
      await apiFetch(`/api/classes/${detail.id}/assignments/${a.id}`, { method: "DELETE" });
      onChanged();
    } catch (e) {
      if (e.status !== 401) setError(e.message);
    }
  }

  return (
    <section className="card mt-6 p-6" id="assignments">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Задания</h2>
          <p className="muted mt-0.5 text-xs">Выполнение считается автоматически: кейс — от 3 баллов, урок — пройденный квиз</p>
        </div>
        {!showForm && (
          <button type="button" onClick={() => setFormOpen(true)} className="btn btn-primary btn-sm">
            + Новое задание
          </button>
        )}
      </div>

      {showForm && (
        <div className="mt-5">
          <AssignmentForm
            key={prefill ? prefill.target_id : "new"}
            classId={detail.id}
            prefill={prefill}
            onCancel={closeForm}
            onDone={() => {
              closeForm();
              onChanged();
            }}
          />
        </div>
      )}
      {error && <p className="alert-error mt-4">{error}</p>}

      {detail.assignments.length === 0 ? (
        !showForm && (
          <p className="muted mt-4 text-sm leading-6">
            Заданий пока нет. Задайте классу кейс или урок со сроком — здесь будет видно, кто выполнил.
          </p>
        )
      ) : (
        <ul className="mt-5 grid gap-4 lg:grid-cols-2">
          {[...detail.assignments].reverse().map((a) => (
            <AssignmentCard key={a.id} a={a} students={detail.students} onDelete={remove} />
          ))}
        </ul>
      )}
    </section>
  );
}
