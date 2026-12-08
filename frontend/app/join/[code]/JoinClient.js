"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiFetch, getToken } from "@/lib/api";
import { PageLoader } from "@/components/PageState";

export default function JoinClient() {
  const { code } = useParams();
  const [cls, setCls] = useState(null);
  const [error, setError] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [joined, setJoined] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const info = await apiFetch(`/api/classes/preview/${encodeURIComponent(code)}`, { auth: false });
        setCls(info);
        const hasToken = Boolean(getToken());
        setLoggedIn(hasToken);
        // после входа или регистрации вернёмся сюда
        if (!hasToken) sessionStorage.setItem("afterAuth", `/join/${code}`);
      } catch (e) {
        setError(e.status === 404 ? "Класс с таким кодом не найден. Проверьте ссылку у преподавателя." : e.message);
      }
    }
    load();
  }, [code]);

  async function join() {
    setBusy(true);
    setError("");
    try {
      setJoined(await apiFetch("/api/classes/join", { method: "POST", body: { code } }));
    } catch (e) {
      if (e.status !== 401) setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!cls && !error) return <PageLoader />;

  return (
    <main className="w-full min-w-0">
      <div className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col justify-center px-5 py-12">
        <section className="card p-8 text-center sm:p-10">
          <span className="science-label">Приглашение в класс</span>
          {error && !cls ? (
            <>
              <h1 className="mt-4 text-2xl font-bold">Не получилось открыть приглашение</h1>
              <p className="muted mt-3 leading-7">{error}</p>
              <Link href="/" className="btn btn-ghost mt-6">
                На главную
              </Link>
            </>
          ) : joined ? (
            <>
              <p className="mx-auto mt-5 grid h-14 w-14 place-items-center rounded-2xl bg-[#e6f6ee] text-2xl text-[#16855a]" aria-hidden="true">
                ✓
              </p>
              <h1 className="mt-4 text-2xl font-bold">
                {joined.already ? "Вы уже в этом классе" : "Вы в классе!"}
              </h1>
              <p className="muted mt-3 leading-7">
                «{joined.name}», преподаватель {joined.teacher}. Задания появятся в профиле и на странице кейсов.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/profile" className="btn btn-primary">
                  Мои задания
                </Link>
                <Link href="/cases" className="btn btn-ghost">
                  К кейсам
                </Link>
              </div>
            </>
          ) : (
            <>
              <h1 className="mt-4 text-2xl font-bold">«{cls.name}»</h1>
              <p className="muted mt-2">Преподаватель: {cls.teacher}</p>
              <p className="mt-5 text-sm leading-6">
                Преподаватель будет видеть ваши уроки, кейсы и ответы на задания, а вы — задания со сроками.
              </p>
              {error && <p className="alert-error mt-5">{error}</p>}
              {loggedIn ? (
                <button type="button" onClick={join} disabled={busy} className="btn btn-primary mt-6 w-full">
                  {busy ? <span className="spinner" /> : "Вступить в класс"}
                </button>
              ) : (
                <div className="mt-6 flex flex-col gap-3">
                  <Link href={`/register?next=/join/${code}`} className="btn btn-primary w-full">
                    Зарегистрироваться и вступить
                  </Link>
                  <Link href={`/login?next=/join/${code}`} className="btn btn-ghost w-full">
                    У меня есть аккаунт
                  </Link>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
