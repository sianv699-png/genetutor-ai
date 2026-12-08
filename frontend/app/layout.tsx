import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";

import "./globals.css";
import "./theme.css";
import Header from "@/components/Header";

// Шрифты лежат в проекте (app/fonts), поэтому сборка не зависит от доступа к Google Fonts.
// Латиница и кириллица в разных файлах: браузер скачивает только нужные.
// У кириллического файла нет запасного шрифта, иначе латиница бралась бы из него.
const manropeCyr = localFont({
  src: "./fonts/manrope-cyrillic-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-manrope-cyr",
  display: "swap",
  adjustFontFallback: false,
});
const manropeLat = localFont({
  src: "./fonts/manrope-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-manrope-lat",
  display: "swap",
});
const monoCyr = localFont({
  src: "./fonts/jetbrains-mono-cyrillic-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-mono-cyr",
  display: "swap",
  adjustFontFallback: false,
  preload: false, // моноширинный шрифт нужен в основном для латинских букв ДНК
});
const monoLat = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-mono-lat",
  display: "swap",
});

const fontVars = [manropeCyr, manropeLat, monoCyr, monoLat].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: {
    default: "GeneTutor AI — Изучайте генетику с ИИ",
    template: "%s — GeneTutor AI",
  },
  description:
    "Интерактивная платформа для изучения генетики. Анализируйте ДНК, находите мутации и изучайте генетику с персональным ИИ-репетитором.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={fontVars}>
      <body className="min-h-screen">
        <Suspense fallback={null}>
          <Header />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
