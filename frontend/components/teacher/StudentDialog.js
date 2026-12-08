"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { verdictBadge } from "@/lib/ui";
import Dialog from "./Dialog";
import { STATUS, accClass, dueLabel } from "./utils";

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

// Карточка ученика: темы, последние ответы, уроки, кейсы и задания
export default function StudentDialog({ classId, studentId, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    apiFetch(`/api/classes/${classId}/students/${studentId}`)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && e.status !== 401 && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [classId, studentId]);

  // данные прошлого ученика не показываем, пока грузится новый
  const current = data && data.id === studentId ? data : null;

  return (
    <Dialog open={Boolean(studentId)} onClose={onClose} title={current ? current.name : "Ученик"} wide>
      {error ? (
        <p className="alert-error">{error}</p>
      ) : !current ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <span className="spinner" role="status" aria-label="Загрузка" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <p className="muted -mt-2 text-sm">
            {current.email} · в классе с {formatDate(current.joined)} · уровень «{current.level.name}»
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Точность", current.totals.accuracy === null ? "—" : `${current.totals.accuracy}%`],
              ["Ответов", current.totals.attempts],
              ["Анализов", current.totals.analyses],
              ["Дней подряд", current.totals.streak],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-[#dbe5f2] p-4">
                <p className="text-2xl font-bold text-[#1d6ad2]">{value}</p>
                <p className="muted text-xs">{label}</p>
              </div>
            ))}
          </div>

          {current.assignments.length > 0 && (
            <div>
              <h3 className="font-bold">Задания</h3>
              <ul className="mt-2 flex flex-col gap-2">
                {current.assignments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      {a.title} <span className={`text-xs ${a.overdue ? "font-semibold text-[#c73a3a]" : "muted"}`}>· {dueLabel(a.due)}</span>
                    </span>
                    <span className={a.overdue ? "badge b-red" : STATUS[a.status].badge}>
                      {a.overdue ? "просрочено" : STATUS[a.status].label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-bold">Темы</h3>
              {current.by_topic.length === 0 ? (
                <p className="muted mt-2 text-sm">Ещё не отвечал на задания.</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-3">
                  {current.by_topic.map((t) => (
                    <li key={t.topic}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span>{t.topic}</span>
                        <span className="muted text-xs">
                          {t.accuracy}% · {t.attempts}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#dbe5f2]">
                        <div className={`h-1.5 rounded-full ${accClass(t.accuracy)}`} style={{ width: `${Math.max(t.accuracy, 3)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="font-bold">Уроки и кейсы</h3>
              <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                {current.lessons.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{l.title}</span>
                    <span className={`shrink-0 text-xs ${l.passed ? "text-[#16855a]" : "muted"}`}>{l.score}</span>
                  </li>
                ))}
                {current.cases.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">Кейс: {c.title}</span>
                    <span className={`shrink-0 text-xs ${c.passed ? "text-[#16855a]" : "muted"}`}>{c.points} из 5</span>
                  </li>
                ))}
                {current.lessons.length + current.cases.length === 0 && <li className="muted">Пока ничего не пройдено.</li>}
              </ul>
            </div>
          </div>

          <div>
            <h3 className="font-bold">Последние ответы</h3>
            {current.answers.length === 0 ? (
              <p className="muted mt-2 text-sm">Ответов пока нет.</p>
            ) : (
              <ul className="mt-2 divide-y divide-[#eef3f9]">
                {current.answers.map((a, i) => (
                  <li key={i} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="leading-6">{a.question}</p>
                      <p className="muted mt-0.5 leading-6">Ответ: «{a.answer}»</p>
                      <p className="muted text-xs">
                        {a.topic} · {formatDate(a.date)}
                      </p>
                    </div>
                    <span className={verdictBadge(a.verdict)}>{a.verdict}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
