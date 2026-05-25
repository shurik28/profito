## Повний переклад інтерфейсу на українську

У проекті вже є i18n каркас (`src/i18n/`) з `en.ts` (повний словник) та `uk.ts` (часткова заглушка). Хук `useTranslation()` працює і поле `locale` зберігається в профілі. Зараз компоненти містять **жорстко закодовані англійські рядки** замість викликів `t(...)`, тому перемикання мови у Settings ні на що не впливає.

### Що зробити

**1. Доповнити український словник `src/i18n/uk.ts`**
Перекласти всі ~150 ключів з `en.ts` (зараз перекладено ~30). Включно з: онбордингом-візардом, дашбордом ("Your portfolio is doing great", "Monthly profit"...), калькулятором, формами property/expense, помилками, кнопками.

**2. Додати ключі для нового контенту (онбординг, дашборд, лендинг, trust-секція)**
Додати в `en.ts` та `uk.ts` ключі, яких ще нема: `onboarding.*` (13 кроків + заголовки/підказки), `dashboard.health.*`, `dashboard.story.*`, `landing.trust.*`, `landing.hero.*`. Без цього не вийде локалізувати ці екрани.

**3. Замінити жорсткий текст на `t(...)` у компонентах**
Пройтися по файлах і замінити англійські літерали:
- `src/routes/index.tsx` (лендинг)
- `src/components/landing/TrustSection.tsx`
- `src/components/app/OnboardingHero.tsx`, `AppSidebar.tsx`, `UserMenu.tsx`, `TopBar.tsx`
- `src/routes/_authenticated/onboarding.tsx` (весь візард)
- `src/routes/_authenticated/dashboard.tsx`
- `src/routes/_authenticated/calculator.tsx`
- `src/routes/_authenticated/properties.tsx`, `properties.$propertyId.tsx`, `expenses.tsx`, `analytics.tsx`, `settings.tsx`
- `src/routes/login.tsx`, `signup.tsx`, `forgot-password.tsx`, `reset-password.tsx`
- Діалоги: `PropertyFormDialog.tsx`, `ExpenseFormDialog.tsx`
- toast-повідомлення (success/error)

**4. Швидке перемикання мови в навігації**
Додати компактний перемикач EN/UK у `UserMenu.tsx` (dropdown items "English" / "Українська"), щоб користувач не мусив іти в Settings. Вибір синхронізується з полем `locale` у профілі та з `localStorage` (`profito.locale`).

**5. Локалізація форматів**
- `src/components/app/Money.tsx` / `src/lib/format.ts`: передавати поточну локаль (`uk-UA` / `en-US`) в `Intl.NumberFormat` та `Intl.DateTimeFormat`, щоб дати й числа виглядали природно ("25 трав. 2026", "1 234,56 €").
- Перевірити `<html lang="...">` у `__root.tsx` — оновлювати залежно від `locale`.

**6. Title / meta тегів**
У кожному `head()` route-файлу замінити статичний англійський title на функцію, що повертає `t("...")` (виклик `t` усередині `head()` працює, бо це викликається при рендері). Опціонально — окремі ключі `meta.dashboard.title` тощо.

### Поза рамками

- Локалізація серверних повідомлень Supabase Auth (їх стиль контролюється на стороні Supabase).
- Локалізація email-шаблонів.
- Додавання інших мов (тільки EN + UK).

### Технічні деталі

- Використовується вже існуючий легкий i18n без runtime-бібліотек — нових залежностей не потрібно.
- `useTranslation()` повертає `{ t, locale, setLocale }`. У серверних/SSR контекстах `t` повертає англійський фолбек (це ОК для першого рендеру; клієнт перерендериться).
- Зміна `locale` у профілі вже працює через `updateProfile`; додамо лише виклик `setLocale(value)` поряд для миттєвого ефекту без перезавантаження.
- Підхід — поступова заміна: один файл = одне атомарне редагування, щоб не зламати TS.

### Результат

Після впровадження користувач може у Settings (або через UserMenu) обрати "Українська", і **весь UI** — навігація, форми, онбординг, дашборд, калькулятор, тости — миттєво стає українським; вибір зберігається між сесіями.
