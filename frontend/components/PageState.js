"use client";

// Общие состояния страницы: загрузка и ошибка. Используются вместо копий разметки в каждой странице.

export function PageLoader({ label = "Загрузка" }) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
      <span className="spinner" role="status" aria-label={label} />
    </main>
  );
}

export function PageError({ message, onRetry }) {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center px-5 text-center">
      <p className="text-lg font-bold">Что-то пошло не так</p>
      <p className="muted mt-2 leading-7" role="alert">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry || (() => window.location.reload())}
        className="btn btn-primary mt-6"
      >
        Повторить
      </button>
    </main>
  );
}
