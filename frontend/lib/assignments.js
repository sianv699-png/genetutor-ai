// Задания от преподавателя на стороне ученика: открыть кейс или урок

import { CASES } from "@/lib/cases";

/** Открывает задание: кейс — в лаборатории с готовыми последовательностями, урок — на странице урока. */
export function openAssignment(a, router) {
  if (a.kind === "case") {
    const c = CASES.find((x) => x.id === a.target_id);
    if (!c) return;
    sessionStorage.setItem(
      "prefill",
      JSON.stringify({ sequence: c.sequence, reference: c.reference, caseId: c.id, tier: c.tier })
    );
    router.push("/analyze");
  } else {
    router.push(`/courses/${a.target_id}`);
  }
}

/** Куда вернуться после входа: ?next=/путь или сохранённая страница приглашения. */
export function takeNextPath(fallback) {
  let next = new URLSearchParams(window.location.search).get("next") || sessionStorage.getItem("afterAuth");
  sessionStorage.removeItem("afterAuth");
  // только внутренние пути, чтобы ссылкой нельзя было увести на чужой сайт
  if (!next || !next.startsWith("/") || next.startsWith("//")) next = fallback;
  return next;
}
