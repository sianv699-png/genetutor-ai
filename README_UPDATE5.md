# GeneTutor — обновление 5: лимиты тарифов и кабинет преподавателя

## 1. Скопировать файлы (с заменой)
backend/school_models.py   (новый: таблицы подписок, лимитов и классов)
backend/plans.py           (новый: тарифы, лимиты, пробный период)
backend/classes_api.py     (новый: кабинет преподавателя)
backend/seed_demo.py       (теперь создаёт ещё и демо-преподавателя с классом)
frontend/app/teacher/page.js   (новая страница /teacher)
frontend/app/profile/page.js
frontend/app/pricing/page.js
frontend/app/login/page.js
frontend/app/analyze/page.js
frontend/app/agent/page.js
frontend/lib/pricing.js

## 2. Подключить в backend/main.py (4 правки)

а) В блок импортов наверху, ДО строки `Base.metadata.create_all(bind=engine)`:

    from plans import router as plans_router, use_quota
    from classes_api import router as classes_router

б) Рядом с остальными include_router (или сразу после app.add_middleware(...)):

    app.include_router(plans_router)
    app.include_router(classes_router)

в) Первой строкой внутри функции explain (эндпоинт /api/explain):

    use_quota(user.id, "explain")

г) Первой строкой внутри функции agent_chat (эндпоинт /api/agent):

    use_quota(user.id, "agent")

Новые таблицы (subscriptions, usage_events, classrooms, class_members) создадутся сами при запуске.

## 3. Пересоздать демо-данные
Из папки backend:  python seed_demo.py
- ученик:        demo@genetutor.kz / demo12345 (тариф «Студент», без лимитов)
- преподаватель: teacher@genetutor.kz / demo12345, класс «Генетика, 11 «А» (демо)», код DEMO11, 8 учеников

## 4. Меню (по желанию)
В frontend/components/Header.tsx в массив NAV:
    { href: "/pricing", label: "Тарифы" },
Кабинет преподавателя открывается из профиля («Мой класс» → «Я преподаватель») и со страницы тарифов.

## Как это работает
- Бесплатный тариф: 5 ИИ-объяснений и 10 сообщений репетитору в день (по UTC). Сверх лимита сервер
  отвечает 429, сайт показывает сообщение и ссылку на тарифы. Анализ и нейросеть без лимитов.
- «Студент»: пробный период 7 дней включается кнопкой на /pricing (один раз, без оплаты).
- Школа: преподаватель (кто создал класс) и ученики его классов получают доступ без лимитов.
- Выключить лимиты целиком (например, на время защиты): LIMITS_ENABLED=0 в .env.

## Проверка
1. Войти «Демо-преподаватель» → откроется /teacher с классом и таблицей учеников.
2. Зарегистрировать новый аккаунт → в профиле видно «Бесплатный, 0 из 5».
   Шесть раз нажать «Объяснить с помощью ИИ» → на шестой появится сообщение о лимите.
3. На /pricing нажать «Попробовать 7 дней бесплатно» → тариф станет «Студент».
4. В профиле нового аккаунта ввести код DEMO11 → ученик появится у преподавателя.
