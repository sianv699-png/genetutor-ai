"use client";

import { useEffect } from "react";

// Перехватывает ошибки при отрисовке страниц: вместо белого экрана — сообщение и кнопка «Повторить»
export default function Error({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center px-5 text-center">
      <h1 className="text-2xl font-bold">Что-то пошло не так</h1>
      <p className="muted mt-2 leading-7">
        Страница не смогла загрузиться. Попробуйте ещё раз — если ошибка повторится, обновите страницу.
      </p>
      <button type="button" onClick={() => reset()} className="btn btn-primary mt-6">
        Повторить
      </button>
    </main>
  );
}
