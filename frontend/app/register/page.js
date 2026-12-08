"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, saveToken } from "@/lib/api";
import { takeNextPath } from "@/lib/assignments";

const STEPS = [
  ["01", "Вставьте последовательность ДНК или загрузите FASTA"],
  ["02", "Получите мутации, оценку нейросети и объяснение"],
  ["03", "Закрепите знания в курсах и клинических кейсах"],
];

export default function Register() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Пароль должен быть не короче 6 символов");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch("/api/register", { method: "POST", body: { name, email, password }, auth: false });
      saveToken(data.token);
      router.push(takeNextPath("/analyze"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-20 lg:grid-cols-[1fr_440px]">
        <section className="hidden lg:block">
          <span className="science-label">Бесплатно</span>
          <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight">
            Учите генетику
            <br />
            на настоящих последовательностях
          </h1>
          <ol className="mt-8 flex flex-col gap-4">
            {STEPS.map(([n, t]) => (
              <li key={n} className="flex items-center gap-4 text-[#34465f]">
                <span className="mono grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eaf2fc] text-sm font-bold text-[#1f64c4]">
                  {n}
                </span>
                {t}
              </li>
            ))}
          </ol>
        </section>

        <section className="card w-full p-7 sm:p-9">
          <h2 className="text-2xl font-bold tracking-tight">Регистрация</h2>
          <p className="muted mt-2 text-sm">Аккаунт нужен, чтобы сохранять прогресс.</p>

          <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="label">Имя</span>
              <input
                type="text"
                className="input"
                placeholder="Как к вам обращаться"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </label>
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
                placeholder="От 6 до 64 символов"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                minLength={6}
                maxLength={64}
                required
              />
            </label>

            {error && <p className="alert-error">{error}</p>}

            <button type="submit" disabled={loading} className="btn btn-primary mt-2 w-full">
              {loading ? <span className="spinner" /> : "Создать аккаунт"}
            </button>
          </form>

          <p className="mt-7 text-center text-sm">
            Уже есть аккаунт?{" "}
            <Link href="/login" className="link">
              Войти
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
