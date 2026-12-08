"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, saveToken } from "@/lib/api";
import { takeNextPath } from "@/lib/assignments";

// демо-аккаунт создаётся скриптом backend/seed_demo.py
const DEMO = {
  email: process.env.NEXT_PUBLIC_DEMO_EMAIL || "demo@genetutor.kz",
  password: process.env.NEXT_PUBLIC_DEMO_PASSWORD || "demo12345",
};
const DEMO_TEACHER = {
  email: process.env.NEXT_PUBLIC_DEMO_TEACHER_EMAIL || "teacher@genetutor.kz",
  password: DEMO.password,
};

const PERKS = [
  "Поиск мутаций в ДНК за секунды",
  "Оценка мутаций нейросетью с объяснением",
  "ИИ-репетитор, курсы и клинические кейсы",
];

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(creds) {
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch("/api/login", { method: "POST", body: creds, auth: false });
      saveToken(data.token);
      router.push(takeNextPath(creds.email === DEMO_TEACHER.email ? "/teacher" : "/analyze"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    login({ email, password });
  }

  function loginDemo(creds) {
    setEmail(creds.email);
    setPassword(creds.password);
    login(creds);
  }

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-20 lg:grid-cols-[1fr_440px]">
        <section className="hidden lg:block">
          <span className="science-label">GeneTutor AI</span>
          <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight">
            С возвращением.
            <br />
            Продолжим разбирать мутации?
          </h1>
          <ul className="mt-8 flex flex-col gap-4">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-[#34465f]">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#eaf2fc] text-sm font-bold text-[#1f64c4]" aria-hidden="true">
                  ✓
                </span>
                {p}
              </li>
            ))}
          </ul>
        </section>

        <section className="card w-full p-7 sm:p-9">
          <h2 className="text-2xl font-bold tracking-tight">Вход</h2>
          <p className="muted mt-2 text-sm">Войдите, чтобы сохранять анализы и прогресс.</p>

          <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="label">Email</span>
              <input
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label">Пароль</span>
              <input
                type="password"
                className="input"
                placeholder="Ваш пароль"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </label>

            {error && <p className="alert-error">{error}</p>}

            <button type="submit" disabled={loading} className="btn btn-primary mt-2 w-full">
              {loading ? <span className="spinner" /> : "Войти"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-[#5a6b84]">
            <span className="h-px flex-1 bg-[#dbe5f2]" />
            или
            <span className="h-px flex-1 bg-[#dbe5f2]" />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => loginDemo(DEMO)} disabled={loading} className="btn btn-ghost w-full whitespace-nowrap px-3 text-sm">
              Демо-ученик
            </button>
            <button type="button" onClick={() => loginDemo(DEMO_TEACHER)} disabled={loading} className="btn btn-ghost w-full whitespace-nowrap px-3 text-sm">
              Демо-преподаватель
            </button>
          </div>
          <p className="muted mt-2 text-center text-xs">Аккаунты с готовым прогрессом и классом</p>

          <p className="mt-7 text-center text-sm">
            Нет аккаунта?{" "}
            <Link href="/register" className="link">
              Зарегистрироваться
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
