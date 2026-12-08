// Общие функции кабинета преподавателя

export function lastSeen(iso) {
  if (!iso) return "ещё не занимался";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "сегодня";
  if (days === 1) return "вчера";
  return new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

export function accClass(acc) {
  if (acc === null || acc === undefined) return "bg-[#dbe5f2]";
  if (acc >= 80) return "bg-[#1f9d6b]";
  if (acc >= 60) return "bg-[#e0a526]";
  return "bg-[#d64545]";
}

/** "2026-12-07" → "до 7 декабря"; null → "без срока" */
export function dueLabel(due) {
  if (!due) return "без срока";
  return "до " + new Date(due + "T00:00:00Z").toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
}

export const STATUS = {
  done: { label: "выполнено", badge: "badge b-green" },
  started: { label: "начато", badge: "badge b-amber" },
  todo: { label: "не начато", badge: "badge" },
};
