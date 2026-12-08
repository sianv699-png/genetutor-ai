"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { PageError, PageLoader } from "@/components/PageState";
import { CASES, TIER_INFO } from "@/lib/cases";
import { openAssignment } from "@/lib/assignments";
import { dueLabel } from "@/components/teacher/utils";

const EFFECT_BADGE = {
  миссенс: "badge b-amber",
  синонимичная: "badge b-blue",
  нонсенс: "badge b-red",
};

const STATUS_FILTERS = [
  ["all", "Все"],
  ["todo", "Не пройдены"],
  ["done", "Пройдены"],
];

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

function CaseCard({ c, points, passPoints, maxPoints, unlocked, onOpen, assignment }) {
  const [open, setOpen] = useState(false);
  const done = points >= passPoints;
  return (
    <article className={`card flex min-w-0 flex-col p-5 ${unlocked ? "" : "border-dashed! bg-[#f6f9fc]!"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={EFFECT_BADGE[c.effect] || "badge"}>{c.effect}</span>
        <span className="badge">{c.gene}</span>
        {done && <span className="badge b-green">Пройден</span>}
        {!unlocked && <span className="badge">🔒 закрыт</span>}
        {assignment && !done && (
          <span className={assignment.overdue ? "badge b-red" : "badge b-blue"}>
            Задано · {dueLabel(assignment.due)}
          </span>
        )}
      </div>
      <h3 className="mt-3 text-lg font-bold leading-snug">{c.title}</h3>
      <p className="muted mt-1 text-xs">
        Уровень {c.tier} · {TIER_INFO[c.tier].name}
      </p>
      <p className="mt-3 text-sm leading-6">{c.summary}</p>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="link mt-3 self-start text-sm"
      >
        {open ? "Скрыть подробности" : "Подробнее и подсказки"}
      </button>
      {open && (
        <div className="mt-3 flex flex-col gap-3">
          <p className="muted text-sm leading-6">{c.details}</p>
          <div className="tint p-4">
            <p className="text-xs font-semibold">На что обратить внимание</p>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm leading-6">
              {c.hints.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="mt-auto pt-5">
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#dbe5f2]" aria-hidden="true">
            <div
              className={`h-2 rounded-full ${done ? "bg-[#1f9d6b]" : "bg-[#1d6ad2]"}`}
              style={{ width: `${Math.min(points / maxPoints, 1) * 100}%` }}
            />
          </div>
          <span className="muted shrink-0 text-xs">
            {points} из {maxPoints} баллов
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpen(c)}
          disabled={!unlocked}
          className="btn btn-primary btn-sm mt-4 w-full justify-center disabled:opacity-50"
        >
          {unlocked ? (points > 0 ? "Продолжить в анализе" : "Открыть в анализе") : "Откроется позже"}
        </button>
      </div>
    </article>
  );
}

export default function Cases() {
  const router = useRouter();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [tier, setTier] = useState("all");
  const [filter, setFilter] = useState("all");
  const [gene, setGene] = useState("all");
  const [assigned, setAssigned] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        const [json, mine] = await Promise.all([
          apiFetch("/api/case-status"),
          apiFetch("/api/classes/assignments/mine").catch(() => null),
        ]);
        setAssigned((mine?.assignments || []).filter((a) => a.status !== "done"));
        setStatus(json);
        // по умолчанию открываем вкладку текущего уровня
        setTier(String(json.unlocked || 1));
      } catch (e) {
        if (e.status !== 401) setError(e.message);
      }
    }
    load();
  }, []);

  const genes = useMemo(() => [...new Set(CASES.map((c) => c.gene))], []);

  if (error) return <PageError message={error} />;
  if (!status) return <PageLoader />;

  const points = status.points || {};
  const passPoints = status.pass_points ?? 3;
  const maxPoints = status.max_points ?? 5;
  const unlocked = status.unlocked || 1;
  const isDone = (c) => (points[c.id] || 0) >= passPoints;
  const tierDetails = Object.fromEntries((status.tiers || []).map((t) => [t.id, t]));

  const visible = CASES.filter(
    (c) =>
      (tier === "all" || String(c.tier) === tier) &&
      (gene === "all" || c.gene === gene) &&
      (filter === "all" || (filter === "done" ? isDone(c) : !isDone(c)))
  ).sort((a, b) => a.tier - b.tier || Number(isDone(a)) - Number(isDone(b)));

  const doneTotal = CASES.filter(isDone).length;
  const assignedCases = Object.fromEntries(assigned.filter((a) => a.kind === "case").map((a) => [a.target_id, a]));

  function openCase(c) {
    sessionStorage.setItem(
      "prefill",
      JSON.stringify({ sequence: c.sequence, reference: c.reference, caseId: c.id, tier: c.tier })
    );
    router.push("/analyze");
  }

  const chip = (active) =>
    `rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
      active
        ? "border-[#1d6ad2] bg-[#1d6ad2] text-white"
        : "border-[#dbe5f2] bg-white text-[#14233b] hover:border-[#1d6ad2] hover:text-[#1d6ad2]"
    }`;

  const currentTier = tier === "all" ? null : Number(tier);
  const currentDetail = currentTier ? tierDetails[currentTier] : null;

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <span className="science-label">Кейсы</span>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Учебные кейсы</h1>
            <p className="muted mt-4 max-w-2xl leading-7">
              Настоящие варианты генов HBB и TP53. Найдите мутацию в лаборатории, ответьте на задания
              ИИ-репетитора и наберите баллы: два пройденных кейса открывают следующий уровень.
            </p>
          </div>
          <div className="card min-w-[220px] p-4">
            <p className="muted text-xs">Ваш уровень</p>
            <p className="mt-1 text-xl font-bold">{TIER_INFO[unlocked]?.name}</p>
            <p className="muted mt-1 text-xs">
              Пройдено {doneTotal} из {CASES.length} {plural(CASES.length, "кейса", "кейсов", "кейсов")}
            </p>
          </div>
        </div>

        {assigned.length > 0 && (
          <section className="mt-8 rounded-2xl border border-[#c6dbf5] bg-[#f6f9fe] p-5" aria-label="Задания от преподавателя">
            <p className="font-bold">Задания от преподавателя</p>
            <ul className="mt-3 flex flex-col gap-2">
              {assigned.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {a.kind === "case" ? "Кейс" : "Урок"}: {a.title}
                    </p>
                    <p className={`text-xs ${a.overdue ? "font-semibold text-[#c73a3a]" : "muted"}`}>
                      {a.class_name} · {a.overdue ? "срок прошёл" : dueLabel(a.due)}
                      {a.note ? ` · ${a.note}` : ""}
                    </p>
                  </div>
                  <button type="button" onClick={() => openAssignment(a, router)} className="btn btn-primary btn-sm">
                    {a.status === "started" ? "Продолжить" : "Начать"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* вкладки уровней */}
        <nav className="mt-10 flex flex-wrap gap-2" aria-label="Уровни кейсов">
          <button type="button" onClick={() => setTier("all")} className={chip(tier === "all")}>
            Все уровни
          </button>
          {Object.entries(TIER_INFO).map(([id, t]) => {
            const n = Number(id);
            const list = CASES.filter((c) => c.tier === n);
            const done = list.filter(isDone).length;
            return (
              <button key={id} type="button" onClick={() => setTier(id)} className={chip(tier === id)}>
                {n > unlocked ? "🔒 " : ""}
                {n}. {t.name}
                <span className="ml-2 text-xs font-normal">
                  {done}/{list.length}
                </span>
              </button>
            );
          })}
        </nav>

        {/* фильтры */}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="muted">Статус:</span>
            {STATUS_FILTERS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-full px-3 py-1 font-semibold ${
                  filter === id ? "bg-[#e3eefb] text-[#1f64c4]" : "text-[#5a6b84] hover:text-[#1d6ad2]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="muted">Ген:</span>
            {["all", ...genes].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGene(g)}
                className={`rounded-full px-3 py-1 font-semibold ${
                  gene === g ? "bg-[#e3eefb] text-[#1f64c4]" : "text-[#5a6b84] hover:text-[#1d6ad2]"
                }`}
              >
                {g === "all" ? "Все" : g}
              </button>
            ))}
          </div>
        </div>

        {/* описание выбранного уровня */}
        {currentTier && (
          <div className="mt-8 flex flex-wrap items-center gap-3 border-b border-[#dbe5f2] pb-4">
            <h2 className="text-2xl font-bold">{TIER_INFO[currentTier].name}</h2>
            <span className="muted text-sm">{TIER_INFO[currentTier].note}</span>
            {currentTier > unlocked ? (
              <span className="muted text-sm">
                · откроется после {currentDetail?.need || 2} пройденных кейсов уровня «
                {TIER_INFO[currentTier - 1]?.name}»
              </span>
            ) : (
              currentDetail && (
                <span className="muted text-sm">
                  · пройдено {currentDetail.cases_done} из {currentDetail.cases_total}
                </span>
              )
            )}
          </div>
        )}

        {visible.length === 0 ? (
          <p className="card mt-8 p-6 text-sm">
            {filter === "done" ? "Здесь пока нет пройденных кейсов." : "Все кейсы с такими фильтрами пройдены."}
          </p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((c) => (
              <CaseCard
                key={c.id}
                c={c}
                points={points[c.id] || 0}
                passPoints={passPoints}
                maxPoints={maxPoints}
                unlocked={c.tier <= unlocked || Boolean(assignedCases[c.id])}
                onOpen={openCase}
                assignment={assignedCases[c.id]}
              />
            ))}
          </div>
        )}

        <p className="muted mt-10 text-xs leading-5">
          Последовательности — референсные кодирующие последовательности NCBI (HBB NM_000518.4, TP53
          NM_000546.5) с одной внесённой заменой. Кейсы учебные и не являются медицинской информацией.
        </p>
      </div>
    </main>
  );
}
