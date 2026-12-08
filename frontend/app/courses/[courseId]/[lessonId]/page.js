import { Suspense } from "react";
import LessonClient from "./LessonClient";

export const metadata = { title: "Урок" };

// Параметры урока известны только в браузере: оборачиваем клиентскую часть в Suspense,
// иначе продакшен-сборка (next build) не проходит.
export default function LessonPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] items-center justify-center">
          <span className="spinner" />
        </main>
      }
    >
      <LessonClient />
    </Suspense>
  );
}
