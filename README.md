# College Suggester

A multi-language (English, Hindi, Bengali, Odia) college-guidance and admission-support platform. Students search and compare universities and get free counselling. Partners (counsellors) work the leads, and students can buy admission-support plans.

**Status:** Phase 0 (discovery & foundation). The application skeleton is in place; features are built step by step and phase by phase ([plan](docs/02-analysis-and-phase-plan.md#8-phased-delivery-plan)).

## Development

Requires **Node.js 24+** (npm is included).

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
```

### Quality gates

| When                 | What runs automatically                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| `git commit`         | ESLint + Prettier on the changed files (`lint-staged`)                                                 |
| Commit message       | Must follow Conventional Commits (`commitlint`)                                                        |
| `git push`           | Typecheck + all unit tests                                                                             |
| Every push / PR (CI) | Lint, typecheck, format check, unit tests with coverage, build, e2e tests (`.github/workflows/ci.yml`) |

Unit tests live next to the code (`src/**/*.test.tsx`); end-to-end tests live in `e2e/`. Async Server Components are covered by e2e tests (Vitest can't render them yet).

### Design system in code

| What                           | Where                                    | Notes                                                                                                                                                                   |
| ------------------------------ | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colours, radius, shadows, type | `src/app/globals.css` (`@theme`)         | Mirrors [docs/05](docs/05-design-system.md). Tailwind's default palette is removed, so only brand colours exist (`bg-primary-700`, `text-ink`, `bg-green-700` …)        |
| Fonts                          | `src/app/fonts.ts`                       | Self-hosted. Inter + Poppins preloaded; Noto Sans Devanagari / Bengali / Oriya load only when that script is on screen. `:lang(hi/bn/or)` switches font and line height |
| Components                     | `src/components/ui/` (`Button`, `Badge`) | Variants via `class-variance-authority`; merge classes with `cn()` from `src/lib/cn.ts`                                                                                 |
| Page container                 | `container-page` utility                 | 1200px max, 16 / 24 / 32px side padding                                                                                                                                 |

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

### Stack and version decisions

| Technology                      | Version      | Why this version                                                                                                                                                                                                 |
| ------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js (App Router, Turbopack) | 16.3         | Latest stable. **Read `node_modules/next/dist/docs/` before writing Next.js code**: v16 has breaking changes (e.g. `middleware` → `proxy`, async `params`)                                                       |
| React                           | 19.2         | The version Next.js 16.3 ships and tests with                                                                                                                                                                    |
| TypeScript                      | 6.0          | Newest version supported by both Next.js and `typescript-eslint` (needs < 6.1). TypeScript 7 has no JavaScript compiler API yet, so type-aware linting would break. Upgrade when `typescript-eslint` supports it |
| ESLint                          | 9            | Next.js's lint config depends on `eslint-plugin-react`, `jsx-a11y` and `import`, which don't support ESLint 10 yet. ESLint runs only in development/CI, never on the live site. Upgrade when they do             |
| Tailwind CSS                    | 4            | Latest stable, CSS-first configuration                                                                                                                                                                           |
| Node.js                         | 24 LTS       | Current long-term-support release                                                                                                                                                                                |
| Output                          | `standalone` | Self-hosted on our own server (Docker), not Vercel                                                                                                                                                               |

Packages that run install scripts must be reviewed and approved (`allowScripts` in `package.json`). Approved so far: `unrs-resolver` (checks for the right native build of a lint helper) and `@swc/core` (via `next-intl`; checks its native build, falls back to WebAssembly).

## Documents

| #   | Document                                                    | What it is                                                                                                                                                                                                                                             |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01  | [Requirements specification](docs/01-requirements-spec.md)  | Single English source of truth. Every requirement has an ID (e.g. `LEAD-05`), plus a translation of the client's Hindi notes                                                                                                                           |
| 02  | [Analysis & phase plan](docs/02-analysis-and-phase-plan.md) | Gaps, risks, compliance, tech stack, costs, phases                                                                                                                                                                                                     |
| 03  | [Sitemap & pages](docs/03-sitemap-and-pages.md)             | Every page and URL, access rules, user flows, screens to design                                                                                                                                                                                        |
| 04  | [Database design](docs/04-database-design.md)               | Every table and rule; template → table mapping                                                                                                                                                                                                         |
| 05  | [Design system](docs/05-design-system.md)                   | Colours, type (4 scripts), spacing, components, accessibility. Visual preview: [docs/design/style-guide.html](docs/design/style-guide.html) · **Mobile mockups:** [docs/design/mockups/index.html](docs/design/mockups/index.html) (open in a browser) |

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

- `main`: production-ready only. Never commit directly once development starts.
- `develop`: integration branch, deployed to staging.
- `feature/<short-name>`, `fix/<short-name>`: one branch per change, merged into `develop` after review and green checks.

**Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, e.g. `feat(leads): block duplicate phone numbers on import`.

**Quality gates** (from Phase 0 setup): TypeScript strict, lint, unit, integration and end-to-end tests, and database migration checks all run automatically on every change. A change that fails can't be merged. Every requirement ID gets a matching test.

**Secrets:** never commit `.env` files, API keys or passwords. Credentials are only used after the project owner approves them.
