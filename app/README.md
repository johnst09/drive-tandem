# Onboarding staff app (phase 1)

Staff tracker that takes an owner-operator from qualified lead to onboarded, on the OO_Recruiting Supabase
project. Scope: https://claude.ai/artifact/Q1BsbPySqeCcCJLELDazWF

Built on the same stack and layout as the main Tandem app (tandem-tms `web/`), so features can move into it later:
Vite + React + TypeScript, TanStack Router (file routes) and TanStack Query, TanStack Table, React Aria components,
Tailwind v4 with Tandem's design tokens, Zustand for the auth session, Phosphor icons and Sonner toasts. It talks
straight to Supabase (no server). Row-level security in the database decides what each role can see and do; the
app only hides what the database would refuse anyway.

### Layout (mirrors tandem-tms `web/app`)

```
src/
  routes/     TanStack Router file routes (route tree generated to src/routeTree.gen.ts, not committed)
  features/   cases, leads, queue, staff
  lib/        supabase client, auth store and guard, query client, staff and rules queries, types, formatting
  ui/         AppShell, DataTable, atoms (buttonStyles, Tabs, StatusChip, SegmentedControl), forms, brand
  styles/     tokens.css (copied verbatim from tandem-tms; keep in sync)
```

Copied from tandem-tms and meant to stay in sync: `styles/tokens.css`, `ui/atoms/buttonStyles.ts`,
`ui/atoms/Tabs.tsx`, `ui/brand/TandemMark.tsx`. Differences to settle when moving into Tandem: writes here go
straight to RLS-guarded tables (Tandem routes writes through `invoke_action`), sign-in is an email link on
OO_Recruiting (Tandem uses email and password on Tandem_Base), and forms use plain controlled state rather than
React Hook Form and Zod.

## Screens

| Path | What it does |
|------|--------------|
| `/` | Board of cases by stage (in progress), plus onboarded and withdrawn or disqualified lists |
| `/leads` | Qualified leads with no case yet; **Open case** calls `open_case()` (recruiters and admins) |
| `/cases/:id` | One case: checklist by stage (status, expiry, due date, note, file), driver and truck records, check results, previous employers with logged attempts, files, activity log; assign, target start, withdraw or disqualify |
| `/queue` | Items received and waiting for your role to verify, past-due items, items expiring in 30 days |
| `/staff` | Admins: change roles, deactivate, add staff by email (`grant_staff()`) |

Roles: **admin** everything; **recruiter** open cases, upload, set statuses, no drug test or Clearinghouse results,
can only verify items whose `requirement_types.verify_roles` include recruiter; **safety** verifies every item and sees
confidential results (the qualifications@us1logistics.com team); **viewer** read only.

Verifying an item with a renewal period and no expiry date fills the expiry in (CDL uses the driver's CDL expiry).
No SSN is stored anywhere in the app.

## Sign-in

Email magic link (Supabase Auth). A new person signs in once, which creates their login, and an admin then adds
them on the Staff page. Until then they see a "no staff access yet" page and RLS returns no rows.

First admin: after signing in once, run in the Supabase SQL editor

```sql
select grant_staff('<your email>', 'admin', '<your name>');
```

Supabase settings (Authentication, URL configuration): Site URL `https://onboard.tandemtms.com`, and add
`https://onboard.tandemtms.com/**` and `http://localhost:5173/**` to the redirect URLs.

## Develop

```sh
cd app
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # generate routes, type-check and build to dist/
```

`src/lib/config.ts` holds the project URL and publishable key (public by design; never put a service role key
in this app). `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` override them.

## Database

Migrations in `supabase/migrations/`, applied to OO_Recruiting through the Supabase MCP or SQL editor:

- `20261205000000_onboarding_phase1.sql` and `..._hardening.sql`: tables, triggers, RLS, storage bucket (applied)
- `20261206000000_staff_admin.sql`: `grant_staff()` for the Staff page

## Deploy (Cloudflare Workers, static assets)

`wrangler.jsonc` serves `dist/` from a Worker named `onboard-tandem` with single-page-app fallback.

- Root directory: `app`
- Build command: `npm ci && npm run build`
- Deploy command: `npx wrangler deploy`
- Production branch: `main`
- Custom domain: `onboard.tandemtms.com`
