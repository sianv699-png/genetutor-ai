"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AUTH_REQUIRED_EVENT, getToken, logout } from "@/lib/api";
import { COURSE_MENU, FIRST_LESSON } from "@/lib/courseMenu";

const NAV = [
  { href: "/analyze", label: "Лаборатория" },
  { href: "/cases", label: "Кейсы" },
  { href: "/agent", label: "ИИ-репетитор" },
];

function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 rounded-full pr-1 font-extrabold tracking-tight">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="9" fill="#1d6ad2" />
        <path d="M9 6c0 5 10 5 10 8s-10 3-10 8" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M19 6c0 5-10 5-10 8s10 3 10 8" stroke="#bcd6f7" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
      <span className="text-[17px]">GeneTutor</span>
    </Link>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
    >
      <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();

  const [loggedIn, setLoggedIn] = useState(false);
  const [coursesOpen, setCoursesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCourses, setMobileCourses] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // при переходе на другую страницу закрываем меню и перепроверяем вход
  useEffect(() => {
    setLoggedIn(Boolean(getToken()));
    setCoursesOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  // токен истёк или его нет: apiFetch присылает событие, переводим на вход
  useEffect(() => {
    const onAuthRequired = () => {
      setLoggedIn(false);
      if (window.location.pathname !== "/login") router.replace("/login");
    };
    window.addEventListener(AUTH_REQUIRED_EVENT, onAuthRequired);
    return () => window.removeEventListener(AUTH_REQUIRED_EVENT, onAuthRequired);
  }, [router]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // закрытие меню кликом мимо и клавишей Escape
  useEffect(() => {
    if (!coursesOpen && !mobileOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setCoursesOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCoursesOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [coursesOpen, mobileOpen]);

  function openCourses() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setCoursesOpen(true);
  }
  function closeCoursesSoon() {
    closeTimer.current = setTimeout(() => setCoursesOpen(false), 150);
  }

  function handleLogout() {
    logout();
    setLoggedIn(false);
    router.push("/");
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const navLink = (active: boolean) =>
    `rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
      active ? "bg-[#e3eefb] text-[#1f64c4]" : "text-[#14233b] hover:bg-[#f4f8fc] hover:text-[#1d6ad2]"
    }`;

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
      <div
        className={`relative mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full border bg-white/85 px-3 py-2 backdrop-blur-md transition-shadow duration-300 sm:px-4 ${
          scrolled
            ? "border-[#dbe5f2] shadow-[0_10px_30px_-18px_rgba(20,35,59,0.45)]"
            : "border-transparent shadow-none"
        }`}
      >
        <Logo />

        {/* навигация для компьютера */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Основное меню">
          <div ref={menuRef} className="relative" onMouseEnter={openCourses} onMouseLeave={closeCoursesSoon}>
            <button
              type="button"
              onClick={() => setCoursesOpen((v) => !v)}
              aria-expanded={coursesOpen}
              aria-controls="courses-menu"
              className={`${navLink(isActive("/courses") || coursesOpen)} inline-flex items-center gap-1.5`}
            >
              Курсы <Chevron open={coursesOpen} />
            </button>

            <div
              id="courses-menu"
              className={`absolute left-1/2 top-full w-[660px] -translate-x-1/2 pt-3 transition duration-200 ${
                coursesOpen ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"
              }`}
            >
              <div className="grid grid-cols-[1fr_220px] gap-2 rounded-3xl border border-[#dbe5f2] bg-white p-2 shadow-[0_24px_60px_-24px_rgba(20,35,59,0.35)]">
                <ul className="grid grid-cols-2 gap-1">
                  {COURSE_MENU.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/courses#level-${c.level}`}
                        className="group flex h-full flex-col gap-1 rounded-2xl p-3 transition-colors hover:bg-[#f4f8fc]"
                      >
                        <span className="flex items-center gap-2">
                          <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#e3eefb] text-xs font-extrabold text-[#1f64c4]">
                            {c.level}
                          </span>
                          <span className="text-xs font-semibold text-[#5a6b84]">{c.name}</span>
                        </span>
                        <span className="font-bold text-[#14233b] group-hover:text-[#1d6ad2]">{c.title}</span>
                        <span className="text-xs leading-5 text-[#5a6b84]">{c.note}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col justify-between rounded-2xl bg-[#eaf2fc] p-4">
                  <div>
                    <p className="text-sm font-bold">Не знаете, с чего начать?</p>
                    <p className="mt-1 text-xs leading-5 text-[#5a6b84]">
                      Первый урок про ДНК занимает 7 минут.
                    </p>
                  </div>
                  <div className="mt-4 flex flex-col gap-2">
                    <Link href={FIRST_LESSON} className="btn btn-primary btn-sm justify-center whitespace-nowrap">
                      Начать первый урок
                    </Link>
                    <Link href="/courses" className="link text-center text-xs font-semibold">
                      Все курсы и прогресс
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={navLink(isActive(item.href))}>
              {item.label}
            </Link>
          ))}
        </nav>

        {/* вход и профиль для компьютера */}
        <div className="hidden items-center gap-2 lg:flex">
          {loggedIn ? (
            <>
              <Link href="/profile" className={navLink(isActive("/profile"))}>
                Профиль
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm">
                Выйти
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className={navLink(isActive("/login"))}>
                Войти
              </Link>
              <Link href="/register" className="btn btn-primary btn-sm">
                Начать бесплатно
              </Link>
            </>
          )}
        </div>

        {/* бургер для телефона */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={mobileOpen ? "Закрыть меню" : "Открыть меню"}
          className="grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-[#f4f8fc] lg:hidden"
        >
          <span className="relative block h-3.5 w-5" aria-hidden="true">
            <span
              className={`absolute left-0 h-0.5 w-5 rounded bg-[#14233b] transition-all duration-300 ${
                mobileOpen ? "top-1.5 rotate-45" : "top-0"
              }`}
            />
            <span
              className={`absolute left-0 top-1.5 h-0.5 w-5 rounded bg-[#14233b] transition-opacity duration-200 ${
                mobileOpen ? "opacity-0" : "opacity-100"
              }`}
            />
            <span
              className={`absolute left-0 h-0.5 w-5 rounded bg-[#14233b] transition-all duration-300 ${
                mobileOpen ? "top-1.5 -rotate-45" : "top-3"
              }`}
            />
          </span>
        </button>
      </div>

      {/* меню для телефона */}
      <div
        id="mobile-menu"
        className={`mx-auto grid max-w-6xl transition-[grid-template-rows,opacity] duration-300 lg:hidden ${
          mobileOpen ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <nav
            className="mt-2 flex max-h-[75vh] flex-col gap-1 overflow-y-auto rounded-3xl border border-[#dbe5f2] bg-white p-3 shadow-[0_24px_60px_-24px_rgba(20,35,59,0.35)]"
            aria-label="Меню"
          >
            <button
              type="button"
              onClick={() => setMobileCourses((v) => !v)}
              aria-expanded={mobileCourses}
              className="flex items-center justify-between rounded-2xl px-4 py-3 text-left font-semibold hover:bg-[#f4f8fc]"
            >
              Курсы <Chevron open={mobileCourses} />
            </button>
            <div
              className={`grid transition-[grid-template-rows] duration-300 ${
                mobileCourses ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <ul className="overflow-hidden">
                {COURSE_MENU.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/courses#level-${c.level}`}
                      className="flex items-center gap-3 rounded-2xl px-4 py-2.5 hover:bg-[#f4f8fc]"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#e3eefb] text-xs font-extrabold text-[#1f64c4]">
                        {c.level}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{c.title}</span>
                        <span className="block text-xs text-[#5a6b84]">{c.note}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/courses" className="link block px-4 py-2 text-sm font-semibold">
                    Все курсы и прогресс
                  </Link>
                </li>
              </ul>
            </div>

            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-2xl px-4 py-3 font-semibold ${
                  isActive(item.href) ? "bg-[#e3eefb] text-[#1f64c4]" : "hover:bg-[#f4f8fc]"
                }`}
              >
                {item.label}
              </Link>
            ))}

            <div className="mt-2 flex flex-col gap-2 border-t border-[#dbe5f2] pt-3">
              {loggedIn ? (
                <>
                  <Link href="/profile" className="btn btn-ghost justify-center">
                    Профиль
                  </Link>
                  <button type="button" onClick={handleLogout} className="btn btn-ghost justify-center">
                    Выйти
                  </button>
                </>
              ) : (
                <>
                  <Link href="/register" className="btn btn-primary justify-center">
                    Начать бесплатно
                  </Link>
                  <Link href="/login" className="btn btn-ghost justify-center">
                    Войти
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
