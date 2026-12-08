"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";

// ИИ-план урока по слабым темам и ошибкам класса
export default function LessonPlan({ classId, onAssign }) {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState({});

  async function make() {
    setLoading(true);
    setError("");
    setShown({});
    try {
      setPlan(await apiFetch(`/api/classes/${classId}/plan`, { method: "POST" }));
    } catch (e) {
      if (e.status !== 401) setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="science-panel mt-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-lg font-bold">Что разобрать на уроке</h2>
          <p className="muted mt-1 text-sm leading-6">
            ИИ смотрит на слабые темы и типичные ошибки класса и предлагает план на 20 минут: что объяснить,
            вопросы для разминки и какой кейс задать. Имена учеников ИИ не получает.
          </p>
        </div>
        <button type="button" onClick={make} disabled={loading} className="btn btn-primary">
          {loading ? (
            <>
              <span className="spinner" /> Составляю план...
            </>
          ) : plan ? (
            "Обновить план"
          ) : (
            "Составить план урока"
          )}
        </button>
      </div>

      {error && <p className="alert-error mt-4">{error}</p>}

      {plan && (
        <div className="mt-6 flex flex-col gap-5">
          {plan.offline && (
            <p className="rounded-2xl border-l-4 border-[#e0a526] bg-[#fff7e6] p-3 text-sm">
              <span className="badge b-amber mr-2">Резервный режим</span>
              ИИ сейчас недоступен, план составлен автоматически по данным класса.
            </p>
          )}
          <p className="leading-7">{plan.summary}</p>

          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <div className="card p-5">
              <p className="text-sm font-bold">1. Объяснить</p>
              <ol className="mt-3 flex flex-col gap-4">
                {plan.focus.map((f) => (
                  <li key={f.topic}>
                    <p className="font-semibold">
                      {f.topic} <span className="muted text-xs font-normal">· {f.why}</span>
                    </p>
                    <p className="mt-1 text-sm leading-6">{f.explain}</p>
                  </li>
                ))}
              </ol>
              {plan.mistakes?.length > 0 && (
                <div className="mt-5 border-t border-[#eef3f9] pt-4">
                  <p className="text-xs font-bold">Типичные ошибки класса</p>
                  <ul className="mt-2 flex flex-col gap-2 text-sm">
                    {plan.mistakes.map((m, i) => (
                      <li key={i} className="leading-6">
                        <span className="muted">{m.question}</span>
                        <br />
                        Ответ ученика: «{m.answer}» <span className="badge b-red ml-1">{m.verdict}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="card p-5">
                <p className="text-sm font-bold">2. Разминка в начале урока</p>
                <ol className="mt-3 flex flex-col gap-3">
                  {plan.warmup.map((w, i) => (
                    <li key={i} className="text-sm leading-6">
                      <p>
                        {i + 1}. {w.question}
                      </p>
                      {shown[i] ? (
                        <p className="mt-1 rounded-xl bg-[#eef3f9] px-3 py-2">{w.answer}</p>
                      ) : (
                        <button type="button" className="link text-xs" onClick={() => setShown((s) => ({ ...s, [i]: true }))}>
                          Показать ответ
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="card p-5">
                <p className="text-sm font-bold">3. Задать после урока</p>
                <p className="mt-2 font-semibold">{plan.assign.title}</p>
                <p className="muted mt-1 text-sm leading-6">{plan.assign.reason}</p>
                <button
                  type="button"
                  onClick={() => onAssign({ kind: "case", target_id: plan.assign.case_id })}
                  className="btn btn-primary btn-sm mt-3"
                >
                  Задать классу
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
