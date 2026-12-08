import Link from "next/link";
import GuestDemo from "@/components/GuestDemo";
import { COURSE_MENU, FIRST_LESSON } from "@/lib/courseMenu";

// начало гена HBB; 20-й нуклеотид (A) на экране превращается в T — мутация серповидноклеточной анемии
const HBB = "ATGGTGCACCTGACTCCTGAGGAGAAG";
const MUT_INDEX = 19;
const CODONS = Array.from({ length: HBB.length / 3 }, (_, i) => HBB.slice(i * 3, i * 3 + 3));

const NT_COLOR: Record<string, string> = {
  A: "text-[#1d6ad2]",
  T: "text-[#c73a3a]",
  G: "text-[#16855a]",
  C: "text-[#c08a12]",
};

function Check() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <circle cx="8" cy="8" r="8" fill="#e3eefb" />
      <path d="m4.8 8.2 2 2 4.4-4.4" stroke="#1d6ad2" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function DnaStrand() {
  return (
    <div className="mt-12 flex flex-col items-center">
      <p
        className="mono flex flex-wrap justify-center gap-x-3 gap-y-1 text-xl font-semibold sm:text-3xl"
        role="img"
        aria-label="Начало гена HBB, в 20-й позиции аденин заменён на тимин"
      >
        {CODONS.map((codon, ci) => (
          <span
            key={ci}
            className={`rounded-lg px-1 ${ci === 6 ? "bg-white shadow-[0_0_0_1px_#dbe5f2]" : ""}`}
            aria-hidden="true"
          >
            {codon.split("").map((nt, ni) => {
              const i = ci * 3 + ni;
              if (i === MUT_INDEX) {
                return (
                  <span key={ni} className="gt-nt">
                    <span className={`gt-nt-old ${NT_COLOR.A}`}>A</span>
                    <span className="gt-nt-new">T</span>
                  </span>
                );
              }
              return (
                <span key={ni} className={`gt-nt ${NT_COLOR[nt]}`}>
                  {nt}
                </span>
              );
            })}
          </span>
        ))}
      </p>
      <p className="gt-appear mt-4 text-center text-sm text-[#5a6b84]" style={{ ["--gt-delay" as string]: "2s" }}>
        Одна буква в гене HBB, c.20A&gt;T: глутамат меняется на валин, и возникает серповидноклеточная анемия
      </p>
    </div>
  );
}

function LabPreview() {
  return (
    <div className="gt-appear relative mx-auto mt-14 max-w-4xl" style={{ ["--gt-delay" as string]: "2.3s" }}>
      {/* бейджи вокруг превью */}
      <div className="absolute -top-7 right-8 z-10 hidden items-center gap-2 rounded-2xl border border-[#dbe5f2] bg-white px-3 py-2 text-sm font-bold shadow-[0_12px_30px_-16px_rgba(20,35,59,0.4)] sm:flex">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#fff4d6] text-xs">XP</span>
        +40 XP за урок
      </div>
      <div className="absolute -bottom-6 left-8 z-10 hidden items-center gap-2 rounded-2xl border border-[#dbe5f2] bg-white px-3 py-2 text-sm font-bold shadow-[0_12px_30px_-16px_rgba(20,35,59,0.4)] sm:flex">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#e3eefb] text-xs text-[#1f64c4]">3</span>
        Открыт уровень «Студент»
      </div>

      <div className="overflow-hidden rounded-[1.75rem] border border-[#dbe5f2] bg-white shadow-[0_40px_80px_-40px_rgba(20,35,59,0.45)]">
        <div className="flex items-center gap-2 border-b border-[#dbe5f2] bg-[#f8fbfe] px-5 py-3">
          <span className="text-sm font-bold">Лаборатория</span>
          <span className="text-sm text-[#5a6b84]">Найденные мутации: 1</span>
        </div>
        <div className="grid gap-0 md:grid-cols-[1.4fr_1fr]">
          <div className="border-b border-[#dbe5f2] p-5 md:border-b-0 md:border-r">
            <div className="grid grid-cols-3 gap-3 text-sm sm:grid-cols-5">
              {[
                ["Позиция", "20"],
                ["Замена", "A → T"],
                ["Кодон", "GAG → GTG"],
                ["Аминокислота", "E → V"],
                ["Эффект", "миссенс"],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <p className="text-xs text-[#5a6b84]">{k}</p>
                  <p className="mono mt-1 truncate font-semibold">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-2xl bg-[#f4f8fc] p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-bold">Оценка нейросети GeneTutor</p>
                <p className="text-2xl font-extrabold text-[#1f64c4]">62%</p>
              </div>
              <div className="mt-3 h-2 rounded-full bg-[#dbe5f2]">
                <div className="h-2 w-[62%] rounded-full bg-[#1d6ad2]" />
              </div>
              <p className="mt-3 text-xs leading-5 text-[#5a6b84]">
                Сильнее всего повышает оценку типичность замены: BLOSUM62 −2, такая замена редко
                встречается в эволюции.
              </p>
            </div>
          </div>
          <div className="p-5">
            <p className="text-xs text-[#5a6b84]">Курс «Мутации», урок 1</p>
            <p className="mt-1 font-bold">Типы точечных мутаций</p>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {[
                ["Синонимичная", true],
                ["Миссенс", true],
                ["Нонсенс", true],
                ["Сдвиг рамки", false],
              ].map(([label, done]) => (
                <li key={label as string} className="flex items-center gap-2">
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold ${
                      done ? "bg-[#1d6ad2] text-white" : "border border-[#dbe5f2] text-transparent"
                    }`}
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  {label}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-[#5a6b84]">Квиз: 3 из 4 верно</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const AUDIENCES = [
  {
    who: "Школьникам",
    levels: "Уровни 1–2",
    text: "Что такое ДНК, гены и хромосомы, как из гена получается белок. Короткие уроки, квизы и XP за каждый шаг.",
  },
  {
    who: "Студентам",
    levels: "Уровень 3",
    text: "Типы мутаций, запись по HGVS, разбор реальных кейсов в лаборатории с вашими последовательностями.",
  },
  {
    who: "Медикам",
    levels: "Уровень 4",
    text: "FASTA-файлы, классификация вариантов по ACMG, ClinVar и то, как нейросеть оценивает патогенность.",
  },
  {
    who: "Преподавателям",
    levels: "Скоро",
    text: "Генератор тестов и лабораторных, отчёты по группе. Сейчас можно использовать кейсы и лабораторию на занятиях.",
  },
];

// обзор аналогов: что уже есть на рынке и чего не хватает для практики на настоящих генах
const ANALOGS = [
  {
    name: "Labster",
    kind: "Виртуальные лаборатории",
    plus: "Более 300 симуляций, в том числе по генетике и секвенированию",
    minus: "Готовые сценарии вместо своих данных; для вузов, от $5 000 в год",
  },
  {
    name: "Khan Academy и Khanmigo",
    kind: "Курсы и ИИ-репетитор",
    plus: "Бесплатные курсы и ИИ-репетитор за $4 в месяц",
    minus: "Общий репетитор по всем предметам, нет анализа последовательностей",
  },
  {
    name: "Learn.Genetics и HHMI BioInteractive",
    kind: "Анимации и интерактивы",
    plus: "Бесплатные материалы от университетов для школьников и учителей",
    minus: "Объясняют, но без личного прогресса и подстройки под ученика",
  },
  {
    name: "Stepik и BilimLand",
    kind: "Онлайн-курсы на русском и казахском",
    plus: "Теория, тесты и сертификаты на родном языке",
    minus: "Нет практики на настоящей ДНК и разбора конкретных мутаций",
  },
  {
    name: "PolyPhen-2, SIFT, AlphaMissense",
    kind: "Профессиональные инструменты",
    plus: "Точная оценка мутаций для исследователей и врачей",
    minus: "Не учат: нужна подготовка, интерфейс на английском, без учебных пояснений",
  },
];

const STEPS = [
  { title: "Выберите уровень", text: "Начните с основ ДНК или сразу с мутаций, если тема знакома." },
  { title: "Учитесь на практике", text: "Каждый урок заканчивается заданием в лаборатории на настоящей последовательности." },
  { title: "Открывайте новое", text: "За квизы начисляется XP, а пройденный курс открывает следующий уровень." },
];

export default function Home() {
  return (
    <main className="w-full min-w-0 overflow-x-hidden">
      {/* первый экран */}
      <section className="relative px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(60%_60%_at_50%_0%,#dcebfb_0%,rgba(244,248,252,0)_70%)]"
          aria-hidden="true"
        />
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex rounded-full border border-[#dbe5f2] bg-white px-4 py-1.5 text-sm font-semibold text-[#1f64c4]">
            Для школьников, студентов и медиков
          </p>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-6xl">
            Учим генетику
            <br />
            на настоящей ДНК
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-[#5a6b84] sm:text-lg">
            Курсы от основ до анализа мутаций, лаборатория с собственной нейросетью и ИИ-репетитор,
            который объясняет простыми словами.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="btn btn-primary">
              Начать бесплатно
            </Link>
            <Link href="#try" className="btn btn-ghost">
              Попробовать без регистрации
            </Link>
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-[#5a6b84]">
            <li className="flex items-center gap-2">
              <Check /> 4 уровня сложности
            </li>
            <li className="flex items-center gap-2">
              <Check /> Загрузка FASTA-файлов
            </li>
            <li className="flex items-center gap-2">
              <Check /> Нейросеть, обученная на ClinVar
            </li>
          </ul>
        </div>

        <DnaStrand />
        <LabPreview />
      </section>

      {/* для кого */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">
          Один путь от первого урока до анализа вариантов
        </h2>
        <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {AUDIENCES.map((a) => (
            <div key={a.who} className="border-t border-[#dbe5f2] pt-5">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-xl font-bold">{a.who}</h3>
                <span className="text-sm font-semibold text-[#1d6ad2]">{a.levels}</span>
              </div>
              <p className="mt-2 max-w-md leading-7 text-[#5a6b84]">{a.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* сравнение с аналогами */}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
          Чем мы отличаемся от аналогов
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-[#5a6b84]">
          Учебные платформы объясняют генетику, но не дают разбирать настоящие последовательности.
          Профессиональные инструменты оценивают мутации, но не учат. GeneTutor соединяет обе части.
        </p>
        <div className="mt-10 overflow-hidden rounded-3xl border border-[#dbe5f2] bg-white">
          <div className="hidden grid-cols-[1.1fr_1fr_1fr] gap-6 border-b border-[#dbe5f2] bg-[#f8fbfe] px-6 py-3 text-sm font-semibold text-[#5a6b84] md:grid">
            <span>Решение</span>
            <span>Сильная сторона</span>
            <span>Чего не хватает</span>
          </div>
          <ul>
            {ANALOGS.map((a) => (
              <li
                key={a.name}
                className="grid gap-2 border-b border-[#dbe5f2] px-6 py-5 md:grid-cols-[1.1fr_1fr_1fr] md:gap-6"
              >
                <div>
                  <p className="font-bold">{a.name}</p>
                  <p className="text-sm text-[#5a6b84]">{a.kind}</p>
                </div>
                <p className="text-sm leading-6">{a.plus}</p>
                <p className="text-sm leading-6 text-[#5a6b84]">{a.minus}</p>
              </li>
            ))}
            <li className="grid gap-2 bg-[#1d6ad2] px-6 py-5 text-white md:grid-cols-[1.1fr_1fr_1fr] md:gap-6">
              <div>
                <p className="font-bold">GeneTutor AI</p>
                <p className="text-sm text-white/90">Учебная лаборатория с ИИ</p>
              </div>
              <p className="text-sm leading-6 md:col-span-2">
                Анализ настоящих последовательностей и FASTA-файлов, собственная нейросеть с
                объяснением оценки, ИИ-репетитор, курсы по уровням и прогресс — на русском языке.
              </p>
            </li>
          </ul>
        </div>
        <p className="mt-3 text-xs text-[#5a6b84]">Цены и возможности по открытым данным сайтов, ноябрь 2026.</p>
      </section>

      {/* как это работает */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Как это работает</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[#1d6ad2] font-extrabold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 max-w-xs leading-7 text-[#5a6b84]">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* курсы лестницей */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="max-w-lg text-3xl font-extrabold tracking-tight sm:text-4xl">
            Четыре ступени, каждая открывает следующую
          </h2>
          <Link href="/courses" className="btn btn-ghost btn-sm">
            Все курсы
          </Link>
        </div>
        <ol className="mt-10 grid items-end gap-4 md:grid-cols-4">
          {COURSE_MENU.map((c, i) => (
            <li key={c.id}>
              <Link
                href={`/courses#level-${c.level}`}
                className="group flex flex-col justify-between rounded-3xl border border-[#dbe5f2] bg-white p-5 transition-colors hover:border-[#1d6ad2] md:min-h-[var(--h)]"
                style={{ ["--h" as string]: `${200 + i * 56}px` }}
              >
                <span
                  className="text-5xl font-extrabold leading-none text-[#cfe0f6] transition-colors group-hover:text-[#1d6ad2] md:text-6xl"
                  aria-hidden="true"
                >
                  {c.level}
                </span>
                <span className="mt-8 text-sm font-semibold text-[#1d6ad2]">
                  Уровень {c.level}, {c.name}
                </span>
                <span className="mt-2 text-xl font-bold group-hover:text-[#1f64c4]">{c.title}</span>
                <span className="mt-2 text-sm leading-6 text-[#5a6b84]">{c.note}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* демо без регистрации (секция с id="try") */}
      <div className="bg-white">
        <GuestDemo />
      </div>

      {/* призыв */}
      <section className="py-20">
        <div className="mx-5 flex max-w-6xl sm:mx-8 xl:mx-auto flex-col items-start justify-between gap-6 rounded-[2rem] bg-[#1d6ad2] p-8 text-white sm:p-12 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">Первый урок займёт 7 минут</h2>
            <p className="mt-2 max-w-md leading-7 text-white/90">
              Узнайте, как устроена ДНК, ответьте на четыре вопроса и получите первые XP.
            </p>
          </div>
          <Link
            href={FIRST_LESSON}
            className="btn shrink-0 bg-white text-[#1f64c4] hover:bg-[#e3eefb]"
          >
            Начать первый урок
          </Link>
        </div>
      </section>

      {/* подвал */}
      <footer className="border-t border-[#dbe5f2] py-10">
        <div className="mx-auto flex max-w-6xl px-5 sm:px-8 flex-col justify-between gap-6 text-sm text-[#5a6b84] md:flex-row">
          <div>
            <p className="font-extrabold text-[#14233b]">GeneTutor</p>
            <p className="mt-2 max-w-sm leading-6">
              Учебная платформа по генетике. Оценки модели и ответы ИИ не являются диагнозом и не
              заменяют консультацию врача-генетика.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Ссылки в подвале">
            <Link href="/courses" className="hover:text-[#1d6ad2]">Курсы</Link>
            <Link href="/analyze" className="hover:text-[#1d6ad2]">Лаборатория</Link>
            <Link href="/cases" className="hover:text-[#1d6ad2]">Кейсы</Link>
            <Link href="/agent" className="hover:text-[#1d6ad2]">ИИ-репетитор</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
