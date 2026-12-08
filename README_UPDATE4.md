# GeneTutor — обновление 4: страница «Тарифы»

## Установка
1. Скопировать:
   frontend/app/pricing/page.js  (новая страница /pricing)
   frontend/lib/pricing.js       (все цены и допущения)
2. Добавить ссылку в меню. В frontend/components/Header.tsx в массив NAV дописать строку:
       { href: "/pricing", label: "Тарифы" },
3. Открыть http://localhost:3000/pricing

## Как менять цифры
Всё в frontend/lib/pricing.js:
- PLANS — цены и списки возможностей;
- COMPARE — таблица сравнения;
- ECONOMY — курс доллара, стоимость ИИ-запроса, доля кэша, запросы в месяц, хостинг;
- CONTACT_EMAIL — почта для заявок от школ (пока пусто, кнопка ведёт на регистрацию).

## Откуда цифры
- Стоимость ИИ: цены Gemini API (paid tier) на ноябрь 2026 —
  gemini-3.5-flash $1.50 / $9.00, gemini-3.1-flash-lite $0.25 / $1.50 за 1 млн токенов
  (https://ai.google.dev/gemini-api/docs/pricing).
- Цены тарифов, число запросов, доля кэша, хостинг и курс — наши допущения.
  Их нужно согласовать с экономистом команды.
