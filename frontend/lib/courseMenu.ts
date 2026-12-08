// Курсы для меню и главной страницы. id должны совпадать с backend/courses/*.json
export const COURSE_MENU = [
  { level: 1, name: "Любопытный", id: "genetics-basics", title: "Генетика с нуля", note: "ДНК, гены, хромосомы и наследование" },
  { level: 2, name: "Школьник", id: "central-dogma", title: "От ДНК к белку", note: "Транскрипция, кодоны, трансляция" },
  { level: 3, name: "Студент", id: "mutations", title: "Мутации", note: "Типы мутаций и их запись по HGVS" },
  { level: 4, name: "Профессор", id: "variant-analysis", title: "Анализ вариантов", note: "FASTA, ClinVar и оценка нейросетью" },
];

export const FIRST_LESSON = "/courses/genetics-basics/dna";
