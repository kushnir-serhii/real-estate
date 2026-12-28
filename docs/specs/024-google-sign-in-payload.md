# 024 — Visitor sign-in with Google on Payload

**Status:** draft · **Depends on:** 022 · **Route(s):** `/sign-in`, `/auth/callback`, `/account`, `/favorites` (unchanged URLs)

## Goal
A visitor signs in with a real Google account again, now on our own stack: Payload auth and our Postgres, with no Supabase. Their saved properties follow them to every device, exactly as in [019](019-user-accounts.md). Staff (realtors, admins) keep their own password sign-in to the CMS, and the two kinds of accounts never mix.

Why: 022 moves the `customers` collection and the favorites to Payload, but Google sign-in itself was built on Supabase Auth, which 022 removes. Until this spec is built, accounts on Postgres stay off (`NEXT_PUBLIC_ACCOUNTS=off`) and only the demo has the stub consent page.

Google only, on purpose (decided 2026-12-28): no visitor passwords, no confirmation or reset emails, so no mail service. Staff passwords are reset by an admin in the CMS (022 slice 5).

## How it works for users
The visitor sees the same flow as in 019: the same «Увійти» entry, the same `/sign-in` page with one «Увійти через Google» button, the notice for in-app browsers, the same `/account` page, and the merge of the browser list on sign-in. Two things change:
- Google's consent screen names **our domain**, not `<project>.supabase.co`.
- Sign-out on all devices takes effect at once, not within an hour, because the session is ours and is checked on every request.

## Scope
- In:
  - Google sign-in for `customers` with the OAuth 2.0 authorization code flow + PKCE, `state` and `nonce`, scopes `openid email profile` only.
  - The `id_token` is verified on the server against Google's published keys (signature, `iss`, `aud`, `exp`, `nonce`, `email_verified`).
  - The account is found or created by Google's stable user id (`sub`). Email and name are refreshed on every sign-in.
  - Our own session for customers: a signed `httpOnly` cookie (`dh_session`, `SameSite=Lax`, `Secure` in production), checked by a custom Payload auth strategy on the `customers` collection. It is separate from the staff cookie (`payload-token`), so a realtor and a visitor in the same browser don't sign each other out.
  - Sign out, sign out on all devices (`session_version` on the customer bumps and old cookies stop working), and delete the account (favorites go with it, leads stay).
  - Fixture mode: without `GOOGLE_CLIENT_ID` the demo stub consent page from 019 is used, so a fresh clone still runs with no keys.
  - Turning accounts on with Postgres: `NEXT_PUBLIC_ACCOUNTS=google` works once the Google env is set. The build guard fails a build that has `google` on Postgres but no Google env.
  - `docs/setup.md`: the Google Cloud OAuth client, redirect URIs for development (Vercel, localhost) and production (HostPro domain), the env vars. The privacy page text no longer names Supabase.
- Out:
  - Email + password for visitors, and any mail (confirmation, reset, notices): spec [020](020-email-accounts.md) and a mail service, only if the client asks for them.
  - Staff sign-in changes: staff keep Payload's password sign-in at `/admin`.
  - Saved searches, alerts, linking leads to accounts (stage 2).
  - Other providers (Apple, Facebook, Telegram).

## Data
- `customers` (from 022 slice 2) gains:
  - `google_sub`: text, unique, staff-read only;
  - `disableLocalStrategy: true`: no password, so the stock login, forgot-password and first-register endpoints don't apply.
  - It keeps `email`, `name`, `session_version`, `access.admin: false`.
- `favorites` (022): unchanged; deleted together with the customer.
- Env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (server only), and the site URL, from which the redirect URI is built. The customer session is signed with `PAYLOAD_SECRET` or its own `CUSTOMER_SESSION_SECRET` (see Open questions).
- Facades unchanged for callers: `getUserSession()`, the account actions in `src/features/account/`, and the favorites facade from 019/022.

## Slices

### [ ] 1. Google OAuth on the server
- **Build:**
  - The `signInWithGoogle` action creates PKCE verifier, `state` and `nonce` (short-lived signed `httpOnly` cookie) and redirects to Google.
  - `/auth/callback` checks `state`, exchanges the code, verifies the `id_token`, finds or creates the customer by `sub` (Local API, `overrideAccess`), sets `dh_session`, merges the browser list (`dh_merge`, as in 019) and redirects to a same-origin `next`. Errors go to `/sign-in?error=google`.
  - A custom auth strategy on `customers` reads `dh_session` and checks `session_version`.
  - Without the Google env, the demo stub page is used.
- **Files:** `src/lib/auth/google/*`, `src/payload/collections/customers.ts`, `src/payload/auth/customer-strategy.ts`, `src/app/(app)/auth/callback/route.ts`, `src/features/account/actions.ts`
- **Agent:** backend · **Model:** sonnet
- **Accept:**
  - [ ] Unit tests with a local test key set, no network: a valid token signs in. A wrong `aud`, a wrong `iss`, an expired token, a wrong `nonce`, a wrong `state` and an unverified email are each rejected.
  - [ ] The first sign-in creates one customer, the next one reuses it (same `sub`). A changed Google email updates the account and doesn't create a new one.
  - [ ] `next` pointing to another origin is ignored. The demo stub flow still works with no env.

### [ ] 2. Separate sessions, sign-out everywhere, delete account
- **Build:** the customer cookie is fully separate from staff auth. `signOut`, `signOutEverywhere` (bump `session_version`) and `deleteAccount` (customer + favorites) work on Payload. A customer token never opens `/admin` or a staff-only REST route. Build guard for `NEXT_PUBLIC_ACCOUNTS=google` on Postgres without the Google env.
- **Files:** `src/lib/auth/*`, `src/features/account/*`, `src/lib/build-guard.ts`, `src/proxy.ts`
- **Agent:** backend · **Model:** sonnet
- **Accept:**
  - [ ] Signed in as a realtor in `/admin` and as a visitor on the site in the same browser, signing out of one keeps the other.
  - [ ] After «Вийти на всіх пристроях», the old cookie gets 401 on the next request.
  - [ ] «Видалити акаунт» removes the customer and their favorites and keeps their leads.
  - [ ] A customer session gets 403 on `/admin` and on staff-only collections.
  - [ ] Public pages stay static/ISR: they read no cookies on the server, and anonymous visitors load no extra JS.

### [ ] 3. Setup, privacy text, end-to-end check
- **Build:** `docs/setup.md` «Google sign-in» covers:
  - the Google Cloud project and OAuth client of type «Web application»;
  - the consent screen with app name and logo; the scopes need no Google verification;
  - redirect URIs for localhost, the Vercel development URL and the production domain;
  - the env vars.

  Also: privacy page text (Google as the only identity provider, what we keep: email, name, saved properties), and `docs/product.md` data flows.
- **Files:** `docs/setup.md`, `src/constants/pages.ts` (privacy), `docs/product.md`, `docs/diagrams.md`
- **Agent:** backend · **Model:** haiku (docs)
- **Accept:**
  - [ ] With a Google OAuth client set locally, a real Google account signs in, saved properties sync between two browsers, and «Вийти на всіх пристроях» signs the other browser out.
  - [ ] The docs name no Supabase. `pnpm diagrams` has no drift.

## External needs
- A Google Cloud project and an OAuth client in the client's account (the developer may use their own for development), with the redirect URIs from `docs/setup.md`.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on Vercel (development) and on the HostPro server (production, [023](023-hostpro-vps.md)).

## Open questions
- **Library:** no new one is needed. Recommended: the hand-written code flow plus `jose` (approved in 022 slice 7) to check the `id_token` against Google's keys. Alternative: a community Payload OAuth plugin, which means more code we don't control and slower Payload upgrades.
- **Secret for the customer cookie:** reuse `PAYLOAD_SECRET`, or a separate `CUSTOMER_SESSION_SECRET` so each can be rotated on its own? Recommended: separate.
- **Session length:** 019 kept visitors signed in until sign-out. Keep that, with the cookie renewed on use and a 90-day idle limit? Recommended: yes.
- **Mail (Resend or another service):** not part of this spec. The user decides later whether visitors or staff need any mail.

## Log
| Date | Slice | Result | Notes / files |
| --- | --- | --- | --- |
| 2026-12-28 | — | spec drafted | Google only, no mail service; Payload `customers` from 022; own customer cookie, separate from staff auth |
