# Profito — Technical Audit Report (Phase 1)

Дата: 14.12.2026 · Режим: лише аналіз (код, БД, конфігурація не змінювалися; створено тільки цей файл)
Гілка/коміт, що аналізувалися: `main` @ `c3b227e`

## 0. Як читати цей документ

Кожне твердження має позначку:

- **[ФАКТ]** — перевірено безпосередньо в коді, міграціях або конфігурації репозиторію (вказано файл).
- **[ПРИПУЩЕННЯ]** — логічний висновок або гіпотеза, яку не вдалося підтвердити даними. Потребує перевірки.
- **[НЕ ПЕРЕВІРЕНО]** — те, що вимагає доступу, якого в цьому аудиті не було.

### Ключове обмеження аудиту: фактична БД не перевірена

- **[ФАКТ]** Репозиторій прив'язаний до Supabase-проєкту `qllzhvbakwiuhrywsimk` (`supabase/config.toml`, `supabase/.temp/project-ref`).
- **[ФАКТ]** Supabase-конектор цієї сесії бачить лише один інший проєкт (`Litla Hetjan EU`, `roctjnpucbwavrvjqdia`). Звернення до `qllzhvbakwiuhrywsimk` повернуло `permission denied`. Той інший проєкт не стосується Profito, я його не досліджував.
- **[НЕ ПЕРЕВІРЕНО]** Фактичні таблиці, колонки, RLS-політики, функції та дані production-БД. Розділ C побудовано на міграціях із репозиторію та згенерованих типах, тобто це **очікувана** схема, а не підтверджена.
- Це прямо стосується критичної проблеми `expense_type` (див. 9.2): без доступу до реальної БД її першопричину встановити неможливо.

---

## A. Current Architecture

### A.1 Фактичний стек [ФАКТ]

| Компонент | Реальність | Джерело |
|---|---|---|
| Фреймворк | TanStack Start (SSR) + TanStack Router (file-based), React 19, TypeScript | `package.json`, `src/routes/` |
| UI | shadcn/ui (Radix), Tailwind v4, Recharts | `package.json`, `src/components/ui/` |
| Дані на клієнті | TanStack Query | `package.json` |
| Backend | Supabase (Postgres, Auth, Storage, 1 Edge Function) | `supabase/` |
| Хостинг | **Hostinger + Phusion Passenger** (скрипт `patch-server-bundle.js` генерує `server.cjs`). Згадки про Vercel у репозиторії немає | `scripts/patch-server-bundle.js`, `start-server.js` |
| Менеджер пакетів | і `bun.lock`, і `package-lock.json` одночасно | корінь |
| i18n | Дві паралельні системи (див. розділ 8) | `src/shared/i18n/` |
| Тести / CI | **Відсутні**: немає тестових файлів, немає `.github/`, немає test-скрипта в `package.json` | корінь |

Домен `profito.learneo.space` у репозиторії не фігурує. [НЕ ПЕРЕВІРЕНО], чи він вказує на Hostinger-деплой.

### A.2 Структура

- **[ФАКТ]** Є feature-структура `src/features/*` і `src/shared/*`, як вимагає `CLAUDE.md`. Але вона дотримана лише частково (див. E).
- **[ФАКТ]** Серверної логіки практично немає. Є `requireSupabaseAuth` middleware та `supabaseAdmin` (service role), але **жодна server function їх не використовує** (grep по `createServerFn`, `supabaseAdmin` поза `shared/supabase` порожній). Фактично це SPA, що ходить у Supabase напряму з браузера під RLS.
- **[ФАКТ]** Захист маршрутів `/_authenticated` виконується на клієнті (`beforeLoad` одразу виходить на сервері: `if (typeof window === "undefined") return;`). Дані захищає RLS, а не сервер.
- **[ФАКТ]** Найбільші файли, де змішано UI і розрахунки: `properties.$propertyId.tsx` (1531 рядок), `PropertyFormDialog.tsx` (1158), `dashboard.tsx` (1049), `start.tsx` (1035), `calculator.tsx` (814).

### A.3 Невідповідність документу передачі

- Документ називає файл `ua.json`. Фактично локаль `uk` (`uk.ts`, `uk.json`).
- Документ припускає Vercel/Hostinger. Фактично налаштовано лише Hostinger.

---

## B. Existing Features

| Модуль | Стан | Примітки |
|---|---|---|
| Auth (email + Google, reset) | Реалізовано [ФАКТ] | `profiles` створюється тригером `handle_new_user` |
| Onboarding до реєстрації (`/start`) | Реалізовано [ФАКТ] | чернетка в `sessionStorage`, потім `createProperty` після входу |
| Dashboard | Реалізовано [ФАКТ] | агрегація в `dashboard.ts` + розрахунки в самому `dashboard.tsx` |
| Properties (CRUD, фото, історія вартості, оренда) | Реалізовано [ФАКТ] | значна частина даних лежить у JSONB `metadata` |
| Tenants | Реалізовано [ФАКТ] | перевірка перетину періодів лише на фронтенді |
| Expenses + recurring | Реалізовано з вадами [ФАКТ] | див. C.4 (автогенерація, ймовірно, не працює) |
| Income | Частково [ФАКТ] | записується лише з `UpdateRentDialog`; основне джерело доходу — `rentPeriods` у JSON |
| Investment Timeline | Реалізовано з вадами [ФАКТ] | `investment_events`, див. D.7 |
| Mortgages | Зберігаються, але **не впливають на аналітику** [ФАКТ] | див. D.5 |
| Analytics (портфель + об'єкт) | Реалізовано з неузгодженістю формул [ФАКТ] | розділ D |
| Calculator | Реалізовано [ФАКТ] | `simulate()` у `finance.ts` |
| Inflation | Таблиця + Edge Function + real return [ФАКТ] | методика некоректна, див. D.6 |
| Currency conversion (налаштування) | Реалізовано, **небезпечно** [ФАКТ] | див. D.8 |
| Demo data | Реалізовано [ФАКТ] | `demo.ts` |
| Export / Import (Settings) | Є [ФАКТ] | прямі `supabase.from(...).upsert` у `settings.tsx` |
| `leases` | **Таблиця є, UI/логіки немає** [ФАКТ] | `createLease`/`listLeases` ніде не викликаються |
| `ai-estimates.ts` | Заглушка (завжди `null`) [ФАКТ] | |
| `roi.ts` (`calculateRoi`) | **Мертвий код** [ФАКТ] | не імпортується |
| Assets / Liabilities / Accounts / Transactions / FX-історія | **Відсутні** [ФАКТ] | це цілі Phase 3 |

---

## C. Database Audit

> Основа: 31 міграція + `src/shared/supabase/types.ts`. Живу БД не перевірено (див. розділ 0).

### C.1 Очікувані таблиці [ФАКТ за міграціями]

`profiles`, `properties`, `mortgages`, `income`, `expenses`, `recurring_expenses`, `investment_events`, `country_inflation`, `tax_categories`, `tenants`, `leases`; storage-бакети `property-photos`, `documents`. Всі таблиці користувача мають `user_id` + RLS `auth.uid() = user_id` — це добра база для multi-user.

### C.2 Проблеми міграцій

1. **Міграції не відтворюються з нуля [ФАКТ].**
   - `recurring_expenses` створюється двічі без `IF NOT EXISTS` (`20260531000000` і `20260602225115`).
   - `country_inflation` створюється тричі (`20260602160000`, `…230132`; між ними порожній `20260602161716`), зі **різними схемами** (`inflation_rate` NOT NULL проти `value` + додана колонка `inflation_rate DEFAULT 0`).
   - `investment_events` створюється двічі.
   - Наслідок: `supabase db reset` / нове середовище / staging впадуть. Історія міграцій у репозиторії не є джерелом істини для схеми.
2. Дубльовані порожні/повторні міграції (`lease_start` ×2, `lease_end` ×2, `country_inflation` ×2) [ФАКТ] — ознака ручних запусків через різні інструменти (Lovable/SQL-редактор/CLI) [ПРИПУЩЕННЯ].
3. **Міграції `expense_type` немає взагалі [ФАКТ].** Ні в `supabase/migrations/`, ні в `types.ts`, ні в коді (`grep expense_type` порожній), ні в жодній гілці репозиторію (`main`, робоча гілка). Тобто робота, описана в документі передачі як «виконана», у цьому репозиторії **відсутня**. Можливі пояснення — у 9.2.

### C.3 Дублювання та суперечності в схемі

| Проблема | Деталі | Статус |
|---|---|---|
| Площа | `area_sqm numeric` (міграція 1) і `area numeric(10,2)` (Iceland MVP) — дві колонки для одного | [ФАКТ] |
| Тип об'єкта | `property_type` додається двічі (різні default) | [ФАКТ] |
| Вартість | `current_value`, `estimated_value` у колонках **і** `metadata.property_value_history` у JSON | [ФАКТ] |
| Оренда | `properties.estimated_monthly_rent`, `metadata.rentPeriods`, `tenants.rent_amount`, `leases.rent_amount`, `income` — **п'ять** місць | [ФАКТ] |
| Договір оренди | `tenants.lease_start/lease_end/status/rent_amount` і окрема `leases` (не використовується) | [ФАКТ] |
| Валюта | `profiles.currency` (default `USD`), `properties.currency` (default `ISK`), `leases.currency` (default `USD`); сума в `income`/`expenses`/`mortgages` без валюти | [ФАКТ] |
| Статуси | `tenants.status` — `text` без CHECK; `usage_status` має CHECK; `investment_events.event_type` — вільний `text` | [ФАКТ] |
| Фото | `photo_url` + `photos text[]` | [ФАКТ] |
| Документи | `properties.documents jsonb`, `tenants.documents jsonb` (немає таблиці документів) | [ФАКТ] |

### C.4 Функції та безпека

- **`process_recurring_expenses` [ФАКТ]:**
  - Остання версія (`20260715162421`) перезаписана без `SET search_path` та **без перевірки `auth.uid()`**, яка була додана в `20260602224458`. Це регрес безпеки: `SECURITY DEFINER` функція приймає довільний `p_user_id`.
  - Водночас ланцюжок REVOKE-міграцій залишив EXECUTE лише в `service_role`. `CREATE OR REPLACE` ACL не скидає. Клієнт викликає `supabase.rpc("process_recurring_expenses")` під роллю `authenticated` і **ігнорує помилку** (`expenses.ts:listExpenses`).
  - **[ПРИПУЩЕННЯ]** У живій БД автогенерація регулярних витрат не працює (або працює лише там, де хтось вручну дав GRANT). Перевірити ACL у production.
- **Подвійний облік першого платежу [ФАКТ]:** `createRecurringExpense` вставляє витрату на `start_date`, а `last_generated_date` за замовчуванням `CURRENT_DATE` (якщо клієнт не передав інше) — порядок залежить від того, що передає форма. Потребує перевірки на даних.
- **Фото [ФАКТ]:** ліміт 1 МБ лише на клієнті; бакет приватний, політики за префіксом `user_id/` — коректно.
- **Інфляція [ФАКТ]:** публічне читання допустиме; запис лише service role. Автентифікацію виклику Edge Function `fetch-inflation` не перевірено [НЕ ПЕРЕВІРЕНО].
- **Типи [ФАКТ]:** `src/shared/supabase/types.ts` (позначений «auto-generated») і порожній за таблицями `database.types.ts` — два файли. У коді численні `as unknown as Tenant`, `as never`, `as any`, бо типи не покривають усі колонки (напр. поля `tenants`). Це симптом проблеми «ручного оновлення типів» з документа (розділ 9 передачі).

### C.5 Що відсутнє для цілі «Wealth Management» [ФАКТ]

Немає: активів як сутності, оцінок як окремої історії (лише JSON), зобов'язань (є `mortgages`, прив'язана до `properties`), рахунків, транзакцій (є `income`/`expenses`, прив'язані до property), курсів валют, індексів інфляції у форматі індексу (є лише річна ставка %), audit log (є `investment_events`, але це не аудит).

---

## D. Financial Logic Audit

### D.1 Карта розрахунків: одна метрика — кілька формул [ФАКТ]

Розрахунки розкидані по `finance.ts`, `health.ts`, `dashboard.ts`, `dashboard.tsx`, `analytics.tsx`, `properties.$propertyId.tsx`, `properties.$propertyId.analytics.tsx`, `calculator.tsx`. Вимога документа «одна метрика — одне джерело» **не виконується**. Конкретні розбіжності:

| # | Метрика | Розбіжність | Статус |
|---|---|---|---|
| D.1.1 | Поточна вартість | `dashboard.ts`: `current_value ?? purchase_price` (ігнорує `estimated_value`). `analytics.tsx` і сторінка об'єкта: `estimated_value ?? current_value ?? purchase_price`. Плюс `mapProperty` перезаписує `estimated_value` останнім записом `property_value_history`. Тобто Total Value на Dashboard і Portfolio Value в Analytics можуть різнитися | ФАКТ |
| D.1.2 | Місячний дохід | Dashboard (портфель): дохід поточного **календарного місяця** з `rentPeriods`. Per-property: `getActiveRent` (теоретична оренда) або сума `income` за 90 днів / кількість «активних місяців». Analytics: сума `income` **за весь час**. Три різні визначення | ФАКТ |
| D.1.3 | Місячні витрати | Портфель: витрати поточного (частково завершеного) місяця. Per-property: сума за 90 днів / кількість місяців, у яких є хоч один запис. Розріджені витрати завищуються, поточний місяць занижується. Дохід — повний місяць, витрати — неповний: перекіс | ФАКТ |
| D.1.4 | ROI | `finance.roi` = річний cash flow / (ціна + ремонт). Cash flow за місяць ×12 (екстраполяція одного/трьох місяців). Портфельний ROI = сума per-property CF ×12, а Dashboard «Net Cash Flow» бере інший розрахунок (поточний місяць) | ФАКТ |
| D.1.5 | Capital growth | Analytics: `value − purchase_price`. Сторінка об'єкта: `(value − (price + renovation)) / (price + renovation)`. Різні бази | ФАКТ |
| D.1.6 | Вкладений капітал | Усюди `purchase_price + renovation_cost`. Витрати на капітальні покращення, внесені як звичайні `expenses`, **зменшують cash flow** замість збільшення бази (розділення operating/capital не реалізовано) | ФАКТ |

### D.2 Джерело істини для оренди (ймовірна першопричина «$407 замість $420») [ФАКТ + ПРИПУЩЕННЯ]

[ФАКТ] Фактична оренда зберігається та читається з п'яти місць (див. C.3). Ключові механізми розбіжності:

1. `TenantFormDialog` (рядки ~115, ~307) **автоматично підставляє `property.estimated_monthly_rent` у `rent_amount` орендаря**. Це пряме порушення прийнятого рішення «ринкова оцінка ≠ договірна оренда».
2. `UpdateRentDialog` синхронізує `estimated_monthly_rent` з **останнім** періодом `rentPeriods` (рядки ~119, ~179), тобто ринкова оцінка і фактична оренда перезаписують одна одну. При цьому створюється запис у `income`.
3. `dashboard.ts` / сторінка об'єкта читають `getActiveRent` (з JSON), аналітика — `income`, форма орендаря — `tenants.rent_amount`. Жодна з цих величин не гарантує збігу з іншою.
4. **[ФАКТ]** `recalculatePortfolioCurrency` (`conversion.ts`) множить на курс `purchase_price`, `estimated_value`, `current_value`, `estimated_monthly_rent`, `renovation_cost`, `mortgages`, `expenses`, `income`, але **не чіпає** `metadata.rentPeriods`, `metadata.property_value_history`, `tenants.rent_amount`, `tenants.security_deposit`, `leases`, `recurring_expenses.amount`, `investment_events.amount`.
5. **[ПРИПУЩЕННЯ, найімовірніша гіпотеза]** Відношення 407/420 ≈ 0,969 схоже на курс між двома валютами. Якщо користувач хоч раз змінював валюту профілю, `estimated_monthly_rent` (і `income`) були перераховані, а `rentPeriods` і `tenants.rent_amount` залишилися 420 (або навпаки). Це точно пояснило б «різні місця показують різне». **Потребує перевірки на реальних даних** (порівняти значення в `properties.estimated_monthly_rent`, `metadata.rentPeriods`, `tenants.rent_amount`, `income` для цього об'єкта).
6. Виправляти відображення не можна: потрібна одна модель оренди (Lease як джерело істини, див. розділ G).

### D.3 Cash-on-Cash, Cap rate, Payback

- **Cash-on-Cash [ФАКТ]:** назва в `roi.ts` (мертвий код); `finance.roi` рахує cash flow / **повна** вартість без урахування боргу, тобто для об'єкта з іпотекою це не cash-on-cash. Власні кошти (down payment) у моделі даних відсутні.
- **Cap rate [ФАКТ]:** NOI = дохід − **усі** витрати. Якщо користувач вносить іпотечний платіж як витрату категорії `mortgage` (так робить `demo.ts`), він потрапляє в NOI, що методологічно хибно (NOI виключає обслуговування боргу).
- **Payback [ФАКТ]:** `invested / annualCF`, лише якщо CF > 0. Використовує екстрапольований CF ×12, не враховує зростання оренди, іпотеку, продаж. Для користувача це «орієнтир», але не коректний показник — потребує назви/пояснення.
- **IRR на сторінці об'єкта [ФАКТ]:** фіксований горизонт 10 років, постійний CF, у кінці додається `currentValue` як вихід. Припущення «продаж за поточною оцінкою через 10 років» не показується користувачу. Це не XIRR за фактичними датами, а модель. Для калькулятора (`simulate`) логіка послідовніша, але теж спрощена (термінальна вартість не за вирахуванням залишку кредиту — **залишок іпотеки при продажу не віднімається**, IRR завищений для leveraged-сценаріїв).

### D.4 Іпотека і зобов'язання

- **[ФАКТ]** Таблиця `mortgages` зберігається і редагується (`PropertyFormDialog`), але `dashboard.ts`, `analytics.tsx`, `health.ts` її **не використовують**. Тобто cash flow, ROI, Net Worth не враховують іпотеку, якщо її платежі не внесено вручну як витрату.
- **[ФАКТ]** Платіж = повна «витрата». Тіло кредиту зменшує борг, а не капітал; витрати на відсотки і тіло розділити неможливо (немає графіка платежів, залишку).
- **[ФАКТ]** `calcMonthlyPayment` (mortgages.ts) і `monthlyMortgagePayment` (finance.ts) — **дві реалізації однієї формули** (математично еквівалентні).

### D.5 Health Score [ФАКТ]

Детермінований (30/25/20/15/10 балів). Використовує ROI ≥ 6 % і суму сигналів. Прийнятно для «спокійного» UX, але: поріг 6 % захардкоджено, ROI рахується від екстрапольованого CF, мітки англійською в логіці (`healthLabelText`), а повідомлення сигналів — теж.

### D.6 Real return / інфляція [ФАКТ]

- `realTotalReturn = nominal − inflation` (наближення Фішера), де `inflation` — **остання річна ставка** (`country_inflation` за останній місяць) застосована до всього періоду володіння. Якщо об'єкт куплено 5 років тому, віднімається інфляція лише одного року. Метрика некоректна за визначенням документа (Real = купівельна спроможність, базовий період, індекс).
- Зважування за `purchase_price` без урахування валюти (різні країни/валюти складаються некоректно).
- Дані — YoY %, не індекс; для коректного Real Net Worth потрібен індекс (CPI) та базова дата. Нинішня структура цього не дає.
- Позитив: принцип «інфляція не змінює номінальні значення» дотримано [ФАКТ].

### D.7 Investment Timeline [ФАКТ]

- `investment_events` пишуться клієнтом, «fire and forget» (`createEvent(...).catch(console.error)`), поза транзакцією з основною операцією. Можливі «осиротілі» або відсутні події [ПРИПУЩЕННЯ щодо частоти].
- **Дублі:** подія `property_value_updated` створюється при кожній різниці `existing.estimated_value !== updated.estimated_value`. Помилкова зміна і її відкат дають дві події — **за дизайном**, механізму скасування/коригування немає. Є `old_amount`, але немає `source`, `reverses_event_id`, статусу.
- **Видалені витрати лишаються [ФАКТ]:** `deleteExpense` не видаляє і не позначає подію; у метаданих `expense_added` немає `expense_id` (лише `category`), тож пов'язати подію з витратою неможливо.
- **Події, яких не має бути за рішенням [ФАКТ]:** `property_photo_added`, `property_updated` (зміна обкладинки) створюються і потрапляють у фільтр `property`.
- Опис подій містить захардкоджений `$` (`Rent changed from $…`), ігноруючи валюту.
- `event_type` — вільний текст без enum/CHECK; перелік типів дублюється у `events.ts` (mapping/important), а не в БД.
- Відсутні події: продаж, зміна боргу, капітальні покращення, отримання оренди.

### D.8 Валюти [ФАКТ]

- `Money` форматує всі суми в **валюті профілю**, ігноруючи `properties.currency`. Агрегація портфеля складає суми різних валют без конвертації.
- Зміна валюти профілю викликає `recalculatePortfolioCurrency`: **незворотне масове перезаписування історичних сум** за **поточним** курсом (`open.er-api.com`, виклик із браузера), N окремих `UPDATE` без транзакції. Помилка посередині лишає БД частково перерахованою. Втрачається оригінальна сума і валюта, історичні курси неможливі.
- Це пряма суперечність вимозі «Original Currency / Base Currency / Historical Exchange Rates» і «не видаляти дані».
- Різні дефолти валюти (`USD` / `ISK`) у профілі, об'єкті, договорі.

### D.9 Rental Performance / розрахунки оренди

- Ринкова оренда (`estimated_monthly_rent`) і фактична оренда змішані в одному полі (див. D.2). Блок Rental Performance не може достовірно показати «Your Rent vs Market», бо обидва значення синхронізуються між собою.

---

## E. Technical Debt

Пріоритет: **P0** — ризик даних/безпеки, **P1** — блокує нову модель, **P2** — якість.

| # | Пріоритет | Проблема | Статус |
|---|---|---|---|
| E1 | P0 | Невідомо, яка БД є production і чи збігається вона зі схемою репозиторію. `expense_type` відсутній у репозиторії | ФАКТ / НЕ ПЕРЕВІРЕНО |
| E2 | P0 | `recalculatePortfolioCurrency` — незворотне перезаписування історії, неатомарне, часткове покриття таблиць | ФАКТ |
| E3 | P0 | `process_recurring_expenses`: регрес безпеки (нема перевірки `auth.uid()`) + ймовірно нерабочий через REVOKE; помилка ігнорується | ФАКТ + ПРИПУЩЕННЯ |
| E4 | P0 | Міграції не відтворюються з нуля | ФАКТ |
| E5 | P1 | П'ять джерел оренди; JSONB `metadata` як сховище бізнес-даних (rentPeriods, value history, strategy) без схеми/обмежень/RLS-гранулярності | ФАКТ |
| E6 | P1 | Розрахунки дублюються в React-компонентах (`dashboard.tsx`, `properties.$propertyId.tsx`, `analytics.tsx`) | ФАКТ |
| E7 | P1 | Перетин оренди перевіряється лише на клієнті (читає всіх орендарів і порівнює в браузері). Немає EXCLUDE-constraint, гонки можливі. Також «один активний орендар» — лише клієнтська перевірка | ФАКТ |
| E8 | P1 | Contracts (Zod) **не використовуються ніде** (grep порожній). Вони й розходяться з БД: `usage_status` `"renovation"` проти `"renovating"`, `frequency` без `quarterly`, `area` проти `area_sqm`, відсутні поля оренди. Тобто «контракти для мобільного застосунку» — декоративні | ФАКТ |
| E9 | P1 | Порушення правила «без Supabase у UI-компонентах»: `settings.tsx` (імпорт/експорт, прямі `from(...).upsert`), маршрути з auth-викликами; `TenantFormDialog` динамічно імпортує сервіс та фільтрує дані в компоненті | ФАКТ |
| E10 | P1 | Сервіс `properties.ts` змішує мапінг JSON-метаданих, події, збереження фото; `updateProperty` робить зайвий `getProperty` та неатомарні подвійні записи | ФАКТ |
| E11 | P2 | Дубльовані хуки: `hooks/use-property-photo.ts` і `features/properties/hooks/…`; `hooks/useInflation.ts` і `features/settings/hooks/…` | ФАКТ |
| E12 | P2 | Мертвий код: `roi.ts`, `ai-estimates.ts`, `leases`/`createLease`/`listLeases`, `syncPropertyRentalStart` (не експортується) | ФАКТ |
| E13 | P2 | Немає тестів і CI; `CLAUDE.md` забороняє автозапуск build/test, фінансові формули без жодного тесту | ФАКТ |
| E14 | P2 | Типи Supabase оновлюються вручну/частково; два файли типів; численні `as any`/`as never` | ФАКТ |
| E15 | P2 | Подвійний lock-файл (bun + npm); у `.agents/` мають значення вказівки на локальні шляхи macOS | ФАКТ |
| E16 | P2 | Валідація розмірів/типів файлів лише на клієнті; обробка WebP/оптимізація зображень відсутня (є `browser-image-compression`, ліміт 1 МБ) | ФАКТ |

---

## F. Reusability Assessment

### Залишаємо (з мінімальними змінами)
- Каркас: TanStack Start + Supabase + shadcn/Tailwind, feature-структура, дизайн-система (`components/shared`, `ui`). Причина: працює, відповідає візуальному напрямку.
- Auth, `profiles`, тригер `handle_new_user`, патерн RLS `user_id = auth.uid()`. Причина: готова основа multi-user.
- `finance.ts`: `monthlyMortgagePayment`, `irr`, `inflationAdjusted`, `simulate` як ядро чистих функцій (UI-free, тестованих). Причина: вже відокремлені від UI.
- Storage-політики для фото та документів (за префіксом `user_id`).
- Таблиця `country_inflation` та Edge Function як адаптер інфляції (після виправлення методики).
- Onboarding-підхід (`/start` → чернетка → реєстрація), демо-дані.
- Галерея фото (з доробками).

### Рефакторимо
- Фінансові розрахунки → єдиний модуль `analytics/logic` + SQL-views/функції; прибрати копії з компонентів (D.1).
- Оренда/орендарі/договори → модель Lease (E5, D.2, E7).
- Витрати → розділення operating/capital + прив'язка подій (D.7).
- Історія вартості → таблиця оцінок з джерелом і типом достовірності (з JSON `property_value_history`).
- `investment_events` → append-only журнал із коригуючими записами.
- Іпотека → Liability з залишком і графіком, включення в Net Worth.
- Валюти → original currency у кожному записі + таблиця курсів; прибрати масове перезаписування.
- i18n → одна система з автоперевіркою ключів.
- Zod-contracts → реально використовувати в сервісах або видалити.
- Міграції → «baseline» з реальної БД (див. H).

### Прибираємо (після погодження)
- `recalculatePortfolioCurrency` у нинішньому вигляді.
- Мертвий код (`roi.ts`, `ai-estimates.ts` — або залишити як заготовку для Phase 6, `syncPropertyRentalStart`).
- Дублі хуків, подвійний lock-файл.
- Дублі колонок (`area`/`area_sqm`, повторні `property_type`) — лише після міграції даних.
- Події `property_photo_added` / cover.

---

## 8. Локалізація (деталі до пунктів E / документа §3.9)

- **[ФАКТ]** Дві системи одночасно: кастомна `en.ts`/`uk.ts`/`is.ts` (≈820/820/77 ключів) та i18next `locales/*.json` (по 41 ключу, ініціалізація в `config.ts`). Одне з них, імовірно, застаріле [ПРИПУЩЕННЯ]; потрібно підтвердити, яка активна для кожного компонента.
- **[ФАКТ]** `en.ts` і `uk.ts` мають однаковий набір ключів (0 відсутніх), тобто «неповний український переклад» — це не відсутні ключі, а (a) **захардкоджені рядки в компонентах**, (b) можливі значення, що збігаються з англійськими [ПРИПУЩЕННЯ].
- **[ФАКТ]** Приклади захардкоджених текстів: заголовки `analytics.tsx` («Investment Analytics», «Investment Snapshot», «Not enough data yet»), `healthLabelText`, сигнали health score, повідомлення помилок у `TenantFormDialog`, описи подій (`"Rent Increased"`, `"Photos Added"`); водночас `USAGE_STATUS_LABELS` захардкоджені українською. Знайдено ≥ 92 англомовних атрибутів (`placeholder/title/label/toast`) за грубим grep.
- **[ФАКТ]** Ісландська (`is.ts`) має лише 77 ключів із ≈820 — де-факто неповна.
- **[ФАКТ]** Приблизно 277 ключів `en.ts` не знайдено за прямим grep `t("…")`, і 4 використані ключі відсутні (`dash.valueVsYield` та артефакти). [ПРИПУЩЕННЯ] частина — динамічні ключі; потрібен скрипт-перевірка.
- Автоматичної перевірки ключів (missing/unused/duplicate) немає [ФАКТ].

---

## G. Target Architecture (пропозиція, для погодження)

### G.1 Принципи
1. **Один фінансовий рядок — одна таблиця.** Показники виводяться SQL-views/RPC (або чистими функціями поверх чітко визначених таблиць), а не JSON і не компонентами.
2. **Append-only для історії** (оцінки, події): помилка виправляється коригуючим записом, а не видаленням.
3. **Оригінальна валюта зберігається завжди**; перерахунок — лише в обчисленнях за курсом на дату.
4. **Кожне значення має походження:** `source` ∈ {actual, user_provided, market_estimated, api_imported, calculated}.
5. **Мінімум нових таблиць за крок**; без передчасного SaaS-ускладнення (лише `user_id` + RLS, як вимагає документ).

### G.2 Ядро (відповідає §8 документа)

```
profiles ── assets ──┬── asset_valuations   (історія оцінок: value, currency, as_of, source, confidence)
                     ├── real_estate_details (1:1: площа, тип, адреса… — специфічні поля)
                     └── leases ── tenants   (договір = джерело фактичної оренди)
         ── liabilities ── liability_payments (тіло / відсотки)
         ── accounts
         ── transactions (type: income | expense | transfer | invest_buy | invest_sell | debt_payment | interest)
                         (+ asset_id?, account_id, amount, currency, fx_rate_to_base, occurred_on,
                            category, kind: operating | capital)
         ── fx_rates (date, base, quote, rate, source)
         ── inflation_indices (country, period, index_value, base_period)
         ── ledger_events (append-only; reverses_event_id; source; old/new)
```

- **Нерухомість = `asset` типу `real_estate`** + 1:1 `real_estate_details`. Це не одна універсальна форма: кожен тип активу має власну таблицю деталей та власні розрахунки.
- **Оренда:** лише `leases` визначає фактичну оренду. `assets.estimated_rent` (ринкова) зберігається окремо як `valuation` типу market-estimate. Обмеження БД: `EXCLUDE USING gist (asset_id WITH =, daterange(start,end,'[)') WITH &&)` (потрібне `btree_gist`) — гарантує відсутність перетинів навіть при гонках.
- **Витрати:** `transactions.kind = operating | capital`; капітальні збільшують базу витрат (cost basis), не ринкову оцінку.
- **Net Worth** = Σ(останніх `asset_valuations` у base currency) − Σ(залишок `liabilities`). Реальна вартість — окремий розрахунок за `inflation_indices`.
- **Розрахунки:** `src/features/analytics/logic/` — чисті функції + тести; SQL-view для агрегатів (`v_property_metrics`), щоб Dashboard, Analytics і сторінка об'єкта читали **одні й ті самі числа**.
- **Інтеграції:** адаптери (`fx`, `inflation`, пізніше котирування) → таблиця `external_sync_log`; ручні значення мають пріоритет (`is_manual` не перезаписується).
- **Contracts (Zod):** джерело типів для сервісів; Supabase-типи генеруються командою, не вручну.

### G.3 Чому саме так (причина → результат)
- Єдина модель оренди → зникають «$407 / $420» (одне значення, обчислюване з активного договору).
- Append-only події + `expense_id` → timeline без дублів і «привидів» видалених витрат.
- Валюта в кожному записі + курси → безпечна зміна базової валюти без втрати даних.
- Асети + оцінки → Net Worth і Asset Allocation без перепису; нерухомість не «вшита» в ядро.

---

## H. Migration Strategy (без втрати даних)

Принципи: expand → backfill → switch → (окремо, пізніше) contract. Жодних `DROP` у перших етапах; все за окремим погодженням; спочатку бекап production.

0. **Baseline.** `supabase db pull` з реальної production-БД → одна baseline-міграція; старі міграції в репозиторії позначити застарілими. Виправляє E4 і встановлює істину щодо `expense_type`.
1. **Expand.** Створити нові таблиці (`assets`, `asset_valuations`, `real_estate_details`, `liabilities`, `transactions`, `fx_rates`, `ledger_events`…), не змінюючи існуючих.
2. **Backfill (ідемпотентно, скриптом з dry-run і звітом розбіжностей):**
   - `properties` → `assets` (той самий `id`, щоб не ламати посилання) + `real_estate_details`.
   - `purchase_price` + `purchase_date` → початкова оцінка/`cost basis`; `current_value`/`estimated_value`/`metadata.property_value_history` → `asset_valuations` (source: `user_provided`; запис `auto_*` позначити `calculated`).
   - `metadata.rentPeriods` + `tenants.rent_amount/lease_*` → `leases`; **конфлікти** (різні суми для одного періоду) виводяться у звіт для ручного вирішення (там імовірно й сидить 407/420).
   - `income`/`expenses` → `transactions` (валюта = на момент запису = валюта профілю; `kind` за замовчуванням `operating`; ручна розмітка capital).
   - `mortgages` → `liabilities` (початково без графіка).
   - `investment_events` → `ledger_events` (як є; видалені витрати — позначити орфанами для перегляду).
3. **Dual-read / шими.** Сервіси читають нову модель; старі таблиці лишаються, але стають read-only (тригер або RLS), щоб не було двох джерел.
4. **Switch.** UI переключається на нові сервіси та view; порівняння старих/нових показників на реальних даних (reconciliation-звіт).
5. **Contract (окреме погодження).** Після періоду спостереження: архівувати/видалити старі колонки та таблиці.

Ризики: JSON-метадані мають вільну структуру (`rentPeriods` ↔ `rental_periods`), частина старих записів може не пройти валідацію; курс конвертації минулого перерахування невідомий (дані могли бути змінені `recalculatePortfolioCurrency`). Мітигація — dry-run із звітом і ручне підтвердження.

---

## I. Implementation Roadmap

| Етап | Зміст | Залежності | Пріоритет |
|---|---|---|---|
| **P2.0 (Phase 1.5)** | Встановити факти БД: доступ до `qllzhvbakwiuhrywsimk`; перевірити `expense_type`, ACL `process_recurring_expenses`, значення оренди (407/420), `db pull` baseline | Доступ користувача до проєкту | **Блокуюче** |
| Hotfix-кандидати (окремо від архітектури, за погодженням) | (a) виправити ACL/перевірку `auth.uid()` у `process_recurring_expenses`; (b) вимкнути `recalculatePortfolioCurrency`; (c) прибрати автопідстановку `estimated_monthly_rent` → `rent_amount`; (d) не писати події фото | P2.0 | P0 |
| Phase 2 | Product & Architecture Blueprint (деталізація розділу G, навігація, інтеграції) | Відповіді на J | P1 |
| Phase 3a | Baseline міграції, CI (lint/typecheck), тести фінансової логіки, i18n-перевірка | P2.0 | P1 |
| Phase 3b | Assets + Valuations + Leases (EXCLUDE) + Transactions (operating/capital) + FX + ledger | Phase 2 | P1 |
| Phase 3c | Liabilities, Net Worth view, backfill/reconciliation | 3b | P1 |
| Phase 4 | Dashboard/Analytics на єдиних view, Real Net Worth | 3c | P1 |
| Phase 5 | Автоматизація (FX, інфляційні індекси, котирування) | 3b, 4 | P2 |
| Phase 6–7 | Planning/AI; SaaS readiness | пізніше | P3 |

---

## J. Open Questions

1. **Доступ до production:** надайте доступ до Supabase-проєкту `qllzhvbakwiuhrywsimk` (read-only достатньо) і підтвердіть, що саме він використовується на `profito.learneo.space`. Без цього неможливо закрити E1, `expense_type`, 407/420.
2. **Де зараз код `expense_type`?** Він відсутній у GitHub. Чи є він в іншій гілці, форку, локальній папці `~/Documents/antigravity/profito` або лише в Lovable/іншому середовищі?
3. **Хто деплоїть?** Hostinger/Passenger — це production? Де зберігаються змінні середовища (потрібен `SUPABASE_SERVICE_ROLE_KEY`?)
4. **Базова валюта:** одна (ISK / USD / UAH?) чи кілька активних валют одночасно? Реальні об'єкти в яких країнах і валютах? (Демо — UA + IS.)
5. **Що вважати «поточною орендою» при розбіжності:** договір орендаря, останній `rentPeriod` чи фактичний платіж? Чи потрібно вести фактичні надходження окремо від договірних?
6. **Іпотека:** чи потрібен графік платежів (відсотки/тіло) у першій версії Liabilities, чи достатньо залишку і ставки?
7. **Капітальні покращення:** вносити лише як витрати з `kind = capital`, чи також окремі «проєкти ремонту»?
8. **Реальна вартість (Real Net Worth):** яку інфляцію брати — країни активу чи країни базової валюти? Який базовий період?
9. **Історичні дані:** чи є зараз у production реальні дані, які не можна втратити, і чи можна робити їх бекап/експорт (Settings → Export)?
10. **Мови:** підтримувати en + uk, чи залишається is? Яка система i18n — «рідна» (`en.ts`) чи i18next?
11. **Єдиний користувач vs SaaS:** чи залишаємо Google/email-реєстрацію відкритою вже зараз, чи закрити її до готовності (поточний RLS це допускає)?

---

## Додаток 1. Підсумок статусу відомих проблем (з §9 документа)

| Проблема | Результат аудиту |
|---|---|
| Rent $407 замість $420 | **Підтверджено багатоджерельність оренди** + гіпотеза про часткову конвертацію валюти (D.2). Конкретне значення в БД не перевірено |
| `expense_type` schema cache error | **У репозиторії відсутні міграція, типи й код.** Помилка не відтворюється з коду. Потрібен доступ до БД (J1, J2) |
| Дублювання Timeline | **Підтверджено як особливість дизайну** (D.7) |
| Видалені витрати в Timeline | **Підтверджено** (D.7) |
| Перевірка перетинів оренди | Є лише на клієнті; DB-гарантій немає (E7) |
| Неповна укр. локалізація | Ключі еквівалентні, проблема в захардкоджених рядках і двох системах (розділ 8) |
| Ручне оновлення TS types | Підтверджено ознаки: два файли, `as any`/`as never` (E14) |
| Відсутність централізованої логіки | Підтверджено (D.1, E6) |
| ROI/Payback коректність | Методологічні проблеми (D.3) |
| Property Gallery | Базова оптимізація відсутня, ліміт 1 МБ на клієнті (E16) |

---

## K. Оновлення після відповідей користувача (14.12.2026, друга ітерація)

### K.1 Статус доступу до БД [ФАКТ]
Користувач повідомив, що проєкт `qllzhvbakwiuhrywsimk` був на паузі й тепер запущений. Повторна перевірка: Supabase-конектор цієї сесії досі бачить лише проєкт `Litla Hetjan EU`, а запит до `qllzhvbakwiuhrywsimk` повертає `permission denied`. Команда `claude mcp add …` призначена для локального Claude Code і не додає проєкт до цього конектора. **Розділ C і всі твердження про production лишаються [НЕ ПЕРЕВІРЕНО].**
Потрібно: або авторизувати Supabase-конектор в обліковому записі/організації Supabase, яка володіє `qllzhvbakwiuhrywsimk`, або надати вивід SQL-запитів зі списку нижче (read-only).

### K.2 SQL для перевірки фактичної БД (лише SELECT) [ПЛАН]
1. Колонки: `select table_name, column_name, data_type from information_schema.columns where table_schema='public' order by 1, ordinal_position;` (чи є `expense_type`).
2. Історія міграцій: `select version, name from supabase_migrations.schema_migrations order by 1;`
3. ACL функції: `select proname, proacl, prosecdef from pg_proc where proname='process_recurring_expenses';` і тіло через `pg_get_functiondef`.
4. RLS: `select * from pg_policies where schemaname in ('public','storage');`
5. Оренда для об'єкта з $407/$420: порівняти `properties.estimated_monthly_rent`, `properties.metadata->'rentPeriods'`, `tenants.rent_amount`, `income.amount`.
6. Валюти: `select currency, count(*) from profiles group by 1;` та `properties.currency`.
7. Захист від старої схеми PostgREST: `notify pgrst, 'reload schema';` виконується **лише за окремим погодженням** (це не read-only).

### K.3 Де `expense_type` [ФАКТ + ПРИПУЩЕННЯ]
- [ФАКТ] У репозиторії (`main` і робоча гілка) немає ні міграції, ні типів, ні коду з `expense_type`.
- [ПРИПУЩЕННЯ] Найімовірніше, зміни існують лише в Lovable/локальній папці `~/Documents/antigravity/profito` і не потрапили в GitHub; міграцію могли виконати в іншому Supabase-проєкті (Lovable Cloud), ніж той, на який дивиться деплой (`qllzhvbakwiuhrywsimk`). Це пояснило б помилку «column not found in schema cache».
- Дії: (1) користувач перевіряє Lovable-проєкт і локальну папку на непідключені зміни; (2) після доступу до БД виконуємо запит K.2-1; (3) `expense_type` переносимо в репозиторій як частину нової моделі (`transactions.kind = operating | capital`), а не окремим латанням.

### K.4 Базова валюта: USD, перемикання EUR / ISK [РІШЕННЯ користувача + ПРОПОЗИЦІЯ]
- Базова валюта **USD**. Перемикання на EUR/ISK — це **режим відображення за курсом**, а не перезапис даних.
- Кожен запис зберігає `amount` + `currency` (оригінал). Для звітності зберігається `fx_rate_to_usd` на дату операції (історичний курс) і/або береться з `fx_rates` на дату.
- Значення в EUR/ISK = USD-значення × курс на дату оцінки (для поточних показників — останній курс, для історії — курс на дату запису). Курси: адаптер (поточне джерело `open.er-api.com` залишається кандидатом), результат кешується в `fx_rates` із `source` і `fetched_at`.
- `recalculatePortfolioCurrency` замінюється вибором `display_currency` у профілі; жодних масових `UPDATE` сум.
- Ризик: ISK без десяткових знаків, відмінність округлення; закладаємо в форматування (`Intl`) і зберігання `numeric`.

### K.5 Єдине джерело поточної оренди [ПЛАН]
Правило: **поточна договірна оренда = `leases.rent_amount` активного договору** (`status=active`, `start ≤ today ≤ end|null`).
1. `tenants` перестає містити суму/дати (залишає контактні дані); `leases` стає єдиною таблицею договору.
2. `estimated_monthly_rent` лишається лише як **ринковий benchmark** (окремо в `asset_valuations`, `source=market_estimated`) і ніколи не підставляється як договірна сума.
3. Фактичні надходження — `transactions` (income) із посиланням на `lease_id`; відхилення від договору показується, а не перезаписує його.
4. `metadata.rentPeriods` мігрує в історичні `leases` (одна рядок на період); зміна оренди = новий lease/addendum, а не редагування.
5. БД-гарантії: `EXCLUDE` на перетин періодів для одного об'єкта; `CHECK` (archived ⇒ end_date not null).
6. Усі екрани читають одну функцію/view `v_current_rent`.
7. Перед міграцією: звіт розбіжностей між п'ятьма джерелами (K.2-5), щоб з'ясувати першопричину $407/$420; значення затверджує користувач.

### K.6 Оновлені відповіді в розділі J
J1 — частково (доступу ще немає, K.1); J2 — перевіряє користувач (K.3); J4 — USD + EUR/ISK як відображення (K.4); J5 — договір активного lease (K.5). Решта питань відкриті.

---

## L. Підтверджені факти production-БД (read-only перевірка, 14.12.2026)

Перевірка виконана через SQL Editor проєкту `qllzhvbakwiuhrywsimk` (production) у режимі read-only; дані й схему не змінено. Усе нижче — **[ФАКТ, production]**, якщо не вказано інше.

### L.1 `expense_type` (закриває K.3)
- Колонка `expense_type` (text, default `operating`) **існує** в `expenses` і `recurring_expenses` у production. Значення: 4 × operating, 1 × capital.
- Код і міграція `20260716000000_expense_types.sql` (13 змінених файлів) лежать **лише на локальному Mac**, незакомічені на гілці `dev`; на GitHub їх немає. Тому розділ C/D і висновок C.2-3 («у жодній гілці») коректні щодо GitHub, але **застарілі щодо фактичного стану**: проблема «schema cache» не пов'язана з іншим Supabase-проєктом, а з розходженням коду (локальний/деплой) і репозиторію. Ризик: єдина копія роботи на одному комп'ютері.

### L.2 Оренда — первинна причина $407 / $420
Об'єкт `203900b3` (USD):
- `estimated_monthly_rent` = 380.
- Орендарі: 380 (01.01–30.04.2026, archived) і 420 (з 01.05.2026, active).
- `metadata.rentPeriods`: 9 записів, з них 6 однакових і некоректних (кінець 31.12.2025 раніше за початок 01.01.2026); відкритий період — 420.
- `income`: 10 записів, імовірні дублікати (п'ять по 380 з датою 01.01.2026).
- `leases`: 0 записів (таблиця не використовується).
- **Висновок:** $407 найімовірніше **не конвертація валюти** (гіпотеза D.2-5 не підтверджена), а середнє за 3 місяці (380 + 420 + 420) / 3 = 406,67 — так рахує аналітика об'єкта (90 днів / активні місяці, див. D.1.2–D.1.3). Тобто це не «неправильне значення», а **різні визначення «поточної оренди»** + застарілий `estimated_monthly_rent` = 380 + дублі/биті періоди. [ПРИПУЩЕННЯ] співпадіння з середнім не відтворено на екрані.
- Рішення: поточна оренда = 420 (активний договір); `leases` — єдине джерело (K.5). Дублі `income` і биті `rentPeriods` потребують очищення в рамках міграції (з окремим погодженням).

### L.3 Безпека
- `process_recurring_expenses`: `SECURITY DEFINER`, приймає будь-який `user_id` без перевірки `auth.uid()`, без фіксованого `search_path`, **виконувана навіть для `anon`**, не копіює `expense_type`. Це підтверджує регрес безпеки (C.4/E3), причому гірше за припущення: ACL **не** обмежений `service_role`. Регулярних витрат зараз 0, `pg_cron` не встановлено. Рівень ризику: високий (будь-хто може викликати функцію для чужого `user_id`; на практиці вплив обмежений відсутністю рядків, але структура вразлива). **Потребує негайного окремого виправлення за погодженням.**
- RLS увімкнено на всіх таблицях `public`; обидва storage-бакети приватні.

### L.4 Дані та міграції
- Рядки: `properties` 2, `tenants` 2, `income` 10, `expenses` 5, `investment_events` 9, `mortgages` 0.
- 8 міграцій із репозиторію (усі від 16.07) **не записані в історії міграцій БД**, хоча відповідні колонки існують — схему застосовували поза CLI. Підтверджує E4: історія міграцій не є джерелом істини.
- Валюти: профілі — USD; другий об'єкт (`928bebe5`) має `currency = ISK` і оренду 450 — схоже на помилковий default `ISK` у `properties` (D.8, C.3). Потрібно виправити до введення перемикання USD / EUR / ISK. `leases.currency` default `USD` не використовується.

### L.5 Оновлення пріоритетів
| Було | Стало |
|---|---|
| E1 (невідомо, яка БД production) | Закрито: production = `qllzhvbakwiuhrywsimk`; схема в основному збігається, окрім `expense_type` (є в БД, немає в GitHub) |
| E3 (ACL `process_recurring_expenses` ймовірно нерабочий) | Спростовано: функція **відкрита anon** — серйозніше |
| D.2 гіпотеза про конвертацію | Спростовано на користь «різні визначення оренди + дані з дублями» |
| Нове | P0: незакомічена локальна робота (`expense_type`, 13 файлів) |
