// Общие функции оформления: какой цвет бейджа выбрать для значения с сервера.

export function effectBadge(effect = "") {
  if (effect.startsWith("синоним")) return "badge b-blue";
  if (effect.startsWith("нонсенс") || effect.startsWith("потеря")) return "badge b-red";
  if (effect.startsWith("миссенс")) return "badge b-amber";
  return "badge b-lav";
}

export function mlBadge(label = "") {
  if (label.includes("патоген")) return "badge b-red";
  if (label.includes("нейтраль")) return "badge b-green";
  return "badge b-lav";
}

export function verdictBadge(verdict = "") {
  if (verdict.startsWith("неверно")) return "badge b-red";
  if (verdict.startsWith("частично")) return "badge b-amber";
  return "badge b-green";
}

export function verdictBox(verdict = "") {
  if (verdict.startsWith("неверно")) return "vbox vbox-bad";
  if (verdict.startsWith("частично")) return "vbox vbox-mid";
  return "vbox vbox-ok";
}

export const ML_NOTE =
  "ML-ориентир — это оценка собственной нейросети GeneTutor, обученной на данных ClinVar. Она учитывает свойства аминокислот и замены (ROC AUC 0.744 на генах, которых не было в обучении), но не учитывает, в каком участке белка произошла замена. Оценка не является диагнозом и не заменяет консультацию врача-генетика. Для синонимичных и нонсенс-мутаций оценка не рассчитывается.";