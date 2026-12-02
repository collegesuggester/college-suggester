# College Suggester

A multi-language (English, Hindi, Bengali, Odia) college-guidance and admission-support platform. Students search and compare universities and get free counselling. Partners (counsellors) work the leads, and students can buy admission-support plans.

**Status:** Phase 0 (discovery & foundation). The application skeleton is in place; features are built step by step and phase by phase ([plan](docs/02-analysis-and-phase-plan.md#8-phased-delivery-plan)).

## Development

Requires **Node.js 24+** (npm is included).

> **Windows PowerShell:** if `npm` fails with _"running scripts is disabled on this system"_, either type `npm.cmd` instead of `npm` (e.g. `npm.cmd run dev`), or allow local scripts once for your user: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.

```bash
npm install          # install dependencies (exact versions from package-lock.json)
npx playwright install chromium   # one-time: browser for end-to-end tests
npm run dev          # local development server, http://localhost:3000
npm run build        # production build (.next/standalone = self-contained server)
npm start            # run the production build (the same server we deploy)

npm run check        # lint + typecheck + format check + unit tests (run before every push)
npm run lint         # ESLint, zero warnings allowed
npm run typecheck    # generate Next.js route types, then TypeScript check
npm run format       # auto-format with Prettier
npm test             # unit tests (Vitest + React Testing Library)
npm run test:coverage
npm run test:e2e     # production build, then end-to-end tests in mobile + desktop Chrome
npm run test:db      # database rules + seed tests (on a separate *_test database)
```

### Quality gates

| When                 | What runs automatically                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| `git commit`         | ESLint + Prettier on the changed files (`lint-staged`)                                                 |
| Commit message       | Must follow Conventional Commits (`commitlint`)                                                        |
| `git push`           | Typecheck (run `npm test` yourself before committing; CI runs every test)                              |
| Every push / PR (CI) | Lint, typecheck, format check, unit tests with coverage, build, e2e tests (`.github/workflows/ci.yml`) |
| Every push / PR (CI) | On PostgreSQL 18: apply all migrations to a fresh database, schema-drift check, seed, database tests   |

Unit tests live next to the code (`src/**/*.test.tsx`); end-to-end tests live in `e2e/`. Async Server Components are covered by e2e tests (Vitest can't render them yet), so the rules they rely on — building a menu, reading a setting, formatting a phone number — live in pure modules that are unit-tested on their own.

### Design system in code

| What                           | Where                                    | Notes                                                                                                                                                                   |
| ------------------------------ | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colours, radius, shadows, type | `src/app/globals.css` (`@theme`)         | Mirrors [docs/05](docs/05-design-system.md). Tailwind's default palette is removed, so only brand colours exist (`bg-primary-700`, `text-ink`, `bg-green-700` …)        |
| Fonts                          | `src/app/fonts.ts`                       | Self-hosted. Inter + Poppins preloaded; Noto Sans Devanagari / Bengali / Oriya load only when that script is on screen. `:lang(hi/bn/or)` switches font and line height |
| Components                     | `src/components/ui/` (`Button`, `Badge`) | Variants via `class-variance-authority`; merge classes with `cn()` from `src/lib/cn.ts`                                                                                 |
| Page container                 | `container-page` utility                 | 1200px max, 16 / 24 / 32px side padding                                                                                                                                 |

### Site shell (header, footer, mobile bar)

| Piece                      | Where                                 | Notes                                                                                                                          |
| -------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Header, footer, sticky bar | `src/components/layout/`              | Wrapped around every public page by `src/app/[locale]/layout.tsx`, which also provides the skip link and the `<main>` landmark |
| Menu links                 | `menus` / `menu_items` tables         | Seeded for the header and three footer columns; the client renames, reorders and hides them in the admin panel (ADM-05)        |
| Phone / WhatsApp / address | `site_settings` → `contact`           | Empty until the client provides real details, and every button that needs one is hidden until then (TRUST-04)                  |
| Not-yet-built pages        | `is_visible = false` on the menu item | A link appears the day its page exists, so navigation never points at a 404. An e2e test checks every visible link returns 200 |
| Login / Join as Partner    | `src/config/features.ts`              | `partnerPortal` is switched on by the step that builds the Partner module; `studentPortal` waits for Phase 2 (DASH-01)         |

**Pages render per request** (`export const dynamic = "force-dynamic"` in the locale layout). The header, footer and menus come from the database and the client expects an admin edit to be live immediately, so pre-rendering would freeze them into the build. Worth revisiting when next-intl supports Next's Cache Components.

Because of that, **the e2e tests need a database.** They get their own, `college_suggester_e2e`, rebuilt from nothing before every run (migrations, seed, fixtures — `scripts/prepare-e2e-database.ts`), so the data they create never appears in the development database and every run starts the same.

### Languages (i18n)

English (default, no prefix), Hindi `/hi`, Bengali `/bn`, Odia `/or`, using [next-intl](https://next-intl.dev).

| Rule                                                             | How                                                                                                                                                      |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The URL decides the language                                     | `src/app/[locale]/…` pages; `/en/x` redirects to `/x`                                                                                                    |
| Browser language is **never** used to redirect (Google's advice) | `localeDetection: false` in `src/i18n/routing.ts`                                                                                                        |
| An explicit choice is remembered (1 year)                        | Language links write the `NEXT_LOCALE` cookie; `src/proxy.ts` sends a returning visitor from an English address to their language (real page loads only) |
| Search engines see every language                                | hreflang + canonical tags via `languageAlternates()` / `localizedPath()` in `src/i18n/alternates.ts`                                                     |
| Logged-in areas have no language prefix                          | `/admin`, `/partner`, `/student` are excluded from the proxy                                                                                             |
| Unknown pages                                                    | Real 404 in the visitor's language (`[locale]/not-found.tsx`)                                                                                            |

- **Fixed text** lives in `messages/<locale>.json` (see `messages/README.md`). Keys are type-checked (`src/types/next-intl.d.ts`) and a test fails if any language is missing a key.
- **Links** in public pages: use `Link` from `src/i18n/navigation.ts` (keeps the language), not `next/link`.
- **Add a language later** (I18N-12): add it to `routing.locales`, create `messages/<locale>.json`, add its native name in `src/i18n/languages.ts` and its font in `src/app/fonts.ts` + `globals.css`.

### Database (PostgreSQL + Prisma 7)

PostgreSQL **17** locally (Windows), **18** in CI and on the server. Design: [docs/04](docs/04-database-design.md).

**First-time setup:** create the `college_suggester` user and database (pgAdmin → Query Tool, two statements run separately):

```sql
CREATE ROLE college_suggester WITH LOGIN CREATEDB PASSWORD 'your-password';
CREATE DATABASE college_suggester OWNER college_suggester;
```

Then copy `.env.example` to `.env`, put the password in `DATABASE_URL`, and:

```bash
npm run db:migrate   # apply migrations (prisma migrate dev)
npm run db:seed      # starting data; safe to re-run, never overwrites admin edits
npm run db:fixtures  # sample colleges for development and the browser tests
npm run db:studio    # browse the tables in your browser (Prisma Studio)
```

| What                       | Where                                                                                                                                                                                                           |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tables                     | `prisma/schema.prisma` (config: `prisma7.config.ts`)                                                                                                                                                            |
| Versioned changes          | `prisma/migrations/`. Database-enforced rules (CHECK constraints) are hand-written at the end of the migration SQL                                                                                              |
| Starting data              | `prisma/seed.ts`, reading `data/catalogue.json` + `data/starter-universities.json` (the same files the Excel templates use)                                                                                     |
| Lead tables                | Added by `20260916094431_add_lead_capture`: `leads`, `lead_enquiries`, `lead_activities`, `consent_texts`. Lead codes (`LD-000123`) come from a database sequence, so two forms sent at once can't collide      |
| Sample colleges            | `prisma/fixtures.ts` — four **invented** colleges (slugs start `test-`) so the catalogue pages have something to show. Never runs against production, and no real college is ever shown with figures we made up |
| Using the database in code | `import { db } from "@/lib/db"`: server-only (the build fails if it reaches browser code)                                                                                                                       |

Rules:

- **Never change a database by hand.** Every change is a migration in a pull request. CI fails if `schema.prisma` and the migrations disagree.
- `npm run test:db` wipes and rebuilds only a database whose name ends in `_test`. Prisma blocks `migrate reset` when an AI assistant runs it until the user explicitly agrees.
- The e2e run rebuilds only a database whose name ends in `_e2e` (`npm run db:e2e` does it by hand).

### Catalogue pages

| What                            | Where                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search, state and city listings | `src/app/[locale]/universities/` — all three share `UniversityListPage`                                                                                                                                                                                                                                                                                                                                                       |
| The URL is the filter           | `src/lib/catalogue/university-filters.ts`: every filter lives in the query string, so a result list can be shared and crawled (SRCH-06). Unknown values are ignored, never rejected                                                                                                                                                                                                                                           |
| Reading the catalogue           | `src/lib/catalogue/universities.ts` — only `live` rows, ever                                                                                                                                                                                                                                                                                                                                                                  |
| Ordering and paging             | `src/lib/catalogue/university-list.ts` (pure): unknown ranks and fees always sort last                                                                                                                                                                                                                                                                                                                                        |
| Money and names                 | `src/lib/catalogue/format.ts` (pure): lakh / crore, Indian digit grouping, English fallback for translated place names                                                                                                                                                                                                                                                                                                        |
| Course pages                    | `/courses`, `/courses/{category}`, `/courses/{category}/{course}` and `/universities/{university}/courses/{course}`. Every figure (fee range, minimum %, exams, modes) comes from live colleges — `src/lib/catalogue/course-pages.ts` (pure, tested). A course gets a page once a live college offers it or it has a description, so there are no empty pages; a course under the wrong category redirects to its one address |

A search loads the matching rows and finishes the work (cheapest fee, ordering, paging) in memory — right for a catalogue of about 100 colleges, and capped so it can't grow quietly. Filtered lists are `noindex` with a canonical pointing at the plain list, so filter combinations don't compete with each other in search results.

### Admin panel and sign-in

`/admin` is English only and sits outside language routing, so it is never `/hi/admin`.

| What            | Where                                                                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who may do what | `src/lib/auth/permissions.ts` (pure) — one table of roles and capabilities, used by every page and every action                                                                                   |
| Passwords       | `src/lib/auth/password.ts` — argon2id at OWASP's baseline settings                                                                                                                                |
| Sessions        | `src/lib/auth/session.ts` — a row in the database, not just a cookie, so suspending an account ends it on the **next request** (PRT-10). The cookie holds a random token; only its hash is stored |
| The panel       | `src/app/admin/(panel)/` — everything inside is behind one layout that checks the session, so a page can't be added later and left open                                                           |
| Leads inbox     | `src/app/admin/(panel)/page.tsx` + `src/lib/leads/admin-leads.ts`                                                                                                                                 |
| Working a lead  | `src/lib/leads/update-lead-action.ts` — status, remark and follow-up in one save, each written to the lead's append-only history                                                                  |

**The first account** is made on the server, not in a seed:

```bash
npm run admin:create -- --email owner@example.in --name "Owner"
```

It generates a password and prints it once. There is no default password anywhere in this repository. `npm run db:fixtures` adds two throwaway accounts for development and the browser tests, and refuses to run against production.

### Managing universities

`/admin/universities` — for admins and content editors.

| Rule                                    | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New = Hidden                            | A new university is never on the website until someone makes it live                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| No guessed data (ADM-10)                | **Make live** is refused until it has a "Last verified" date and at least one source link — `liveBlockers()` in `src/lib/catalogue/university-schema.ts` (pure, tested)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The form's rules match the database's   | Same file: PIN code, years, fee ranges, "without donation" needs proof. Indian number formats ("1,20,000", "₹ 80,000") are read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Delete = Archive (ADM-09)               | Archive hides it and sends its address to the city, state or all-universities page; Restore brings it back as Hidden. The database refuses an archived row that is live                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Addresses never break                   | Changing a university's address leaves a permanent redirect behind. Old addresses are followed to the end in one hop, loops are refused — `src/lib/content/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Course catalogue                        | `/admin/courses`: the fields and courses students browse. Add, rename, hide and reorder fields; add courses and write what students read (overview, eligibility, career scope, admission process, Google title). A course's and a field's web address is fixed once created; a course moved to another field still resolves. Archive redirects to the field or the course list (whole list first for a field's last course); the database refuses an archived course that is live. Hidden and archived courses are never offered in the enquiry form. Code: `src/lib/catalogue/course-catalogue-*.ts`                                                                                                                                                                                                                   |
| Courses and fees                        | The "Courses and fees" tab. Each course row has its own Live/Hidden: a course only goes live with the date its fees were checked and a source link — `courseLiveBlockers()` in `src/lib/catalogue/university-course-schema.ts`. The same course is listed once per specialisation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Dates, scholarships, FAQs               | Tabs next to "Courses and fees". Small parts of one page, so a removed one is deleted after a confirmation step; an FAQ can also be hidden. Scholarships and FAQs keep the order set with the arrows; dates are always soonest first                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Import from Excel                       | `/admin/universities/import`: download the University Data Template, upload it, check the preview, confirm. Every row goes through the same rules as the forms; Hidden rows may be incomplete, Live rows need every orange column. Matched by exact name (existing ones are updated, their address kept). Confirm applies the stored preview in one transaction, all or nothing, and each import is kept in `catalogue_imports`. Code: `src/lib/catalogue/import/`                                                                                                                                                                                                                                                                                                                                                      |
| Images                                  | The "Images" tab: logo and up to 20 photos. Only real JPEG, PNG or WebP (read from the bytes; SVG never), up to 5 MB. Every upload is turned upright, stripped of camera and GPS data and saved as WebP in three sizes (`src/lib/media/`). Stored in `UPLOADS_DIR` (default `./uploads`), served from `/media/…` with a one-year cache; the e2e run uses `.e2e-uploads`                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Top-20 list, fee ranges, stars, filters | The client's Top-20 private/deemed list is in `data/top-universities.json` and loads with `npm run db:load-top` as **Hidden** drafts (one B.Tech CSE row each; safe to re-run; a university already in the catalogue is matched by name and only gets its placement level). A course fee can be a range (₹22–25 L) or "starting from" (₹16 L+); a university has a 1–5 star placement level shown on its card; entrance exams have a kind (national, state, university, merit) that drives the Admission filter. Search filters added: region (Delhi NCR, South India), admission route, "my 12th %" (never matches a course with no stated minimum) and budget bands up to ₹20 L+. Code: `src/lib/catalogue/top-universities.ts`, `regions.ts`, `university-filters.ts`                                                |
| Campus groups and cutoffs               | Sister campuses (SRM Chennai, SRM Delhi-NCR) stay separate universities, each with its own fees, and share a **Campus group** name so their pages link to each other. The **Cutoffs** tab holds last year's closing rank per course, exam, year and seat category, copied from the official counselling result; every row needs its source link. Students see the cutoffs on the course; the "My JEE Main rank" filter lists only colleges with a published General cutoff and marks each Likely (within 90% of it) or Possible (up to 110%), indicative only. The percentile box turns a percentile into a rank with the official candidate count (site setting `jee_main_candidates`, empty until entered) and stays hidden without it. Code: `src/lib/catalogue/cutoffs.ts`, `cutoff-schema.ts`, `cutoff-actions.ts` |
| Typing is never lost (every form)       | React empties a `<form action>` after every submit, even a rejected one. Forms use `keepValuesOnSubmit` (and `useResetAfterSuccess` where a saved form should clear) from `src/components/forms/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

### Leads, content, settings and staff (admin)

| Area                          | Where and how                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leads: add, import, export    | `/admin/leads/new`, `/admin/leads/import` (Excel, CSV or a Google Sheet link; column matching; preview then confirm, all or nothing), Export to Excel on the inbox. A number already in the CRM is never added twice or moved to another partner. Code: `src/lib/leads/`                                                                                 |
| Leads: archive, erase, delete | Archive hides and can be restored; Erase (DPDP) clears the student's details and keeps the statistics; Delete as spam only for a lead no partner ever held. A partner who never did anything can be deleted; otherwise suspend and move their leads. Rules: `src/lib/leads/lead-removal.ts`                                                              |
| Dashboard                     | `/admin/dashboard`: leads today and this week, unassigned, not contacted, applications waiting, taps, sources                                                                                                                                                                                                                                            |
| Settings                      | `/admin/settings`: contact numbers, admission year, homepage numbers, tracking IDs (GTM, GA4, Ads, Meta Pixel), JEE candidate count. Blank means not shown. Code: `src/lib/content/settings-*.ts`                                                                                                                                                        |
| Content                       | `/admin/content`: homepage sections (show, hide, reorder), pages (About, Terms, Privacy, Refund, Disclaimer: hidden until written), homepage questions, testimonials (only with consent on file), menus, plans, campaign landing pages (`/your-address`)                                                                                                 |
| Admission page                | `/admission`: colleges taking applications and dates to remember, built from the university data                                                                                                                                                                                                                                                         |
| Staff                         | `/admin/users` (Super Admin only): add an Admin or Content Editor with a one-time temporary password, suspend. The first Super Admin: `npm run admin:create -- --email … --name … --role super_admin`                                                                                                                                                    |
| Activity log                  | `/admin/activity` (Admin, Super Admin): every change in the admin and partner panels, and every sign-in, with who, when, from where and each field's before and after. Filter by area, person, dates; a university's History link. Append-only (the database refuses edits and deletes); never stores a student's name or number. Code: `src/lib/audit/` |
| Partner "Forgot password"     | `/partner/forgot-password`: an emailed link that works once for an hour; email goes through Resend, or the server log until it is set up                                                                                                                                                                                                                 |
| Tracking and SEO              | Scripts load only for IDs entered; events `lead_submit`, `call_click`, `whatsapp_click`. `/sitemap.xml` (all languages, hreflang), `/robots.txt`, schema.org blocks. Staging sets `SITE_NOINDEX=1`. Code: `src/components/tracking/`, `src/lib/seo/`                                                                                                     |
| Deployment                    | `deploy/README.md`: server setup, Nginx, systemd, GitHub Actions, backups, restore runbook, launch checklist (written, not yet run on a server)                                                                                                                                                                                                          |

### Partners

| Step           | Where                                  | The rule                                                                                                                                                                    |
| -------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apply          | `/join-as-partner` (4 languages)       | An application is never shown on the site and never becomes an account by itself. One open application per email                                                            |
| Review         | `/admin/partners`                      | **Approve stays disabled until "Documents verified" is ticked** — PAN, ID proof and the signed agreement are checked offline, and only the tick is stored (PRT-13)          |
| Credentials    | Approving                              | Creates the account and shows a temporary password **once**, to pass on by WhatsApp or a call. The partner must choose their own on first sign-in (PRT-12)                  |
| Suspend        | `/admin/partners/PT-…`                 | Ends every session at once; the partner's leads stay put until an admin reassigns them, and the page says so (PRT-10)                                                       |
| Assign         | Lead page, or ticked rows in the inbox | Only a person moves a lead. Every move is kept in `lead_assignments`, and a lead has one live assignment at a time                                                          |
| Lead Sheet     | `/partner` (English)                   | One list, no tabs: new first, then soonest follow-up. The partner's own leads only — scoped in the query, not the page                                                      |
| Masked numbers | `src/lib/partners/contact-action.ts`   | The client's leads never carry their number in the page. Tapping Call or WhatsApp fetches it and **records the tap first** (PRT-16)                                         |
| Own students   | "+ Add student"                        | Full number shown. A number already in the CRM is blocked with a neutral message and the office is alerted — the partner learns nothing about who has that student (PRT-15) |

Staff and partner areas each check the role **in every page as well as the layout**: a Next.js layout isn't re-run on client-side navigation, and partners hold `leads.read` for their own leads, so a layout-only check would have let a partner open the full inbox.

### Compare, finder, plans and the client's own pages

| What                  | Where                                                                                                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compare two colleges  | `src/lib/catalogue/compare.ts` (pure) — the address holds both slugs alphabetically, so A-vs-B and B-vs-A are one page; the reverse redirects                                          |
| Percentage matching   | `src/lib/catalogue/match.ts` (pure) — a course with no cut-off on file is **never** matched, and every result is labelled indicative                                                   |
| The student's list    | `/college-finder/results?ref=LD-…` — the answers are read back from that student's own lead, so the list survives a refresh and nobody sees results without filling the form           |
| Plans                 | `src/lib/content/plans.ts` — names, prices and features come from the database (PLAN-01). "Get started" records plan interest until payments ship                                      |
| About, Contact, legal | `src/lib/content/pages.ts` + the `[...rest]` route. Seeded **hidden and empty on purpose**: legal text is the client's to write, and their footer links stay hidden until they publish |
| Rich text safety      | `src/lib/content/sanitise-html.ts` — admin-written HTML is sanitised on the way out as well as in                                                                                      |

**Razorpay KYC needs Terms, Privacy, Refund and Contact published** (docs/02 R8), so those four are the ones to chase from the client first.

### Lead capture

| What                        | Where                                                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| The form                    | `src/components/leads/` — two steps (G1), one real `<form>` posting to a Server Action, so it works before JavaScript loads              |
| What may be submitted       | `src/lib/leads/lead-schema.ts` (pure) — one schema for the browser and the server; messages are codes the UI translates                  |
| Where the visitor came from | `src/lib/leads/attribution.ts` (pure) — click IDs, then `utm_source`, then the referrer; never a guess, "direct" when unknown            |
| Saving it                   | `src/lib/leads/record-lead.ts` — one lead per mobile number; a repeat enquiry is recorded against the lead that already exists (LEAD-05) |
| Consent                     | `consent_texts` rows, versioned and never edited in place. Each lead stores which exact wording was agreed to (DPDP Act 2023)            |
| Defences                    | Rate limit (`src/lib/security/rate-limit.ts`), optional Cloudflare Turnstile, and the schema — all re-checked on the server              |
| Alerts                      | `src/lib/notifications/lead-alert.ts` — one module, so changing provider is one file. Logs to the console until email is configured      |

A lead is never lost to something that isn't the lead's fault: if Cloudflare can't be reached, or the alert can't be sent, the enquiry is still saved.

### Student sign-in (SMS code)

Enquiry forms never ask for a code (LEAD-07): a code is only for signing in or buying a plan, and it proves the number, marking the student's lead "Verified number".

| What              | Where                                                                                                                                                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which way         | `src/lib/students/availability.ts`: `OTP_SENDER="firebase"` on a live server, `"log"` on a developer's machine and in the browser tests (codes in the log, never sent)                                                                                                       |
| Firebase, browser | `src/components/students/firebase-login-form.tsx`: Google's code loads on the first "Send code"; invisible reCAPTCHA on every request; nothing of Firebase's is stored in the browser                                                                                        |
| Firebase, server  | `src/lib/students/firebase-actions.ts` + `src/lib/auth/firebase-claims.ts` (pure, tested): the ID token is checked against Google's public keys — project, issuer, expiry, a phone sign-in, an Indian mobile, typed in the last 10 minutes. No Firebase secret on the server |
| Then, either way  | `src/lib/students/finish-sign-in.ts`: the account, the enquiry link, the session and the activity log — one place for both                                                                                                                                                   |
| Firebase project  | Phone sign-in enabled, SMS region **India only**, a budget alert, the domain under Authorized domains; real SMS needs the Blaze plan. Steps for the client: [docs/06](docs/06-client-setup-guides.md#5-firebase--sms-codes-for-student-login-about-15-minutes)               |

### Stack and version decisions

| Technology                      | Version      | Why this version                                                                                                                                                                                                 |
| ------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js (App Router, Turbopack) | 16.4         | Latest stable. **Read `node_modules/next/dist/docs/` before writing Next.js code**: v16 has breaking changes (e.g. `middleware` → `proxy`, async `params`)                                                       |
| React                           | 19.2         | The version Next.js 16.4 ships and tests with                                                                                                                                                                    |
| TypeScript                      | 6.0          | Newest version supported by both Next.js and `typescript-eslint` (needs < 6.1). TypeScript 7 has no JavaScript compiler API yet, so type-aware linting would break. Upgrade when `typescript-eslint` supports it |
| ESLint                          | 9            | Next.js's lint config depends on `eslint-plugin-react`, `jsx-a11y` and `import`, which don't support ESLint 10 yet. ESLint runs only in development/CI, never on the live site. Upgrade when they do             |
| Tailwind CSS                    | 4            | Latest stable, CSS-first configuration                                                                                                                                                                           |
| Node.js                         | 24 LTS       | Current long-term-support release                                                                                                                                                                                |
| Output                          | `standalone` | Self-hosted on our own server (Docker), not Vercel                                                                                                                                                               |

Packages that run install scripts must be reviewed and approved (`allowScripts` in `package.json`). Approved so far:

- `unrs-resolver` (lint helper) and `@swc/core` (via `next-intl`): check their native builds
- `prisma` (environment check) and `@prisma/engines` (downloads Prisma's migration engine for the OS)
- `esbuild` (via `tsx` / `vite`): checks its native build
- `@parcel/watcher` (via `next-intl`): no-op unless building from source is requested
- `@firebase/util` (via `firebase`): writes Firebase's default config only when a `FIREBASE_WEBAPP_CONFIG` variable is set (it isn't here)
- `protobufjs` (via `firebase`'s database module, which we don't use): prints a version warning, nothing else

## Documents

| #   | Document                                                    | What it is                                                                                                                                                                                                                                             |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01  | [Requirements specification](docs/01-requirements-spec.md)  | Single English source of truth. Every requirement has an ID (e.g. `LEAD-05`), plus a translation of the client's Hindi notes                                                                                                                           |
| 02  | [Analysis & phase plan](docs/02-analysis-and-phase-plan.md) | Gaps, risks, compliance, tech stack, costs, phases                                                                                                                                                                                                     |
| 03  | [Sitemap & pages](docs/03-sitemap-and-pages.md)             | Every page and URL, access rules, user flows, screens to design                                                                                                                                                                                        |
| 04  | [Database design](docs/04-database-design.md)               | Every table and rule; template → table mapping                                                                                                                                                                                                         |
| 05  | [Design system](docs/05-design-system.md)                   | Colours, type (4 scripts), spacing, components, accessibility. Visual preview: [docs/design/style-guide.html](docs/design/style-guide.html) · **Mobile mockups:** [docs/design/mockups/index.html](docs/design/mockups/index.html) (open in a browser) |
| 06  | [Client setup guides](docs/06-client-setup-guides.md)       | Step-by-step guides to forward to the client: buying the server and domain, Cloudflare, Razorpay, Firebase; plus how keys are handled and what the client still owes                                                                                   |

Client templates (Excel), in `docs/templates/`:

- `College_Suggester_University_Data_Template.xlsx`: data for the first ~100 colleges (10 starter universities pre-filled as _Hidden_)
- `College_Suggester_Lead_Import_Template.xlsx`: outside leads (ads, calls, walk-ins) for import and partner assignment

## Tools

The Excel templates are **generated from code**, so they can be changed and rebuilt at any time:

```bash
python -m pip install -r tools/requirements.txt
cd tools
python build_university_template.py
python build_lead_import_template.py
```

- `tools/catalogue.py`: master lists (states, courses, entrance exams, budgets, sources) shared by every template and, later, the database seed data. **Change lists here only.**
- `tools/xlsx_kit.py`: shared Excel building blocks (styles, dropdowns, validation, Read Me, Field Guide).

## Working agreements

**Branches**

One branch, `main` (trunk-based; decided 2026-09-29). Each change is committed to `main` and pushed:

- Before a push, the pre-push hook runs the type check on your machine (the tests run in CI, below);
  run `npm test` yourself before committing.
- After a push, GitHub runs CI (lint, types, format, unit, database and end-to-end tests). **Only if CI passes** does
  the Deploy workflow put that exact commit on production. A failed CI deploys nothing.
- Staging is a manual button for previews: Actions → Deploy → Run workflow → `staging`.
- For a large or risky change, a short-lived `feature/<short-name>` branch and a pull request into `main` is still
  fine; CI runs on the pull request.

**Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, e.g. `feat(leads): block duplicate phone numbers on import`.

**Quality gates** (from Phase 0 setup): TypeScript strict, lint, unit, integration and end-to-end tests, and database migration checks all run automatically on every change. A change that fails can't be merged. Every requirement ID gets a matching test.

**Secrets:** never commit `.env` files, API keys or passwords. Credentials are only used after the project owner approves them.
