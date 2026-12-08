"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, getToken } from "@/lib/api";
import { COMPARE, CONTACT_EMAIL, ECONOMY, PLANS, formatKzt, monthlyEconomy } from "@/lib/pricing";

const FAQ = [
  [
    "Почему для школьников бесплатно?",
    "Школьники редко платят сами. Бесплатный тариф даёт им полноценно заниматься, а платят те, кому GeneTutor нужен для учёбы и экзаменов: студенты и учебные заведения.",
  ],
  [
    "Можно ли оплатить сейчас?",
    "Пока нет. Бесплатный тариф, пробный период «Студент» и пилот для школ работают уже сейчас, а оплату подключим после пилота.",
  ],
  [
    "Что будет, если ИИ недоступен?",
    "Анализ и нейросеть работают на нашем сервере и от ИИ не зависят. Объяснения и репетитор переходят в резервный режим и отвечают по расчётам анализа.",
  ],
  [
    "Как устроен пилот для школы?",
    "Один семестр бесплатно для класса или группы. В конце смотрим вместе с преподавателем на прогресс учеников и решаем, продолжать ли.",
  ],
];

function Check({ value }) {
  if (value === true) return <span className="font-bold text-[#16855a]" aria-label="есть">✓</span>;
  if (value === false) return <span className="text-[#5a6b84]" aria-label="нет">—</span>;
  if (value === "скоро") return <span className="badge b-amber">скоро</span>;
  return <span className="text-sm">{value}</span>;
}

function Slider({ label, value, setValue, max, step, hint }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="mono font-bold text-[#1f64c4]">{value.toLocaleString("ru-RU")}</span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        className="mt-2 w-full accent-[#1d6ad2]"
      />
      {hint && <span className="muted block text-xs">{hint}</span>}
    </label>
  );
}

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  const [free, setFree] = useState(3000);
  const [students, setStudents] = useState(150);
  const [seats, setSeats] = useState(600);
  const [myPlan, setMyPlan] = useState(null);
  const loggedIn = myPlan !== null; // тариф приходит только для вошедшего пользователя
  const [trialMsg, setTrialMsg] = useState("");
  const [trialBusy, setTrialBusy] = useState(false);

  useEffect(() => {
    // страница открыта и без входа: запрашиваем тариф только при наличии токена
    if (!getToken()) return;
    apiFetch("/api/plan")
      .then(setMyPlan)
      .catch(() => {});
  }, []);

  async function startTrial() {
    setTrialBusy(true);
    setTrialMsg("");
    try {
      const data = await apiFetch("/api/plan/trial", { method: "POST" });
      setMyPlan(data);
      setTrialMsg(
        `Пробный период включён до ${new Date(data.until).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}`
      );
    } catch (e) {
      if (e.status !== 401) setTrialMsg(e.message);
    } finally {
      setTrialBusy(false);
    }
  }

  const eco = monthlyEconomy({ free, students, seats });
  const student = PLANS.find((p) => p.id === "student");
  const school = PLANS.find((p) => p.id === "school");
  const paidShare = 1 - ECONOMY.cacheShare;
  const perStudentAi = ECONOMY.requests.student * paidShare * ECONOMY.costMain * ECONOMY.usdKzt;
  const perSeatAi = ECONOMY.requests.school * paidShare * ECONOMY.costLite * ECONOMY.usdKzt;
  const perSeatMonth = school.perSeatYearly / 12;
  const schoolHref = CONTACT_EMAIL
    ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Пилот GeneTutor AI")}`
    : "/register";

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        {/* шапка */}
        <section className="mx-auto max-w-3xl text-center">
          <span className="science-label">Тарифы</span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
            Бесплатно для старта, платно для глубокой учёбы
          </h1>
          <p className="muted mx-auto mt-4 max-w-2xl leading-7">
            Анализ ДНК и нейросеть доступны всем. Платят студенты, которым нужны все курсы и репетитор без
            лимитов, и учебные заведения.
          </p>
          <div className="mt-6 inline-flex rounded-full border border-[#dbe5f2] bg-white p-1" role="group" aria-label="Период оплаты">
            {[
              [false, "Помесячно"],
              [true, "За год"],
            ].map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setYearly(val)}
                aria-pressed={yearly === val}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                  yearly === val ? "bg-[#1d6ad2] text-white" : "text-[#34465f] hover:bg-[#f4f8fc]"
                }`}
              >
                {label}
                {val && (
                  <span className={`ml-2 text-xs ${yearly ? "text-white/90" : "text-[#16855a]"}`}>
                    −{Math.round((1 - student.yearly / (student.monthly * 12)) * 100)}%
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* карточки тарифов */}
        <section className="mt-10 grid min-w-0 gap-5 lg:grid-cols-3">
          {PLANS.map((p) => {
            let price;
            let unit;
            let sub = "";
            if (p.id === "school") {
              price = formatKzt(p.perSeatYearly);
              unit = "за ученика в год";
              sub = `от ${p.minSeats} учеников · ≈ ${formatKzt(p.perSeatYearly / 12)} в месяц`;
            } else if (p.monthly === 0) {
              price = "0 ₸";
              unit = "навсегда";
            } else if (yearly) {
              price = formatKzt(p.yearly);
              unit = "в год";
              sub = `≈ ${formatKzt(p.yearly / 12)} в месяц`;
            } else {
              price = formatKzt(p.monthly);
              unit = "в месяц";
              sub = `или ${formatKzt(p.yearly)} за год`;
            }
            const isMine = myPlan && myPlan.plan === p.id;
            let action;
            if (isMine) {
              action = (
                <button type="button" disabled className="btn mt-8 w-full bg-[#eaf2fc] text-[#1f64c4] disabled:opacity-100">
                  ✓ Ваш тариф
                </button>
              );
            } else if (p.id === "student" && loggedIn) {
              action = (
                <button
                  type="button"
                  onClick={startTrial}
                  disabled={trialBusy || (myPlan && !myPlan.trial_available)}
                  className="btn btn-primary mt-8 w-full"
                >
                  {trialBusy ? (
                    <span className="spinner" />
                  ) : myPlan && !myPlan.trial_available ? (
                    "Пробный период использован"
                  ) : (
                    p.cta
                  )}
                </button>
              );
            } else {
              const href = p.id === "school" ? (loggedIn ? "/teacher" : schoolHref) : "/register";
              const label = p.id === "school" && loggedIn ? "Создать класс" : p.id === "free" && loggedIn ? "К анализу" : p.cta;
              action = (
                <Link href={p.id === "free" && loggedIn ? "/analyze" : href} className={`btn mt-8 w-full ${p.popular ? "btn-primary" : "btn-ghost"}`}>
                  {label}
                </Link>
              );
            }
            return (
              <article
                key={p.id}
                className={`card relative flex min-w-0 flex-col p-7 ${
                  p.popular ? "border-2 border-[#1d6ad2] shadow-[0_18px_40px_-20px_rgba(44,123,229,0.55)]" : ""
                }`}
              >
                {p.popular && (
                  <span className="absolute -top-3 left-7 rounded-full bg-[#1d6ad2] px-3 py-1 text-xs font-bold text-white">
                    Основной тариф
                  </span>
                )}
                <h2 className="text-xl font-bold">{p.name}</h2>
                <p className="muted mt-1 text-sm">{p.audience}</p>
                <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-4xl font-bold tracking-tight">{price}</span>
                  <span className="muted text-sm">{unit}</span>
                </p>
                <p className="muted mt-1 h-5 text-xs">{sub}</p>
                <ul className="mt-6 flex flex-1 flex-col gap-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-3 text-sm leading-6">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#eaf2fc] text-xs font-bold text-[#1f64c4]" aria-hidden="true">
                        ✓
                      </span>
                      <span>
                        {f}
                        {p.soon?.includes(f) && <span className="badge b-amber ml-2 align-middle">скоро</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                {action}
                {p.id === "student" && trialMsg && <p className="mt-2 text-center text-xs text-[#1f64c4]">{trialMsg}</p>}
              </article>
            );
          })}
        </section>
        <p className="muted mt-4 text-center text-xs">
          Это MVP: оплата пока не подключена. Пробный период включается сразу и без карты.
        </p>

        {/* сравнение */}
        <section className="card mt-14 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-[#dbe5f2] text-sm">
                <th className="px-6 py-4 font-bold">Возможности</th>
                {PLANS.map((p) => (
                  <th key={p.id} className={`px-4 py-4 text-center font-bold ${p.popular ? "text-[#1f64c4]" : ""}`}>
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([name, ...vals]) => (
                <tr key={name} className="border-b border-[#eef3f9] last:border-0">
                  <td className="px-6 py-3 text-sm">{name}</td>
                  {vals.map((v, i) => (
                    <td key={i} className={`px-4 py-3 text-center ${i === 1 ? "bg-[#f6f9fe]" : ""}`}>
                      <Check value={v} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* экономика */}
        <section className="mt-16">
          <div className="max-w-3xl">
            <span className="science-label">Экономика</span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Сколько стоит один пользователь</h2>
            <p className="muted mt-3 leading-7">
              Главный переменный расход — запросы к ИИ. Анализ и нейросеть работают на нашем сервере и почти
              ничего не стоят. Поэтому бесплатный тариф использует облегчённую модель, а повторные запросы
              отдаются из кэша.
            </p>
          </div>

          <div className="mt-6 grid min-w-0 gap-4 md:grid-cols-3">
            {[
              ["Студент", formatKzt(student.monthly), formatKzt(perStudentAi), perStudentAi / student.monthly],
              ["Ученик школы", formatKzt(perSeatMonth), formatKzt(perSeatAi), perSeatAi / perSeatMonth],
              [
                "Бесплатный",
                "0 ₸",
                formatKzt(ECONOMY.requests.free * paidShare * ECONOMY.costLite * ECONOMY.usdKzt),
                null,
              ],
            ].map(([who, rev, cost, share]) => (
              <div key={who} className="card min-w-0 p-5">
                <p className="text-sm font-bold">{who}</p>
                <div className="mt-3 flex justify-between text-sm">
                  <span className="muted">Доход в месяц</span>
                  <span className="font-semibold">{rev}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="muted">Расход на ИИ</span>
                  <span className="font-semibold">{cost}</span>
                </div>
                <p className="mt-3 text-xs text-[#1f64c4]">
                  {share === null ? "Окупается за счёт платных тарифов" : `ИИ съедает ${Math.round(share * 100)}% дохода`}
                </p>
              </div>
            ))}
          </div>

          <div className="science-panel mt-6 grid min-w-0 gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_1.1fr]">
            <div className="flex flex-col gap-6">
              <h3 className="text-lg font-bold">Калькулятор: месяц работы</h3>
              <Slider label="Бесплатных пользователей" value={free} setValue={setFree} max={20000} step={500} />
              <Slider label="Студентов на подписке" value={students} setValue={setStudents} max={2000} step={10} />
              <Slider
                label="Учеников по школьным лицензиям"
                value={seats}
                setValue={setSeats}
                max={10000}
                step={30}
                hint={`≈ ${Math.round(seats / 25)} классов по 25 человек`}
              />
            </div>
            <div className="card min-w-0 p-6">
              <dl className="flex flex-col gap-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt>Выручка</dt>
                  <dd className="whitespace-nowrap font-bold">{formatKzt(eco.revenue)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="muted">ИИ: бесплатные пользователи</dt>
                  <dd className="whitespace-nowrap">−{formatKzt(eco.ai.free)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="muted">ИИ: студенты</dt>
                  <dd className="whitespace-nowrap">−{formatKzt(eco.ai.student)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="muted">ИИ: школы</dt>
                  <dd className="whitespace-nowrap">−{formatKzt(eco.ai.school)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="muted">Хостинг и база данных</dt>
                  <dd className="whitespace-nowrap">−{formatKzt(ECONOMY.fixed)}</dd>
                </div>
                <div className="mt-2 flex justify-between gap-3 border-t border-[#dbe5f2] pt-3 text-base">
                  <dt className="font-bold">Остаётся на команду и развитие</dt>
                  <dd className={`whitespace-nowrap font-bold ${eco.profit >= 0 ? "text-[#16855a]" : "text-[#c73a3a]"}`}>
                    {eco.profit < 0 ? "−" : ""}
                    {formatKzt(Math.abs(eco.profit))}
                  </dd>
                </div>
              </dl>
              <p className="muted mt-4 text-xs leading-5">
                Зарплаты и маркетинг сюда не входят. Расчёт по ценам Gemini API: около 2000 токенов на входе и
                1000 на выходе за запрос, {Math.round(ECONOMY.cacheShare * 100)}% запросов из кэша, курс{" "}
                {ECONOMY.usdKzt} ₸ за доллар. Число запросов в месяц: бесплатный {ECONOMY.requests.free},
                студент {ECONOMY.requests.student}, ученик школы {ECONOMY.requests.school}. Это допущения,
                которые мы уточним по реальным данным пилота.
              </p>
            </div>
          </div>
        </section>

        {/* вопросы */}
        <section className="mt-16 grid min-w-0 gap-4 md:grid-cols-2">
          {FAQ.map(([q, a]) => (
            <div key={q} className="card min-w-0 p-6">
              <h3 className="font-bold">{q}</h3>
              <p className="muted mt-2 text-sm leading-6">{a}</p>
            </div>
          ))}
        </section>

        <section className="mt-12 text-center">
          <Link href="/register" className="btn btn-primary">
            Начать бесплатно
          </Link>
        </section>
      </div>
    </main>
  );
}
