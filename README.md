# College Suggester

A multi-language (English, Hindi, Bengali, Odia) college-guidance and admission-support platform. Students search and compare universities and get free counselling. Partners (counsellors) work the leads, and students can buy admission-support plans.

**Status:** Phase 0 (discovery & foundation). No application code yet. The build runs step by step and phase by phase ([plan](docs/02-analysis-and-phase-plan.md#8-phased-delivery-plan)).

## Documents

| # | Document | What it is |
|---|---|---|
| 01 | [Requirements specification](docs/01-requirements-spec.md) | Single English source of truth. Every requirement has an ID (e.g. `LEAD-05`), plus a translation of the client's Hindi notes |
| 02 | [Analysis & phase plan](docs/02-analysis-and-phase-plan.md) | Gaps, risks, compliance, tech stack, costs, phases |
| 03 | [Sitemap & pages](docs/03-sitemap-and-pages.md) | Every page and URL, access rules, user flows, screens to design |
| 04 | [Database design](docs/04-database-design.md) | Every table and rule; template → table mapping |
| 05 | [Design system](docs/05-design-system.md) | Colours, type (4 scripts), spacing, components, accessibility. Visual preview: [docs/design/style-guide.html](docs/design/style-guide.html) · **Mobile mockups:** [docs/design/mockups/index.html](docs/design/mockups/index.html) (open in a browser) |

Client templates (Excel), in `docs/templates/`:
- `College_Suggester_University_Data_Template.xlsx`: data for the first ~100 colleges (10 starter universities pre-filled as *Hidden*)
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
