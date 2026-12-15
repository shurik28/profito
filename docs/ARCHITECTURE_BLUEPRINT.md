# Profito — Product & Architecture Blueprint (Phase 2, чернетка для погодження)

Статус: **проєкт, нічого не реалізовано**. Спирається на `docs/TECHNICAL_AUDIT.md` (розділи G, H, K, L). Реалізація починається лише після погодження цього документа.

## 1. Цілі та межі

- Profito → платформа керування особистим капіталом: активи, зобов'язання, рух коштів, аналітика, пізніше AI.
- Зараз: особисте використання. Закладаємо лише `user_id` + RLS (без білінгу, команд, планів).
- Не робимо: банківський сервіс, tenant screening, повний property management, збір орендної плати.
- UX-рамка з `CLAUDE.md` зберігається: прості питання, прогресивне розкриття, advanced-режим для IRR/Cap Rate.

## 2. Навігація (інформаційна архітектура)

| Розділ | Зміст | Рівень |
|---|---|---|
| **Огляд** | Net Worth, активи/зобов'язання, Cash Flow, зміна за період (місяць/квартал/рік/весь час) | основний |
| **Активи** | Реєстр; зараз тип «Нерухомість», далі Фінансові, Готівка, Інше | основний |
| **Зобов'язання** | Іпотека, кредити, борги: залишок, ставка, платежі | основний |
| **Рух коштів** | Доходи, витрати (operating/capital), перекази, платежі за боргом | основний |
| **Аналітика** | Прибутковість, номінальний і реальний Net Worth; IRR/Cap Rate лише в Expert | вторинний |
| **Налаштування** | Базова валюта (USD), валюта відображення (USD/EUR/ISK), мова, експорт | вторинний |

Нерухомість лишається візуальною: картка об'єкта з фото, оцінкою, орендарем, здоров'ям інвестиції. Тайлайн показує лише фінансово значущі події.

## 3. Сутності (мінімальний набір, по етапах)

Усі таблиці: `id uuid`, `user_id` + RLS `auth.uid() = user_id`, `created_at`, оригінальна валюта там, де є суми.

**Етап A (оренда, валюти, події):**
- `leases` (`asset/property_id`, `tenant_id`, `start_date`, `end_date`, `rent_amount`, `currency`, `status`). Обмеження: `EXCLUDE USING gist` на перетин періодів одного об'єкта; `CHECK`: archived ⇒ `end_date` не null; не більше одного `active` на об'єкт.
- `fx_rates` (`date`, `base`, `quote`, `rate`, `source`, `fetched_at`; спільна довідкова, читання всім authenticated).
- `ledger_events` (або розширення `investment_events`): `kind`, `asset_id`, `ref_table`, `ref_id`, `old_value`, `new_value`, `source`, `status` (`active|reversed`), `reverses_event_id`.
- `expenses`/`recurring_expenses`: `expense_type` (operating|capital) уже в production, переносимо в репозиторій.

**Етап B (єдиний реєстр активів):**
- `assets` (`type`, `name`, `currency`, `acquired_on`, `cost_basis`), `real_estate_details` (1:1 з `properties`-полями), `asset_valuations` (`value`, `currency`, `as_of`, `source` ∈ actual|user_provided|market_estimated|api_imported|calculated, `note`).
- `liabilities` (`type`, `principal`, `rate`, `start_date`, `currency`, `asset_id` nullable) + `liability_payments` (тіло/відсотки).

**Етап C (рух коштів):** `accounts`, `transactions` (типи: income, expense, transfer, invest_buy, invest_sell, debt_payment, interest). Переказ між рахунками не створює дохід/витрату; купівля акцій змінює структуру активів, а не споживання.

## 4. Фінансові правила (одна метрика — одне визначення)

| Метрика | Визначення | Де живе |
|---|---|---|
| Поточна оренда | `rent_amount` активного договору на сьогодні; ринкова оцінка не підставляється | `v_current_rent` |
| Поточна оцінка активу | остання `asset_valuations` за `as_of` | `v_asset_value` |
| Вкладений капітал (cost basis) | ціна покупки + capital-витрати | `v_cost_basis` |
| NOI | дохід від оренди − operating-витрати (без обслуговування боргу) | `v_property_metrics` |
| Cash flow | NOI − платежі за боргом | `v_property_metrics` |
| Місячні показники | фактичні закриті місяці; поточний неповний місяць позначається окремо | аналітична логіка |
| ROI/Cash-on-Cash | річний cash flow / власні вкладені кошти; за відсутності даних про борг показується як «Дохідність об'єкта» | `analytics/logic` |
| Payback | cost basis / річний cash flow, лише якщо > 0, із позначкою «орієнтир» | `analytics/logic` |
| IRR/XIRR | за фактичними датами руху коштів + поточна оцінка за мінусом залишку боргу; Expert-режим | `analytics/logic` |
| Real Net Worth | номінальний Net Worth, скоригований індексом CPI від базового періоду; не змінює номінальні значення | окремий розрахунок |

Усі показники читаються з одних view/функцій (Dashboard, Аналітика, Об'єкт); розрахунків у React-компонентах немає. Чисті функції покриваються unit-тестами.

## 5. Валюти

- Базова: USD. Відображення: USD / EUR / ISK через `display_currency` у профілі.
- Запис зберігає `amount` + `currency` (оригінал). Конвертація: для історії за курсом на дату запису, для поточних значень за останнім курсом, обидва з `fx_rates`.
- `recalculatePortfolioCurrency` видаляється; масові `UPDATE` сум заборонені.
- Курси: адаптер із кешем, повторними спробами, логуванням (`source`, `fetched_at`); ручні значення не перезаписуються.
- Виправлення даних: `properties.currency` default `ISK` → USD; об'єкт `928bebe5` перевіряється вручну.

## 6. Безпека

1. `process_recurring_expenses`: `SET search_path = public`, перевірка `auth.uid() = p_user_id`, `REVOKE` від `anon`/`public`, копіювання `expense_type`. Міграція в репозиторії; застосування до production лише після окремого погодження.
2. Перевірити `EXECUTE` для інших `SECURITY DEFINER` функцій (`handle_new_user`, `set_updated_at`).
3. Фото/документи: серверна перевірка типу/розміру (Edge Function або policy-обмеження) у пізнішому етапі.
4. Захист маршрутів: не покладатися лише на клієнтський `beforeLoad`; дані захищає RLS (залишається), додається серверна перевірка сесії там, де з'являться server functions.

## 7. Інтеграції (Етап 5+)

Адаптери `fx`, `inflation`, пізніше `quotes`: інтерфейс `fetch → validate → upsert → log`, retry з backoff, rate-limit, кеш, історія оновлень, пріоритет ручних значень.

## 8. Переносимість існуючого

- Залишаємо: auth, shadcn/Tailwind, картки, фото-галерея, онбординг, демо, `finance.ts` (чисті функції), сервіси за feature-структурою.
- Переписуємо логіку: оренда/договори, події, валюти, аналітика (єдині view), іпотека → liabilities.
- Прибираємо після погодження: `recalculatePortfolioCurrency`, мертвий код (`roi.ts`, `syncPropertyRentalStart`), дублі хуків.
- Локалізація: одна система, автоперевірка ключів (missing/unused/duplicate), прибрати захардкоджені рядки.

## 9. План малих PR (кожен окремо, з тестами та описом ризиків)

| № | PR | Залежності | Зміни в production БД |
|---|---|---|---|
| 1 | Виправлення безпеки `process_recurring_expenses` (міграція + `expense_type`) | немає | так, після погодження |
| 2 | Перенос роботи `expense_type` з Mac на GitHub (окрема гілка) | немає | ні |
| 3 | Baseline міграцій (`db pull`) і CI (lint, typecheck) | 2 | ні |
| 4 | Тести фінансової логіки + централізація формул (`analytics/logic`) | 3 | ні |
| 5 | Єдина оренда: `leases`, `EXCLUDE`, звіт розбіжностей, backfill | 3, 4 | так, після погодження |
| 6 | Валюти: `fx_rates`, `display_currency`, прибрати масовий перерахунок | 5 | так, після погодження |
| 7 | Timeline: append-only події, зв'язок із записами, коригування | 5 | так, після погодження |
| 8 | i18n: єдина система, перевірка ключів, повний uk | паралельно | ні |
| 9 | Assets + Valuations, Liabilities, Net Worth | 5–7 | так, після погодження |
| 10 | Dashboard/Аналітика на view, номінальний і реальний Net Worth | 9 | ні |

## 10. Відкриті питання до погодження

1. Підтвердити порядок PR (1 → 2 → 3 → …) або змінити пріоритети.
2. Чи потрібен графік платежів за боргом у першій версії Liabilities?
3. Інфляція для Real Net Worth: країна активу чи країна базової валюти? Базовий період?
4. Чи залишаємо ісландську мову (`is`) у підтримці?
5. Чи закриваємо відкриту реєстрацію до готовності продукту?
6. Дозвіл створювати окремі гілки `claude/*` для кожного PR (зараз дозволена лише поточна).

## 11. Категорії активів, глобальний Dashboard і меню (уточнення від 15.12.2026)

Рішення користувача: сервіс стає загальним портфелем інвестиційних активів; Dashboard глобальний, активи розділені на категорії, категорії видимі в меню. Нижче модель даних, яка це забезпечує. UI проєктується окремо (дашборд і меню), узгодження через координатора.

### 11.1 Категорії (довідник `asset_types`, спільний, не користувацький)

| Категорія (`group`) | Типи (`asset_types`) | Специфічні дані (1:1 таблиця деталей) | Як оцінюється |
|---|---|---|---|
| Нерухомість | квартира, будинок, комерційна, земля | `real_estate_details` (площа, адреса, оренда через `leases`) | ручні оцінки / ринкова |
| Акції та фонди (`financial`) | акції, ETF, облігації | `holdings` (тікер, кількість, середня ціна) | ціна × кількість (пізніше API) |
| Крипто (`crypto`) | монети/токени | `holdings` (символ, кількість, середня ціна, сховище) | ціна × кількість (пізніше API) |
| Депозити (`deposit`) | банківські депозити | `deposit_details` (ставка, строк, дата завершення, капіталізація) | за формулою з нарахуванням відсотків |
| Готівка і рахунки | банківський рахунок, готівка, валюта | `accounts` (валюта, баланс) | залишок |
| Інше | авто, бізнес, колекції, інші інвестиції | мінімальні (`name`, `notes`) | ручні оцінки |

Лише «Нерухомість» повністю реалізована зараз; інші категорії додаються по одній, не створюємо порожні форми з десятками полів.

### 11.2 Ядро даних для глобального Dashboard
- `assets` (`asset_type_id`, `name`, `currency`, `acquired_on`, `cost_basis`, `status`) — єдиний реєстр; нерухомість мігрує з `properties` із тим самим `id`.
- `asset_valuations` — єдине джерело поточної вартості (останній запис за `as_of`), з `source` і типом достовірності.
- `liabilities` — зобов'язання (іпотека прив'язується до активу через `asset_id`).
- View `v_portfolio_summary` (за користувачем і валютою відображення): `total_assets`, `total_liabilities`, `net_worth`, розбивка за `group` і `asset_type`, зміна за період (місяць/квартал/рік/весь час). Dashboard читає лише цей view; категорії не мають власних формул у UI.
- Allocation = частка категорії у `total_assets` (за поточною оцінкою в валюті відображення, курс з `fx_rates`).

### 11.3 Меню (пропозиція, за типовими патернами Kubera / Empower / Monarch / Ghostfolio)
1. **Огляд** (глобальний Dashboard).
2. **Активи** — розгортальна група з категоріями: Нерухомість, Акції та фонди, Крипто, Депозити, Готівка, Інше (категорія з лічильником і сумою; порожні категорії показуються як «Додати»).
3. **Рух коштів**.
4. **Аналітика**.
5. **Налаштування**.

Зобов'язання **не виносяться в окремий пункт меню**: показуються блоком «Борг» у деталях активу і лише якщо борг існує. На рівні даних `liabilities` лишається окремою таблицею з `asset_id` (nullable для боргів без активу) — Net Worth рахується з неї; для нерухомості блок «Борг» читає записи, прив'язані до цього активу. Борги без активу (особисті кредити) показуються в Огляді як підсумок «Зобов'язання» без окремого розділу.
На мобільному: нижня навігація (Огляд, Активи, Рух коштів, Ще), список категорій відкривається в екрані «Активи».

### 11.4 Вплив на поточний код і міграцію
- Сторінки «Properties» і «Tenants» лишаються як розділ «Нерухомість» усередині «Активи»; маршрути зберігаються для зворотної сумісності.
- Перехід за схемою expand → backfill → switch з розділу 9 (PR 9–10); до цього Dashboard може показувати лише нерухомість як єдину заповнену категорію без зміни моделі.
- Вирішено: `crypto` і `deposit` — окремі категорії (окремі ключі `asset_types.group`), не підтипи «Акції та фонди». Відкрите питання: чи потрібен розділ «Цілі» в першій версії меню.

## 12. Ролі та історія транзакцій (вимога UI-треду, 15.12.2026)

Вимога: вкладка «Історія транзакцій», де редагувати й видаляти рядки може лише адміністратор; обмеження діє в БД/RLS, а не лише в UI. Поточна схема ролей не містить.

### 12.1 Ролі
```sql
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;
-- читати свої ролі може кожен; змінювати ролі не може жоден клієнтський запит
create policy "read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());
-- INSERT/UPDATE/DELETE політик немає: ролі призначає лише service_role (міграція/SQL Editor)

create function public.has_role(_user uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user and role = _role);
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
```
Ролі зберігаються окремо від `profiles` (щоб користувач не міг підвищити себе, змінивши профіль). Перший адмін призначається вручну для власного `user_id` власника.

### 12.2 Історія транзакцій (`transactions`, append-only для звичайних користувачів)
Поля: `id`, `user_id`, `asset_id` (nullable), `account_id` (nullable), `type` (income | expense | transfer | invest_buy | invest_sell | debt_payment | interest), `expense_type` (operating | capital, лише для expense), `amount numeric(14,2)`, `currency`, `fx_rate_to_base`, `occurred_on date`, `category`, `notes`, `source` (user_provided | recurring | imported | calculated), `ref_table`, `ref_id` (посилання на `expenses`/`income` на перехідний період), `reverses_id` (посилання на скасований запис), `created_by`, `created_at`, `updated_at`.

RLS:
```sql
alter table public.transactions enable row level security;
create policy "tx read own" on public.transactions for select to authenticated using (user_id = auth.uid());
create policy "tx insert own" on public.transactions for insert to authenticated with check (user_id = auth.uid());
create policy "tx update admin" on public.transactions for update to authenticated
  using (public.has_role(auth.uid(),'admin') and user_id = auth.uid())
  with check (public.has_role(auth.uid(),'admin') and user_id = auth.uid());
create policy "tx delete admin" on public.transactions for delete to authenticated
  using (public.has_role(auth.uid(),'admin') and user_id = auth.uid());
```
Звичайний користувач додає запис і читає свої; виправити помилку може лише додаванням коригуючого запису (`reverses_id`). Адмін-зміни та видалення фіксуються в `transaction_audit` (триґер `BEFORE UPDATE OR DELETE`: `transaction_id`, `action`, `old_row jsonb`, `new_row jsonb`, `actor`, `at`), таблиця без політик UPDATE/DELETE для клієнтів.

### 12.3 Узгодження з існуючим
- Поточні `expenses` і `income` залишаються джерелом даних на перехідний період; «Історія транзакцій» у UI читає **об'єднаний view** `v_transaction_history` (`union` expenses + income + нові transactions) із полем `source_table`, щоб UI не залежав від порядку міграції.
- Для редагування/видалення під обмеженням адміна ті самі правила застосовуються до `expenses` та `income` (окремі політики `has_role`), доки вони не мігрують у `transactions`.
- Тайлайн (`ledger_events`) пов'язується з транзакцією через `ref_id`; видалення/зміна адміном створює коригуючу подію, а не лишає «привидів».

### 12.4 Контракт для UI (імена фіксуємо тут)
Таблиці: `user_roles(user_id, role)`, `transactions`, `transaction_audit`; функція `has_role(uuid, app_role)`; view `v_transaction_history`; RPC або поле `profiles`-незалежний `my_roles()` (повертає ролі поточного користувача для показу кнопок редагування). UI показує кнопки edit/delete лише за `my_roles` ∋ `admin`, а справжнє обмеження забезпечує RLS.
