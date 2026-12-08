"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { PageError, PageLoader } from "@/components/PageState";

const TOOL_LABELS = {
  analyze_dna: "Анализ ДНК",
  compare_sequences: "Сравнение последовательностей",
  codon_lookup: "Таблица кодонов",
  get_my_recent_analyses: "История анализов",
  predict_missense_impact: "Нейросеть",
};

const SUGGESTIONS = [
  ["Найти мутацию", "Сравни ATGGTGCACCTGACTCCTGAGGAGAAG и ATGGTGCACCTGACTCCTGTGGAGAAG. Что это за мутация?"],
  ["Кодоны", "Какую аминокислоту кодирует GAG, а какую GTG?"],
  ["Мои анализы", "Покажи мои последние анализы"],
  ["Объяснить тему", "Объясни, чем миссенс-мутация отличается от нонсенс"],
];

export default function Agent() {
  const [user, setUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [limited, setLimited] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    async function checkUser() {
      try {
        setUser(await apiFetch("/api/me"));
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      }
    }
    checkUser();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, loading]);

  async function send(text) {
    const message = (text ?? input).trim();
    if (!message || loading) return;
    setError("");
    setLimited(false);
    setInput("");
    const history = messages.map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { role: "user", text: message }]);
    setLoading(true);
    try {
      const data = await apiFetch("/api/agent", { method: "POST", body: { message, history } });
      setMessages((prev) => [
        ...prev,
        { role: "model", text: data.reply, tools: data.tools_used || [], offline: Boolean(data.offline) },
      ]);
    } catch (e) {
      setLimited(e.status === 429);
      if (e.status !== 401) setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  if (!user) {
    return error ? <PageError message={error} /> : <PageLoader />;
  }

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="science-label">ИИ-репетитор</span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Спросите про генетику</h1>
            <p className="muted mt-3 max-w-2xl leading-7">
              Репетитор сам вызывает инструменты анализа и нейросеть, поэтому числа в ответах посчитаны
              кодом, а не придуманы.
            </p>
          </div>
          {messages.length > 0 && (
            <button type="button" onClick={() => setMessages([])} className="btn btn-ghost btn-sm">
              Новый диалог
            </button>
          )}
        </div>

        <section className="card mt-8 flex min-h-[32rem] min-w-0 flex-col overflow-hidden">
          <div className="flex min-w-0 flex-1 flex-col gap-5 p-5 sm:p-6">
            {messages.length === 0 && (
              <div className="my-auto py-4">
                <p className="text-center font-semibold">С чего начать?</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {SUGGESTIONS.map(([title, s]) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-2xl border border-[#dbe5f2] bg-white p-4 text-left transition-colors hover:border-[#1d6ad2] hover:bg-[#f4f8fc]"
                    >
                      <span className="text-sm font-bold text-[#1f64c4]">{title}</span>
                      <span className="mt-1 block break-words text-sm leading-6 text-[#34465f]">{s}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex min-w-0 gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                {m.role !== "user" && (
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#1d6ad2] text-xs font-bold text-white" aria-hidden="true">
                    ИИ
                  </span>
                )}
                <div className={`flex min-w-0 max-w-[85%] flex-col gap-2 ${m.role === "user" ? "items-end" : "items-start"}`}>
                  <div
                    className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-[15px] leading-7 ${
                      m.role === "user"
                        ? "rounded-br-md bg-[#14233b] text-white"
                        : "rounded-bl-md bg-[#eef3f9] text-[#14233b]"
                    }`}
                  >
                    {m.text}
                  </div>
                  {(m.offline || (m.tools && m.tools.length > 0)) && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.offline && <span className="badge b-amber">Резервный режим</span>}
                      {[...new Set(m.tools || [])].map((t) => (
                        <span key={t} className="badge b-lav">
                          {TOOL_LABELS[t] || t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#1d6ad2] text-xs font-bold text-white" aria-hidden="true">
                  ИИ
                </span>
                <span className="muted flex items-center gap-2 rounded-2xl bg-[#eef3f9] px-4 py-3 text-sm">
                  <span className="spinner" /> Считаю и думаю...
                </span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="alert-error mx-5 mb-3">
              <p>{error}</p>
              {limited && (
                <Link href="/pricing" className="link mt-2 inline-block font-semibold">
                  Посмотреть тарифы →
                </Link>
              )}
            </div>
          )}

          <div className="flex gap-3 border-t border-[#dbe5f2] bg-[#f8fbfe] p-4">
            <textarea
              className="input h-14 flex-1 resize-none text-sm"
              placeholder="Напишите вопрос или вставьте последовательность (Enter — отправить, Shift+Enter — новая строка)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Сообщение"
            />
            <button type="button" onClick={() => send()} disabled={loading || !input.trim()} className="btn btn-primary self-stretch">
              Отправить
            </button>
          </div>
        </section>

        <p className="muted mt-4 text-xs leading-5">
          Ответы сгенерированы ИИ и могут содержать неточности. Если ИИ недоступен, репетитор отвечает в
          резервном режиме по расчётам. Информация учебная и не является медицинской.
        </p>
      </div>
    </main>
  );
}
