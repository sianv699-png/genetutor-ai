import Link from "next/link";

export const metadata = { title: "Страница не найдена" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center px-5 text-center">
      <p className="mono text-5xl font-bold text-[#1d6ad2]">404</p>
      <h1 className="mt-4 text-2xl font-bold">Такой страницы нет</h1>
      <p className="muted mt-2 leading-7">Возможно, ссылка устарела или в адресе опечатка.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">
          На главную
        </Link>
        <Link href="/courses" className="btn btn-ghost">
          К курсам
        </Link>
      </div>
    </main>
  );
}
