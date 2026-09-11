# College Suggester — Design System

| | |
|---|---|
| **Version** | 1.0 (Draft — for review) |
| **Date** | 2026-09-11 |
| **Based on** | `proposedUIDesign.jpeg` (client mockup), [03-sitemap-and-pages.md](03-sitemap-and-pages.md) (screens), spec §2.18 (4 languages) |
| **Visual preview** | [design/style-guide.html](design/style-guide.html) — open in any browser |
| **Becomes** | CSS variables + Tailwind theme + shadcn/ui components in the Phase 0 project setup |

The mockup's look is kept (trustworthy blue, green for free / WhatsApp actions, coloured plan tiers). This document turns it into **exact, reusable rules** so every page — in English, Hindi, Bengali and Odia, on a 360 px phone or a desktop — looks consistent and premium.

---

## 1. Principles

1. **Trust first** — calm blues, real photos, clear facts. No flashing banners, fake countdowns or "only 2 seats left" (client rule: no pressure or misleading urgency).
2. **Contact is never more than one tap away** — Call / WhatsApp / Enquire always visible (mobile sticky bar, header).
3. **Mobile-first** — every screen is designed at 360 px first, then scaled up.
4. **Four scripts, one look** — every component must fit longer Hindi / Bengali / Odia text without breaking.
5. **Accessible by default** — WCAG 2.1 AA contrast, 44 px touch targets, visible keyboard focus.
6. **Reuse, don't reinvent** — pages are assembled only from the components in §8.

---

## 2. Colour

### 2.1 Palette (from the mockup)

| Family | Token | Hex | Use |
|---|---|---|---|
| **Brand blue** | `blue-50` | `#EBF5FF` | Section tint, selected rows |
| | `blue-100` | `#E1EFFE` | Badge backgrounds |
| | `blue-300` | `#A4CAFE` | Focus ring |
| | `blue-600` | `#1C64F2` | Links on dark tint, icons |
| | **`blue-700`** | **`#1A56DB`** | **Primary** — main buttons, links, headline accent |
| | `blue-800` | `#1E429F` | Primary hover / pressed, badge text |
| **Ink / navy** | `ink` | `#0F1E46` | Headings |
| | `navy-950` | `#0A1633` | Footer, final CTA band |
| **Neutrals** | `gray-50` | `#F9FAFB` | Admin page background |
| | `gray-100` | `#F3F4F6` | Disabled fields, "Closed" badge |
| | `gray-200` | `#E5E7EB` | Borders, dividers |
| | `gray-400` | `#9CA3AF` | Placeholder text, disabled icons |
| | `gray-500` | `#6B7280` | Muted text (≥ 14 px only) |
| | `gray-600` | `#4B5563` | Body text |
| | `gray-800` | `#1F2937` | Strong text on tints |
| **Surface** | `surface` | `#FFFFFF` | Page, cards |
| | `surface-alt` | `#F5F8FF` | Alternate sections (light blue tint, as in mockup) |
| **Green** (free / WhatsApp / success) | `green-100` | `#DCFCE7` | Success badge background |
| | **`green-700`** | **`#15803D`** | **CTA buttons** — Get Free Counselling, WhatsApp, Get My College List |
| | `green-800` | `#166534` | CTA hover, success badge text |
| | `whatsapp` | `#25D366` | WhatsApp **logo only** (brand colour) |
| **Amber** (attention) | `amber-100` | `#FEF3C7` | Moderate / Closing soon / Hidden badges |
| | `amber-500` | `#F59E0B` | Warning icons, borders |
| | `amber-800` | `#92400E` | Text on amber backgrounds |
| **Orange** (Complete plan) | `orange-50` | `#FFF7ED` | Plan card header tint |
| | `orange-700` | `#C2410C` | Complete plan button |
| **Violet** (Premium plan) | `violet-50` / `violet-100` | `#F5F3FF` / `#EDE9FE` | Plan header tint, "Enquired again" badge |
| | `violet-700` | `#6D28D9` | Premium plan button |
| | `violet-800` | `#5B21B6` | Text on violet tint |
| **Red** (errors) | `red-50` | `#FEF2F2` | Error field background |
| | `red-700` | `#B91C1C` | Error text, destructive admin buttons |

### 2.2 Semantic tokens (what developers use)

| Token | Value | Token | Value |
|---|---|---|---|
| `--color-primary` | blue-700 | `--color-text-heading` | ink |
| `--color-primary-hover` | blue-800 | `--color-text` | gray-600 |
| `--color-cta` | green-700 | `--color-text-muted` | gray-500 |
| `--color-cta-hover` | green-800 | `--color-border` | gray-200 |
| `--color-surface` | white | `--color-focus` | blue-300 |
| `--color-surface-alt` | #F5F8FF | `--color-danger` | red-700 |
| `--plan-basic` | green-700 | `--plan-standard` | blue-700 |
| `--plan-premium` | violet-700 | `--plan-complete` | orange-700 |

### 2.3 Contrast check (WCAG 2.1 AA needs ≥ 4.5 : 1 for normal text)

| Text / background | Ratio | Result |
|---|---|---|
| White on blue-700 (primary button) | 6.2 : 1 | ✅ |
| White on green-700 (CTA button) | 5.0 : 1 | ✅ |
| White on violet-700 (Premium) | 7.1 : 1 | ✅ |
| White on orange-700 (Complete) | 5.2 : 1 | ✅ |
| gray-600 body text on white | 7.6 : 1 | ✅ |
| gray-500 muted text on white | 4.8 : 1 | ✅ (14 px +) |
| green-800 on green-100 (badge) | 6.5 : 1 | ✅ |
| amber-800 on amber-100 (badge) | 6.4 : 1 | ✅ |
| ⚠️ White on **green-600** `#16A34A` | 3.3 : 1 | ❌ — the brighter mockup green fails; **use green-700** for buttons |
| ⚠️ White on **amber / orange-500** | ≈ 2 : 1 | ❌ — use orange-700 for buttons, amber only for tints and icons |

Colour is never the only signal: statuses always have text (and an icon where useful).

---

## 3. Typography

### 3.1 Fonts — all free (Google Fonts), self-hosted by Next.js at build time

| Language | Headings | Body & UI | Why |
|---|---|---|---|
| English | **Poppins** 600 / 700 | **Inter** 400 / 500 / 600 | Poppins matches the mockup's bold geometric headings; Inter is highly readable for UI, numbers and tables |
| Hindi (`hi`) | **Noto Sans Devanagari** 600 / 700 | Noto Sans Devanagari 400 / 500 | Designed to harmonise with Latin text; excellent readability |
| Bengali (`bn`) | **Noto Sans Bengali** 600 / 700 | Noto Sans Bengali 400 / 500 | Same family → consistent look across languages |
| Odia (`or`) | **Noto Sans Oriya** 600 / 700 | Noto Sans Oriya 400 / 500 | Same family |
| Future languages | Noto Sans *script* | same | Noto covers all 22 scheduled languages (I18N-12) |

- Each page loads **only its own language's font** (+ Inter for Latin fragments like "B.Tech", "JEE", numbers).
- Fonts are downloaded at build time and served from our own server — no calls to Google when students visit (faster, private, free).
- Every page sets its language (`<html lang="hi">`) so the right font, line height and screen-reader voice are used.

### 3.2 Type scale (mobile → desktop)

| Style | Size (px) | Weight | Line height (Latin / Indic) | Use |
|---|---|---|---|---|
| Display | 30 → 48 | 700 | 1.2 / 1.45 | Hero headline |
| H1 | 26 → 36 | 700 | 1.25 / 1.45 | Page titles |
| H2 | 22 → 28 | 700 | 1.3 / 1.5 | Section titles |
| H3 | 18 → 20 | 600 | 1.35 / 1.55 | Card titles |
| Body L | 17 → 18 | 400 | 1.6 / 1.75 | Hero sub-heading, intros |
| Body | 16 | 400 | 1.6 / 1.75 | Default text |
| Small | 14 | 400 / 500 | 1.5 / 1.7 | Card details, helper text |
| Caption | 12 (Indic 13) | 500 | 1.4 / 1.6 | Badges, labels — never smaller |

### 3.3 Rules for Hindi, Bengali and Odia

- **Taller line height** (table above) — Indic scripts have marks above and below the letters.
- **No letter-spacing** and **no italics** on Indic text (these scripts have no true italics).
- **Allow 30–40 % longer text** — buttons size to their label, card titles can wrap to 2 lines, no fixed widths on text containers.
- **Never put text inside images** — it can't be translated.
- **Numbers**: Latin digits in every language; money in Indian format — `₹3,50,000` or `₹3.5 Lakh`. Dates written out: `31 May 2027` (month names translated automatically).

---

## 4. Spacing, layout & breakpoints

| Token | px | Token | px |
|---|---|---|---|
| `space-1` | 4 | `space-6` | 24 |
| `space-2` | 8 | `space-8` | 32 |
| `space-3` | 12 | `space-10` | 40 |
| `space-4` | 16 | `space-12` | 48 |
| `space-5` | 20 | `space-16` / `space-20` | 64 / 80 |

| Item | Mobile | Tablet | Desktop |
|---|---|---|---|
| Breakpoint | < 768 px | 768–1023 px | ≥ 1024 px (wide ≥ 1280) |
| Design width | **360 px** | 768 px | 1280 px |
| Page side padding | 16 px | 24 px | 32 px |
| Content max width | — | — | 1200 px |
| Grid | 4 columns | 8 columns | 12 columns |
| Section spacing (top/bottom) | 48 px | 64 px | 80 px |

## 5. Shape & depth

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 6 px | Small badges |
| `radius-md` | 8 px | Buttons, inputs, dropdowns |
| `radius-lg` | 12 px | Cards |
| `radius-xl` | 16 px | Hero form card, modals, bottom sheets |
| `radius-full` | 9999 px | Chips, pills, avatars |
| `shadow-xs` | `0 1px 2px rgba(15,30,70,.06)` | Cards at rest |
| `shadow-sm` | `0 4px 12px rgba(15,30,70,.08)` | Card hover, dropdown menus |
| `shadow-lg` | `0 12px 32px rgba(15,30,70,.14)` | Hero form, modals, sticky bar |
| Border | 1 px gray-200 | Cards, inputs, tables |
| Focus ring | 3 px blue-300 + 1 px blue-700 | Every focusable element (keyboard users) |

## 6. Icons, images & motion

- **Icons:** Lucide (free, open source; the default set for shadcn/ui) — 20 px default, 16 small, 24 large, 1.75 stroke. Official WhatsApp logo for WhatsApp buttons only.
- **University images:** 16 : 9, WebP in 3 sizes (thumbnail / card / full), lazy-loaded; logos inside a white 1 : 1 box so any logo shape looks tidy.
- **Hero / people photos:** only images the client has the right to use (the mockup's photo must be licensed or replaced).
- **Motion:** 150–200 ms ease-out for hover / press, 200–250 ms for drawers and modals; switched off for users who prefer reduced motion. No auto-playing carousels without pause controls.

---

## 7. Content & voice

- **Tone:** friendly, clear, respectful to students *and* parents. Short sentences.
- **Consistent button wording** (translated consistently too): *Get Free Counselling* · *Talk to Counsellor* · *WhatsApp Now* · *View Details* · *Ask Counsellor* · *Apply / Get Admission Help* · *Compare Now* · *Get My College List* · *Get Started*.
- **English buttons in Title Case**, never ALL CAPS (easier to read, and caps don't exist in Indic scripts).
- **Honest labels:** "Approx. fee", "Indicative match", source dates on data — never invented numbers (TRUST-04).

---

## 8. Components

Every page is built only from these. Each lists its variants and required states.

### 8.1 Actions

| Component | Variants | Sizes | States & rules |
|---|---|---|---|
| **Button** | `primary` (blue) · `cta` (green) · `outline` (blue border, white) · `ghost` · `whatsapp` (green + logo) · `danger` (admin) · plan tiers (`basic`, `standard`, `premium`, `complete`) | `sm` 36 px · `md` 44 px · `lg` 52 px | default · hover · pressed · focus · disabled · **loading** (spinner, keeps its width, blocks double-submit). Full width in mobile forms. Icon-only buttons need a spoken label |
| **Link** | inline · standalone ("View all →") | — | underline on hover, visible focus |

### 8.2 Forms

| Component | Rules |
|---|---|
| **Text input / textarea** | 44 px (48 px in mobile forms), label **above** (never placeholder-only), helper text below, error = red text + icon + red border, correct `autocomplete` (name, tel, email) |
| **Phone input** | Fixed `+91` prefix, numeric keyboard on mobile, accepts spaces / +91 / 0 and cleans them, error "Enter a 10-digit mobile number" |
| **Select / dropdown** | Searchable when > 10 options (courses, cities); budget uses the shared ranges (`tools/catalogue.py`) |
| **Percentage slider** | Slider + number box side by side (as in mockup), 0–100, step 1, both stay in sync |
| **Checkbox (consent)** | Unticked by default, links to Privacy Policy, required before submit (DPDP) |
| **Form layout** | One column on mobile; errors summarised at top on submit; submit button shows loading; success → `/thank-you` |

### 8.3 Display

| Component | Rules |
|---|---|
| **Badge** | Admission: Open (green) · Opening Soon (blue) · Closing Soon (amber) · Closed (gray). Match: Good (green) · Moderate (amber). Special: Most Popular (solid blue) · NEW (solid blue) · Enquired again (violet) · ✓ Verified number (green) · Live (green) / Hidden (amber) |
| **Lead status** (8, with dot colour) | New (blue) · Contacted (sky) · Interested (green) · Follow-up (amber) · Subscription Purchased (violet) · Admission Processing (indigo) · Admission Completed (solid green) · Not Interested (gray) |
| **University card** | Logo + 16 : 9 image, name (H3, 2 lines max), status badge, 📍 location, popular courses (max 3, "+2 more"), approx. fee range, placement %. Buttons: *View Details* (primary) + *Ask Counsellor* (outline); search results add eligibility line + *Apply / Get Admission Help* (cta). Mobile: image on top, buttons full width |
| **Course tile** | Icon + label, 2-line label allowed |
| **Plan card** | Tier colour header, price, feature list with ✓, CTA in tier colour, "Most Popular" ribbon, equal heights on desktop; stacked on mobile |
| **Compare table** | First column sticky on mobile, horizontal scroll, neutral styling (no "winner" colouring) |
| **Stepper** | How-it-works (5 steps), checkout, import wizard |
| **Testimonial card · stat tile** | Shown only when real and switched on in admin |
| **FAQ accordion** | Keyboard accessible, FAQ schema for Google |
| **Table / data grid** (admin, Partner Lead Sheet) | 48 px rows, sticky header, tabular numbers, masked phone with 📞 / 💬 icon buttons (44 px tap area), inline status select with dot, follow-up date picker, remarks edited inline (saves with a toast). **On mobile, rows turn into cards** (a 15-column table can't fit 360 px) |

### 8.4 Navigation & layout

| Component | Rules |
|---|---|
| **Header** | Desktop: logo, menu, 🌐 language, Call Now (outline), WhatsApp (whatsapp), Login, "Join as Partner" text link. Mobile: logo + Call icon + ☰ menu → drawer with menu, language, Login, Join as Partner |
| **Language switcher** | Native names: English · हिन्दी · বাংলা · ଓଡ଼ିଆ — keeps the same page |
| **Mobile sticky bar** | Fixed bottom, 56 px + phone safe-area, 3 equal buttons: 📞 Call · 💬 WhatsApp · 📝 Enquire. Shown on public pages only; hidden on checkout and while the keyboard is open |
| **Modal / bottom sheet** | Step-2 lead form, filters on mobile: full-height bottom sheet on mobile, centred modal on desktop, focus kept inside, closes with ✕ / Esc |
| **Footer** | Navy-950 background, link columns, legal links, social icons |
| **CTA blocks** | Soft CTA (inline, light tint) and Final CTA band (navy) |
| **Admin shell** | Left sidebar, page header with actions, language tabs with translation status dots, Live / Hidden switch with confirmation |

### 8.5 Feedback

Toast (success / error, 4 s, dismissible) · inline alert · empty states with a helpful action ("No leads yet — import a sheet") · skeleton loaders (no layout jumping) · friendly 404 / error pages.

---

## 9. Accessibility checklist (every screen)

- [ ] Text contrast ≥ 4.5 : 1 (large text ≥ 3 : 1) — use the tokens above
- [ ] Touch targets ≥ 44 × 44 px
- [ ] Visible focus ring on everything clickable; logical tab order
- [ ] Every input has a visible label; errors in text, not colour only
- [ ] Correct page language (`lang`) and translated `alt` text on images
- [ ] Works with zoom up to 200 % and screen readers (headings in order, landmarks)
- [ ] Respects reduced-motion settings

---

## 10. How this becomes code (Phase 0 setup)

1. Tokens above → CSS variables + Tailwind theme (one file, no hard-coded colours anywhere else).
2. shadcn/ui components themed with these tokens; Lucide icons.
3. A development-only **`/styleguide`** page renders every component in all 4 languages.
4. **Automated screenshot tests** (Playwright, free) photograph that page on each change — if a change accidentally alters a component's look, the test fails before it reaches the client.

---

## 11. Mobile screen designs (step 4b) — ✅ first set done

**Gallery:** [design/mockups/index.html](design/mockups/index.html) — open in a browser. 15 clickable 360 px screens built only from this design system (shared CSS: `design/assets/design-system.css`):

Students — 01 Home · 02 College list step 2 · 03 Finder results · 04 Universities · 05 Filters sheet · 06 University page · 07 Compare · 08 Plans · 14 Thank you · 15 Enquire form
Partners — 09 Join as Partner · 10 Login chooser · 11 Partner login · 12 My Leads (Lead Sheet) · 13 Add Student

All data in the mockups is fictional. Still to design (before each is built): course pages, Admission 2026, landing-page template, contact / about / legal template, desktop layouts, and admin screens (desktop-first, shadcn/ui).
