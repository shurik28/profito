
# Pre-signup onboarding flow

Transform the registration UX so users can start onboarding, answer questions, and reach a result screen *before* creating an account. Signup becomes a soft step mid-flow; email verification becomes non-blocking.

## New user journey

```
Landing → "Start" → Guided questions (steps 0–4) → 
  Soft signup card ("Save your insights") → 
  Continue remaining questions (5–11) → Analysis → Dashboard
                                                      ↑
                                          calm "verify your email" banner
```

No empty dashboard. No mandatory verification gate. Signup happens once the user is already invested in the flow.

## Changes

### 1. Move onboarding to a public route
- Create `src/routes/start.tsx` (public, no auth guard) hosting the wizard currently at `_authenticated/onboarding.tsx`.
- Keep `/_authenticated/onboarding` as a thin redirect to `/start` so old links keep working.
- Wizard state persists in `sessionStorage` (`profito.onboarding.draft`) so a refresh / signup redirect doesn't lose progress.

### 2. Soft signup step (inserted as step 5)
- New `StepCreateAccount` screen with calm copy: "Create your secure account to save your investment insights."
- Inline email + password (+ Google button). Existing-user "Sign in instead" link.
- On success: stay on the same step, advance to next question. No redirect, no email-verification gate.
- Existing logged-in users skip this step automatically.
- TOTAL_STEPS bumps to 13 (analysis screen stays as the loading state).

### 3. Non-blocking email verification
- Enable `auto_confirm_email` so signup sessions are immediately usable (user explicitly asked for non-blocking verification).
- Add a dismissible `VerifyEmailBanner` on the dashboard that says: "Verify your email to secure your portfolio and enable cloud sync." with a "Resend link" button. Uses `supabase.auth.resend({ type: 'signup' })`. Hidden when `user.email_confirmed_at` is set or banner dismissed (localStorage).

### 4. Submit at analysis step
- On the analysis screen, if no session yet (user skipped the soft signup somehow), force the signup card before running mutations.
- Otherwise: run the existing `submit` mutation (profile/property/mortgage/expenses/income) and navigate to `/dashboard`.
- Clear the sessionStorage draft on success.

### 5. Landing & entry points
- Update landing CTA "Get started" → `/start` (instead of `/signup`).
- Keep `/login` and `/signup` routes for direct sign-in; users who land on `/signup` still work as today.
- `OnboardingHero` "Start guided setup" already points to `/onboarding`; redirect handles this.

## Files

**New**
- `src/routes/start.tsx` — public wizard route
- `src/components/onboarding/InlineSignup.tsx` — soft signup card (email/password + Google)
- `src/components/app/VerifyEmailBanner.tsx`

**Refactored**
- `src/routes/_authenticated/onboarding.tsx` → redirect to `/start`
- `src/routes/_authenticated/dashboard.tsx` — add `<VerifyEmailBanner />` at top
- `src/routes/index.tsx` — CTA points to `/start`

**Wizard internals** (extract from current `onboarding.tsx`)
- Move step renderer + state into `src/components/onboarding/Wizard.tsx` so it can be reused from `/start` and (optionally) from authenticated entry.
- Add `useOnboardingDraft()` hook persisting to sessionStorage.
- Insert `StepCreateAccount` at index 5; renumber subsequent steps.

## Out of scope
- Calculator pre-signup access (mentioned in brief) — current calculator already lives under `_authenticated`; will be addressed in a follow-up unless you want it included.
- Translations for new strings — will add EN + UK keys but won't re-audit existing pages.

## Confirm before I build
- OK to enable auto-confirm email (required for non-blocking verification)?
- OK that the calculator stays auth-gated for now?
