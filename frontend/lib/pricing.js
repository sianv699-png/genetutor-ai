// Все цифры тарифов и допущения экономики в одном месте.
// Меняйте здесь: страница /pricing пересчитается сама.

export const PLANS = [
  {
    id: "free",
    name: "Бесплатный",
    audience: "Школьникам и всем, кто начинает",
    monthly: 0,
    yearly: 0,
    cta: "Начать бесплатно",
    features: [
      "Анализ ДНК и поиск мутаций без ограничений",
      "Оценка мутаций нейросетью",
      "Курсы уровней «Любопытный» и «Школьник»",
      "Кейсы первого уровня",
      "ИИ-объяснения: 5 в день, репетитор: 10 сообщений",
    ],
  },
  {
    id: "student",
    name: "Студент",
    audience: "Студентам биологии и медицины, абитуриентам",
    monthly: 1990,
    yearly: 14900,
    cta: "Попробовать 7 дней бесплатно",
    popular: true,
    features: [
      "Всё из бесплатного тарифа",
      "Все курсы и все 18 кейсов",
      "ИИ-репетитор без дневного лимита",
      "Основная модель ИИ для объяснений",
      "Загрузка FASTA-файлов",
    ],
  },
  {
    id: "school",
    name: "Школа или вуз",
    audience: "Учителям биологии и кафедрам",
    perSeatYearly: 1490,
    minSeats: 30,
    cta: "Обсудить пилот",
    features: [
      "Доступ уровня «Студент» для каждого ученика",
      "Бесплатный пилот на один семестр",
      "Кабинет преподавателя и отчёты по классу",
      "Задания на класс из кейсов",
      "Помощь с внедрением в программу",
    ],
    soon: ["Задания на класс из кейсов"],
  },
];

// Строки таблицы сравнения: [название, бесплатный, студент, школа]
export const COMPARE = [
  ["Анализ последовательностей", true, true, true],
  ["Нейросеть: оценка мутаций", true, true, true],
  ["Курсы", "2 уровня из 4", "все", "все"],
  ["Кейсы", "уровень 1", "все 18", "все 18"],
  ["ИИ-объяснения", "5 в день", "без лимита", "без лимита"],
  ["Проверка ответов ИИ", true, true, true],
  ["ИИ-репетитор", "10 сообщений в день", "без лимита", "без лимита"],
  ["Резервный режим, если ИИ недоступен", true, true, true],
  ["Кабинет преподавателя и отчёты по классу", false, false, true],
  ["Задания на класс", false, false, "скоро"],
];

// Допущения для калькулятора экономики (в месяц)
export const ECONOMY = {
  usdKzt: 510, // курс тенге за доллар, обновлять вручную
  // стоимость одного ИИ-запроса в долларах:
  // ~2000 токенов на входе и ~1000 на выходе по ценам Gemini API (paid tier)
  costMain: 0.012, // gemini-3.5-flash: $1.50 / $9.00 за 1 млн токенов
  costLite: 0.002, // gemini-3.1-flash-lite: $0.25 / $1.50 за 1 млн токенов
  cacheShare: 0.2, // доля запросов, которые отдаются из кэша бесплатно
  requests: { free: 20, student: 60, school: 30 }, // ИИ-запросов на пользователя в месяц
  fixed: 25000, // хостинг, база данных и домен, ₸ в месяц
};

export const CONTACT_EMAIL = ""; // почта для заявок от школ; пусто — кнопка ведёт на регистрацию

export function formatKzt(n) {
  return `${Math.round(n).toLocaleString("ru-RU")} ₸`;
}

// Расходы и выручка в месяц при заданном числе пользователей
export function monthlyEconomy({ free, students, seats }, e = ECONOMY) {
  const paid = 1 - e.cacheShare;
  const ai = {
    free: free * e.requests.free * paid * e.costLite * e.usdKzt,
    student: students * e.requests.student * paid * e.costMain * e.usdKzt,
    school: seats * e.requests.school * paid * e.costLite * e.usdKzt,
  };
  const studentPlan = PLANS.find((p) => p.id === "student");
  const schoolPlan = PLANS.find((p) => p.id === "school");
  const revenue = students * studentPlan.monthly + (seats * schoolPlan.perSeatYearly) / 12;
  const aiTotal = ai.free + ai.student + ai.school;
  const costs = aiTotal + e.fixed;
  return { ai, aiTotal, revenue, costs, profit: revenue - costs };
}
