# College Suggester — Analysis, Gaps & Phased Delivery Plan

| | |
|---|---|
| **Date** | 2026-09-11 (v1.0: 2026-09-10) |
| **Companion doc** | [01-requirements-spec.md](01-requirements-spec.md) (requirement IDs referenced below) |
| **Status** | Draft — sections 3A (lead-sheet decision), 4 (open questions) and 7 (stack) need client/team confirmation before Phase 1 starts |

---

## 1. Which source document to use

| | `COLLEGE SUGGESTER_requirement.docx` | `COLLEGE SUGGESTER.pdf` |
|---|---|---|
| Content | Identical (18 sections + lead strategy + tech structure) | Identical |
| Hindi text | Clean Unicode — copy/paste, search and translation work correctly | **Visually fine, but the text layer is corrupted** — copied Hindi comes out broken (e.g. "हर" → "हीर", "चाहिए" → "चाहिहीए", "करना" → "कोरना"). Machine translation / AI tools read it wrongly |
| Verdict | ✅ **Use as source of truth** | Use only for viewing/printing |

To make it easier to read, all Hindi has been translated and merged into **01-requirements-spec.md** (Appendix A has the line-by-line translation). The team should work from that file instead of either original.

---

## 2. UI mockup review (`proposedUIDesign.jpeg`)

### 2.1 What the mockup gets right
- The homepage follows the client's flow closely: header → hero → search → popular universities → percentage finder + courses → compare + journey → plans → trust/testimonials → final CTA → footer → mobile sticky bar.
- Clean, trustworthy visual language: blue primary (`#1a56db`-ish), green for WhatsApp/"free" actions, and orange/purple accents on the plan tiers. Converts well into a design-token system.
- Compliance box next to the plans ("No admission guarantee is provided", "'Without Donation' claims are only for institutions where legally applicable") matches PLAN-03 ✅.
- CTAs are everywhere without being aggressive, which fits the "no pressure" principle.

### 2.2 Gaps and issues found in the mockup

| # | Issue | Severity | Recommendation |
|---|---|---|---|
| G1 | **Hero form has no Name / Mobile fields** (only Course, Location, 12th %, Budget). The client needs 9 fields (HOME-04). As designed, the main form would **not capture a lead** | 🔴 High | **Two-step form:** Step 1 = the 4 fields in the mockup → "Find My Colleges". Step 2 (modal) = Name, Mobile, "WhatsApp same as mobile" ✓, Class/Qualification, Entrance Exam (optional), consent checkbox → shows matches and creates the lead. This keeps the hero clean while capturing all 9 fields. It's a standard low-friction pattern |
| G2 | **No FAQ section** on the homepage (required in flow, HOME-13) | 🟠 Med | Add an FAQ accordion between Testimonials and Final CTA (also gives FAQPage schema for SEO) |
| G3 | **Stats look invented / inconsistent:** hero says "1000+ Universities", "Our Impact" says "500+ Partner Universities"; "10,000+ Students Guided", "4.8/5" | 🔴 High (client explicitly forbids fake numbers — TRUST-04) | Make every stat an admin-editable setting with show/hide; **hide at launch until the client provides real figures**. "Universities listed" (a count from the DB) is safe; "partner universities" is a claim that needs proof |
| G4 | Testimonial "Rahul Sharma, B.Tech CSE, KIIT" is placeholder | 🟠 Med | Testimonials module in admin; section hidden until real, consented testimonials exist |
| G5 | Popular-university cards lack **Eligibility** and **"Apply / Get Admission Help"** (SRCH-03/04) | 🟡 Low | Fine for homepage cards; the **search-results card** must include both |
| G6 | "Key Comparison Factors" lists **Placement twice** | 🟡 Low | Replace one with "Courses" / "Admission" per CMP-02 |
| G7 | Footer: "© 2025"; no **Refund/Cancellation Policy** or **Disclaimer** link | 🟠 Med | Use the current year automatically; add Refund, Cancellation, Disclaimer pages (Razorpay KYC requires them) |
| G8 | **Desktop only** — no mobile design, although mobile-first is mandatory (GLB-07) | 🔴 High | Design mobile (360–414 px) versions of key screens first |
| G9 | **Only the homepage is designed** | 🔴 High | Screens still to design: search results, university detail, course listing/detail, compare result, plans/checkout (5 steps), thank-you, login/OTP, student dashboard, admin/counsellor panels, blog list/article, landing-page template |
| G10 | University logos (KIIT, Amity, SRM, VIT) | 🟡 Low | Common on aggregator sites, but confirm the client has no partner/trademark restrictions; logos uploaded via admin |
| G11 | "Complete Admission Support" doesn't say "Everything in Premium", unlike the other tiers | 🟡 Low | Ask the client whether it's a superset of Premium (the price suggests yes) |
| G12 | **No language switcher**; layouts sized for English only | 🟠 Med | Add 🌐 EN ▾ switcher to header + mobile menu; design every component to fit longer Hindi/Bengali/Odia text and taller line heights (spec §2.18) |

---

## 3. Gaps and ambiguities in the requirements themselves

| # | Gap | Why it matters | Proposed default |
|---|---|---|---|
| R1 | ~~Counsellor role not defined~~ | — | ✅ **Resolved 2026-09-11** — Partner model confirmed, see §3A and spec §2.17 |
| R2 | ~~Lead assignment rule~~ | — | ✅ **Resolved 2026-09-11** — Admin assigns manually (single/bulk). At payment confirmation (PAY-03): show the assigned partner if the lead already has one; otherwise "Your counsellor will be assigned shortly" + instant admin alert |
| R3 | **Where does university data come from?** Fees, eligibility/cut-offs, placements, rankings, dates, hostel, scholarships for hundreds of universities | **Biggest project risk.** Search, compare and the percentage finder are useless without accurate, structured data | Client provides/approves data; we build **bulk Excel/CSV import** + admin editing; client scope is **~100 colleges** initially (confirmed 2026-09-11) — launch with the best-filled ones and complete the rest in batches |
| R4 | **Percentage matching logic** ("Good Match / Moderate Match") not defined | Needs minimum-eligibility % per university-course (and budget) in the data | Match = student % vs. course min eligibility (+ buffer) and fee vs. budget; clearly labelled "indicative — talk to a counsellor" |
| R5 | **"Calls" KPI** in the admin dashboard | A website can only count *clicks* on the call button, not actual calls | Phase 1: count call-button clicks. Later: cloud-telephony virtual number (Exotel/MyOperator/Knowlarity) for real call logs |
| R6 | **WhatsApp**: click-to-chat link vs. automated messages | Automated messages (NOTIF-01) need the **WhatsApp Business Platform** (Meta Cloud API or a provider such as Interakt/AiSensy/Gupshup), approved message templates and per-message costs | Phase 1: `wa.me` click-to-chat + email alerts. Phase 2: API templates |
| R7 | ~~SMS/OTP needs TRAI DLT registration~~ | — | ✅ **Resolved 2026-09-16** — Phase 2 OTP is sent through **Firebase Phone Auth** (Google is the DLT-registered sender), so the client pays **no ₹5,900 registration**. Own DLT + MSG91 later, when volume or branding needs it (§7) |
| R8 | **Payment gateway KYC** | Razorpay activation needs business documents + live policy pages (Terms, Privacy, Refund, Contact) | Start KYC in Phase 0; policy pages ship in Phase 1 |
| R9 | **GST / invoicing** — mockup says "Prices are inclusive of applicable taxes" | Need GSTIN and invoice format if GST-registered | Confirm with client's CA; auto-generate PDF invoices |
| R10 | **Refund policy** — admin has "Refund Status" but no policy is defined | Legal + gateway requirement | Client to provide the refund terms per plan |
| R11 | **Minors' data (DPDP Act 2023)** — most Class 12 students are under 18 | Processing a child's data needs verifiable parental consent under DPDP | Consent checkbox + privacy notice on all forms; "I am a parent/guardian" option; legal review of wording |
| R12 | **Documents upload** (DASH) — which documents, size limits, who can view | Sensitive personal data (mark sheets, ID) | Private encrypted storage, signed URLs, visible only to the student + assigned counsellor + admin |
| R13 | **"My Applications"** — who updates status? | Tracking needs an owner | Counsellor updates per-application status (Shortlisted → Applied → Offer → Admitted) |
| R14 | **"Admission 2026" menu item** has no content spec | Needs a page definition | Hub page: admission calendar, entrance exam dates, open admissions list, CTA. Year configurable (2027 next) |
| R15 | ~~Language~~ | — | ✅ **Resolved 2026-09-11** — client requires **English (default), Hindi, Bengali, Odia**; multi-language built from Phase 1 (spec §2.18) |
| R16 | Two different lead forms (9-field hero form, 6-field inquiry form) | Must feed one lead model | Single `Lead` entity with optional fields + `form_type` + source page |
| R17 | Spam / fake leads | Paid ads attract bots, which wastes counsellor time | Invisible captcha (Cloudflare Turnstile), rate limiting, Indian mobile-number format validation. **No OTP on lead forms** — OTP is used only at student sign-up (client decision 2026-09-11) |

---

## 3A. Partner (counsellor) model — client clarification 2026-09-11

Counsellors are called **Partners** on every screen they see (client decision: it gives them a sense of ownership). Students see the same person as **"Your Mentor"** after login; public CTAs keep "Talk to Counsellor". Code and database use `partner` as the single term.

### Confirmed flow
```
Visitor clicks "Join as Partner" (homepage)
        ↓
Application form ──► saved as "Pending" — visible to Admin only (NO account created)
        ↓
Client collects PAN, ID proof & signed agreement OFFLINE (WhatsApp / email)
        ↓
Admin reviews → Approve / Reject (reason) / On hold      ← ONE approval only
        ↓ approve (admin ticks "Documents verified")
Admin creates login credentials → shares them with the counsellor (email / WhatsApp)
        ↓
Counsellor: Login → "Partner" → sets own password on first login
        ↓
Admin assigns leads (single / bulk) → they appear in the counsellor's Lead Sheet
        ↓
Counsellor calls / WhatsApps students directly, updates status · remarks · follow-up date
        ↓
Admin sees every update live (dashboard KPIs + change history)
```
Header **Login** → **Student** (mobile OTP) or **Partner** (ID + password). Admin logs in on a separate, unlisted URL.

### ✅ Decided 2026-09-11: built-in Lead Sheet — one simple list per partner

**How the client "shares a sheet" with a partner:** every lead — from website forms **or from outside sources** (Instagram / Facebook ads, third-party ad vendors, other sheets) — is brought into the platform first, then assigned to a partner. The partner sees it in their Lead Sheet.

```
Outside leads (Excel / CSV / Google Sheet link)        Website form leads
        ↓                                                    ↓
Admin → Leads → "Import sheet"                        saved automatically
   1. Fill the standard Lead Import Template (or own sheet) → upload file or paste Google Sheet link
   2. Pick source + campaign (e.g. Instagram, "KIIT campaign") — ADMIN-ONLY info
   3. Template columns match automatically; own sheets: common headers auto-detected,
      admin matches only unknown columns (remembered for next time)
   4. Pick partner: all to one partner, or split evenly between several
   5. Import → duplicate mobile numbers never added twice; students already with a
      partner stay with that partner (shown in the import summary)
        ↓                                                    ↓
        └──────────────► Admin assigns (single / bulk) ◄─────┘
                                   ↓
              Partner Lead Sheet — ONE list, no tabs
```

**Partner Lead Sheet rules (client feedback: tabs would confuse partners):**
- A single list of all leads assigned to that partner — **no tabs, no categories, no source/campaign column**
- Newest assigned leads on top, with a **NEW** badge until the partner first updates the lead
- Columns: Name · Mobile · Course · % · City · Budget · Status ▾ · Follow-up date · Remarks · 📞 Call · 💬 WhatsApp
- Partners edit only Status, Follow-up date and Remarks; everything else is read-only; no export

**Admin keeps the categorisation** (source, campaign, import batch) for channel reports, partner performance report and duplicate checks.

**Phase 2 — automatic import (free):** Meta Lead Ads connection pushes Facebook/Instagram form leads straight into the platform within seconds; optional rules such as "KIIT campaign → Partner X". Vendors sending Excel files keep using Import.

<details><summary>Why not a real Google Sheet per partner (option A) — original comparison</summary>

| | **A. Real Google Sheet** per counsellor | **B. Built-in Lead Sheet** (spreadsheet-style grid inside the Partner panel) |
|---|---|---|
| Familiar to counsellors | ✅ | ✅ same rows/columns, inline editing, filters |
| Student data safety (mostly minors) | ❌ partner can download/copy every number, re-share the sheet; access controlled by Google, not our login | ✅ no download for partners; access tied to our login; every view/edit logged |
| Blocking a bad counsellor | Admin must also remove Google sharing manually | ✅ instant lock-out, leads reassigned |
| Updates reach admin dashboard / KPIs | ❌ needs a fragile two-way sync (renamed columns, deleted rows break it) | ✅ real time |
| Automatic updates (student pays → "Subscription Purchased") | ❌ hard | ✅ built in |
| DPDP compliance | Weak | Strong |
| Build effort | Low at start, sync pain later | Medium (one screen) |

Outcome: **B**, plus admin-only **Import from Excel / Google Sheet** and **Export**, so the admin can keep using Google Sheets for their own work.

</details>

### Recommendations
1. ✅ **Documents offline, single approval — decided 2026-09-11 (option C).** The public form collects no sensitive documents. The client collects PAN, ID proof and the signed partner agreement offline (WhatsApp / email). On the website, the admin only ticks **"Documents verified"** (saved with date + admin name) while approving. No document upload screen and no second check. No bank details — partners are paid manually by the client.
2. **Credentials** — "Approve & create account" generates a username + temporary password (shown once with a copy button, also sent by email/WhatsApp); forced password change on first login; suspend/reactivate at any time.
3. **Least access** — partners see only their assigned leads and the students they added themselves, no export; Call and WhatsApp buttons on every row; every status change timestamped.
4. **Off-platform risk** — partners contact students directly, so some could take students away and collect fees privately. Mitigations: plan payments only through the website (per-lead "Send payment link" that credits the partner), a non-solicitation clause in the partner agreement, masked calling via cloud telephony later (Phase 4).
5. **Placement** — students are the primary audience, so keep "Join as Partner" secondary: header text link (desktop), inside the hamburger menu (mobile), a small "Are you a counsellor? Join as Partner" band near the footer, and a footer link. The mobile sticky bar stays student-only.
6. ✅ **One name everywhere — decided: "Partner"** → "Join as Partner" / "Partner Login" / "Partner Panel".
7. **Student login timing** — student sign-up/login uses **SMS OTP**, which verifies the student's real mobile number so partners can reliably contact them. The OTP is sent through Firebase Phone Auth, so no DLT registration is needed (§7), and the student dashboard is Phase 2. Phase 1 launches the Login chooser with **Partner** live; **Student** is enabled in Phase 2.

---

## 4. Open questions for the client (need answers before / during Phase 1)

1. **Tech stack**: OK with the lean stack in §7 (one Next.js app + PostgreSQL on an India VPS, free tiers for everything else)? *(Hosting ✅ **answered 2026-09-16**: the client has **no usable server** — the FastComet option fell through — so they are purchasing **Hostinger VPS KVM 1, India** (1 vCPU · 4 GB RAM · 50 GB NVMe · 4 TB bandwidth) at ₹599/month on the 2-year term (renews ₹999/month; add 18% GST). Either way images and uploads are stored on the server, no AWS/Cloudinary; Cloudflare R2 free tier for off-site backups only. **Domain already purchased by the client** — need the domain name, registrar and account access to connect it to Cloudflare.)*
2. **University data**: who supplies it and in what format? *(Scope answered 2026-09-11: ~100 colleges initially.)*
3. **Real numbers**: which stats (students guided, rating, universities) are real and provable today?
4. **Counsellors / Partners** (§3A):
   - a. ✅ *Answered 2026-09-11:* built-in Lead Sheet, **one simple list per partner (no tabs)**; outside ad/vendor leads imported by admin and assigned
   - a2. ✅ *Answered 2026-09-11:* a student already assigned to Partner A **stays with Partner A** — imports and new forms never reassign them; Partner A sees "Enquired again"; admin sees the count in the import summary (LEAD-05)
   - a3. ✅ *Answered 2026-09-11:* the client builds their own sheet from whatever they collect (ads or manual) and assigns it to a partner → we provide a standard **Lead Import Template** + auto-detection of common column names (LEAD-08a) and an "Add single lead" form (LEAD-08b)
   - b. ✅ *Answered 2026-09-11:* counsellors are Partners (not directly staff) and are **paid manually by the client, outside the website** → no earnings / commission / payout features; a partner performance report is enough
   - c. ✅ *Answered 2026-09-11:* **partners can add their own students** (PRT-15). Rules confirmed: existing numbers are blocked with a neutral message + admin alert; partner-added students belong to College Suggester (partner keeps the credit; admin can reassign if the partner leaves)
   - d. ✅ *Answered 2026-09-11 — option B:* client-given leads show a **masked number + one-tap Call / WhatsApp, every tap logged** (₹0 running cost; gives the client a partner-effort tracking system). Partner's own students show the full number (PRT-16)
   - e. ✅ *Answered 2026-09-11:* **"Partner"** for the counsellors themselves ("Join as Partner"); students see them as **"Your Mentor"** after login; public CTAs keep "Talk to Counsellor" (naming table in spec §2.17)
   - e2. ✅ *Answered 2026-09-11:* Premium / Complete plan students see **"Your Dedicated Mentor"**; Basic / Standard see "Your Mentor"
   - f. How many partners expected at launch?
5. **Business contacts**: official call number, WhatsApp number for students to chat with, a **separate number for the WhatsApp Cloud API** (automated messages/OTP) if needed, email, office address.
6. **Registrations**: status of company/GST, Razorpay account, Meta (WhatsApp) business verification? *(TRAI DLT is no longer needed at launch — Firebase sends the OTP; see R7 and §7)*
7. **Refund & cancellation terms** per plan; is Complete Admission Support a superset of Premium?
8. ✅ *Answered 2026-09-11:* **English (default), Hindi, Bengali, Odia at launch**, with architecture that lets any other Indian language be added later by configuration (I18N-12); other visitors use English or the browser's built-in translate (I18N-13). Still to confirm:
   - a. Coverage — public site + student dashboard in all 4; Partner Panel English + Hindi; Admin English only? *(suggested)*
   - b. OTP SMS in English only; WhatsApp/email in the student's language? *(suggested — Firebase sends its own English OTP message, and non-English SMS costs more later)*
   - c. Who reviews translations — client's own team / partners who speak each language? (machine translation + native review)
   - d. At launch: all fixed UI text in 4 languages; university/course content translated progressively with English fallback — OK?
9. **Brand assets**: logo files (SVG), photography rights for the hero image, university logos/images source.
10. **Admin-added claims**: which institutions legitimately qualify for "without donation / direct admission" messaging (needed for `/direct-admission`)?
11. **Timeline** and go-live target (admission season timing matters — see §8). *(Budget answered 2026-09-11: low budget, small startup → lean stack in §7.)*

---

## 5. Risks & external dependencies (start these in Phase 0 — they have long lead times)

| Dependency | Lead time | Blocks |
|---|---|---|
| ~~TRAI DLT registration~~ — **deferred** (Firebase sends the OTP until volume grows) | — | Only needed later, for SMS in the client's own sender name or high volume |
| WhatsApp Cloud API + Meta business verification + template approval | 1–3 weeks | Automated WhatsApp messages (Phase 2) |
| Razorpay KYC activation | 3–10 days after policy pages are live | Payments (Phase 2) |
| University data collection & verification | Ongoing — **critical path** | Search, detail, compare, % finder (Phase 1) |
| Domain, business email, Google/Meta ad accounts, GTM, GA4, Search Console | 1–2 days | Tracking (Phase 1) |
| Legal review: Privacy, Terms, Refund, Disclaimer | 1–2 weeks | Launch + payments |

---

## 6. Compliance checklist

- [ ] DPDP Act 2023: consent notice on every form, purpose limitation, parental consent for minors, data-deletion request path, grievance contact
- [ ] Explicit opt-in for WhatsApp/SMS marketing messages
- [ ] SMS sent only through a TRAI/DLT-registered sender — Firebase (Google's registration) at launch; the client's own DLT templates if they move to their own sender
- [ ] Policy pages: Privacy, Terms, Refund/Cancellation, Disclaimer, Contact (gateway requirement)
- [ ] No fake reviews/stats (client rule + consumer-protection law)
- [ ] "Without Donation"/guarantee claims only where true; T&C visible on plans and checkout
- [ ] GST invoices (if registered)
- [ ] Cookie/tracking notice for GA4/Meta Pixel

---

## 7. Recommended tech stack & architecture — lean-budget edition (updated 2026-09-11)

**Client constraints (2026-09-11):** small startup, low budget, initial scope **~100 colleges**. Pay only for services that are unavoidable and have no usable free tier. The product must still be industry standard and premium.

**Rule: every client-required feature is delivered.** Savings come only from choosing cost-efficient providers, free tiers and a simpler deployment. Features are never dropped to save money. Unavoidable paid services (domain, server, SMS OTP, payment gateway, WhatsApp messages) are kept.

**How we get both:** spend on quality where users notice it (design, speed, SEO, security, code quality) and keep infrastructure lean where they don't (one server, one app, free tiers for everything else). Everything is built on open standards (PostgreSQL, S3-compatible storage, Docker), so the client can move to bigger hosting later **without rewriting anything**.

*Changed from v1.0:* the three-app monorepo (web + admin + NestJS API) plus Redis became **one Next.js app** on one server. That's one codebase and one deployment instead of three, which means lower hosting cost and less build time, with the same quality at this scale.

### 7.1 Stack

| Layer | Choice | Cost | Why |
|---|---|---|---|
| Application | **One Next.js (App Router) full-stack app, TypeScript** — public site, `/student`, `/partner`, `/admin` as protected sections; backend in server actions / route handlers over a clean service layer | Free (open source) | SSR/ISR for SEO pages; one deploy. The service layer can be exposed as an API later if a mobile app is ever needed |
| UI | Tailwind CSS + shadcn/ui, design tokens from the mockup | Free | Premium, consistent, accessible components |
| Multi-language | **next-intl** (EN default, HI, BN, OR); `/hi` `/bn` `/or` URL prefixes, hreflang, per-language sitemaps; Google Noto fonts per script; per-language content fields in PostgreSQL | Free | Industry-standard i18n for Next.js App Router |
| Auto-translate (admin) | Google Cloud Translation API — machine draft, then human review | Free tier (~500k characters/month — verify current limits) | Supports Hindi, Bengali and Odia; enough for 100 colleges |
| Database | **PostgreSQL** (Docker, on the same server) + Prisma ORM | Free | 100 colleges — or 10,000 — is small for Postgres; built-in full-text + trigram search means **no separate search service** |
| Auth | ✅ **Built in-house (decided 2026-09-17)**: argon2id passwords, sessions as database rows, roles and capabilities in one table (`src/lib/auth/`). Students' SMS OTP sign-in arrives in Phase 2 through Firebase | Free | No paid auth service, and no auth library either: suspending an account has to end that person's session on their **next request** (PRT-10), which our own session rows give us plainly. Roughly 300 lines, all tested |
| File storage | **On the VPS disk** (decided 2026-09-11): college images/logos (public, cached by Cloudflare CDN), Excel/CSV import files (kept 90 days for audit; rows go into PostgreSQL), student documents (private folder, served only through logged-in, permission-checked routes). Code uses a storage adapter, so moving to object storage later is a config change | ₹0 (included in VPS — 50 GB disk on KVM 1) | 100 colleges × ~10 WebP images ≈ 300 MB; no AWS needed |
| Off-site backups | **Cloudflare R2** — used **only** for backups (not AWS) | Free up to 10 GB | Backups must never live only on the server they protect |
| Image optimisation | Resize + convert to WebP on upload (`sharp`) | Free | Fast mobile pages without paying for Cloudinary/imgix |
| Background jobs | Job table in PostgreSQL + cron on the server (retries for WhatsApp/SMS/email, reminders, backups) | Free | Redis not needed at this scale |
| Email | Resend | Free up to 3,000 emails/month | Lead alerts, receipts, partner credentials |
| SMS OTP (Phase 2) | **Firebase Phone Auth** — Google sends the SMS under its own TRAI/DLT registration (decided 2026-09-16) | No registration fee; pay-as-you-go (Blaze) plan. Google's rate table lists India at ≈$0.07 (≈₹6) per SMS, with the first 10 SMS a day not billed (checked 2026-11-30; verify on the live page) → **≈₹0** at 10–20 students a month | Same verified-mobile login, without the client's ₹5,900 DLT registration. Guardrails: allow **+91 numbers only** (stops SMS-pumping fraud), invisible bot check, own rate limits, Google Cloud budget alert |
| SMS OTP + branded SMS (later) | Client's **own TRAI DLT** registration + **MSG91** | ₹5,000 + GST one-time (all operator portals charge the same; GST reclaimable if registered) + ₹0.15–0.25 per SMS | Switch at ~400+ codes a month (past Firebase's free 10 a day, its ≈₹6 per SMS overtakes the one-time fee within a year) or when the client wants their own sender name and other SMS. Sending code is swappable |
| WhatsApp automation | **Meta WhatsApp Cloud API directly** (no provider in between) | No monthly fee; pay per business-initiated message (roughly ₹0.1–0.2 for utility messages in India — verify on Meta's current rate card); replies within 24 h of a student's message are free | Avoids ₹1,000–3,000/month provider subscriptions |
| Payments | Razorpay | No setup/monthly fee; ~2% per successful payment + GST on the fee | Unavoidable, pay-per-use only |
| DNS, CDN, SSL, firewall, bot protection | Cloudflare free plan + Turnstile | Free | Enterprise-grade speed and security at ₹0 |
| Business email inbox | Cloudflare Email Routing → forwards `info@` / `support@` to an existing Gmail | Free | No Google Workspace bill at start |
| Hosting | ✅ **Decided 2026-09-16: Hostinger VPS KVM 1 — India data centre** (1 vCPU · 4 GB RAM · 50 GB NVMe · 4 TB bandwidth), Ubuntu 24.04 LTS, bought in the client's name. **No Docker/Coolify** — they need more RAM than this plan should spend on tooling; instead the app is built in GitHub Actions and deployed over SSH as a systemd service behind Nginx | **₹599/month** on the 2-year term (renews ₹999/month; + 18% GST) | Unavoidable, and the cheapest licence-clean option. One box runs the app, PostgreSQL, all uploads and cron — **no Vercel, no Supabase, no AWS/Cloudinary**. Vercel's free plan forbids commercial use and its paid plan is ~3× the cost; Supabase's free database pauses after 7 days of inactivity. India location for speed and DPDP. Upgrade in place to KVM 2 when traffic justifies it |
| Backups | Nightly encrypted database dump **+ uploads folder** → Cloudflare R2, 30-day retention; periodic restore test | Free | If the server fails or is hacked, everything can be restored onto a new VPS |
| Tracking | Google Tag Manager → GA4, Meta Pixel, Google Ads; Search Console | Free | As required by the client |
| Monitoring | Sentry (free plan) + free-tier uptime monitor | Free | Alerts before customers notice |
| Code & CI | GitHub private repo + GitHub Actions | Free tier | Automated checks and deploys |
| Quality gates | ESLint, Prettier, Vitest, Playwright E2E, Lighthouse CI | Free | Industry-standard quality |
| Environments | local → staging (same VPS, separate container + DB) → production | ₹0 extra | UAT on staging before every release |

If your team prefers PHP, Laravel runs on the same server at the same cost. Decide before Phase 1, and don't mix the two.

### 7.2 Estimated running cost

| Item | Type | Approx. cost |
|---|---|---|
| Domain | Unavoidable · yearly | ✅ **Already purchased by the client** (2026-09-11) — only the yearly renewal from now on |
| Server — hosts website, database **and all uploads** | Unavoidable · monthly | ✅ **Hostinger KVM 1 (India) — ₹599 / month** on the 2-year term (≈₹14,376 upfront + 18% GST); renews ₹999 / month |
| TRAI DLT registration | **Deferred** (not needed with Firebase) | ₹0 now; ₹5,000 + GST later if the client wants their own sender name |
| SMS OTP (Firebase, Phase 2) | Per SMS | First 10 a day free, then ≈₹6 per SMS → **≈₹0/month** at 10–20 students |
| Razorpay | Per payment | ~2% of each payment — only when the client earns |
| WhatsApp Cloud API | Per message | ~₹100–200 per 1,000 automated messages |
| Cloudflare, R2, Resend, GA4, GTM, Search Console, Sentry, GitHub, PostgreSQL, backups | Free tiers / open source | ₹0 |
| **Fixed total** | | **≈ ₹700 / month** (server + GST) + usage-based fees (SMS, WhatsApp, Razorpay) — no one-time DLT fee |

*Prices are approximate as of September 2026 — verify at purchase time.*

**Upgrade only when revenue justifies it:**
- Server CPU/RAM regularly > 70% (≈ 50k+ visits/month) → bigger VPS (~₹1,500–2,500/month)
- More than 3,000 emails/month → Resend paid plan or Amazon SES (cents per 1,000)
- Catalogue grows to 1,000+ colleges → self-hosted Meilisearch (free, same server)
- Want zero server maintenance → move to managed PostgreSQL / managed hosting

### 7.3 High-level architecture

```
     Students / Parents (mobile)                Partners · Admin
                 │                                     │
                 └──────────────────┬──────────────────┘
                                    ▼
          Cloudflare (free): DNS · CDN · SSL · firewall · Turnstile
                                    ▼
   ┌──── App server — Hostinger KVM 1, India (4 GB RAM · 50 GB NVMe) ────┐
   │  Next.js app                                                         │
   │   ├─ Public site  — SSR/ISR SEO pages, forms, compare, % finder      │
   │   ├─ /student     — dashboard                                        │
   │   ├─ /partner     — Lead Sheet                                       │
   │   ├─ /admin       — CRM, catalogue, plans, content (noindex)         │
   │   └─ server actions / API routes → service layer                     │
   │  PostgreSQL  ·  uploads on disk (images, Excel imports, documents)   │
   │  cron jobs (notifications, reminders, nightly backups)               │
   └───────┬─────────────────┬──────────────────┬─────────────────┬───────┘
           ▼                 ▼                  ▼                 ▼
     Cloudflare R2        Razorpay       Firebase Auth      WhatsApp Cloud API · Resend
   off-site nightly     UPI · cards ·     SMS OTP            lead/purchase messages ·
   backups only         net banking       (own DLT later)    email alerts · receipts

   Browser: GTM → GA4 · Meta Pixel · Google Ads   |   UTM / source saved on every lead
```

### 7.4 Core data model (first cut)

> **Superseded by [04-database-design.md](04-database-design.md)** — the full table-by-table design. The outline below is kept for history.

- **Catalogue:** `states`, `cities`, `course_categories`, `courses` (B.Tech CSE…), `universities` (type, ranking, hostel, admission_status, slug, SEO fields), `university_courses` (fee range, duration, eligibility text, **min_percentage**, entrance exams, seats), `placements`, `important_dates`, `scholarships`, `faqs` (attached to university/course/page), `media`
- **CRM:** `leads` (all form fields, form_type, source_page, utm_*, channel, gclid/fbclid, status, assigned_counsellor_id, next_follow_up_at), `lead_activities` (notes, calls, status changes, who/when), `lead_assignments` (assignment history), `lead_import_batches` (admin-only: name, source, campaign, file, imported_by, counts of added/duplicate/invalid rows), `import_column_mappings` (saved per source), `click_events` (website call/WhatsApp clicks for KPIs), `lead_contact_events` (partner taps on Call / WhatsApp per lead — partner effort tracking)
- **Partners:** `counsellor_applications` (public form data, review status, reviewer, reason), `counsellor_profiles` (linked to `users` after approval; `documents_verified`, verified_by, verified_at, admin notes; active/suspended). No document files stored — collected offline. No commission/payout tables — partners are paid manually outside the platform
- **Commerce:** `plans`, `plan_features`, `orders`, `payments`, `refunds`, `subscriptions`, `invoices`
- **Student:** `users` (role), `student_profiles`, `shortlists` (My Colleges), `applications`, `documents`, `support_tickets`/`messages`
- **Content:** `blog_posts`, `blog_categories`, `landing_pages`, `testimonials`, `site_settings` (phones, WhatsApp, stats with show/hide)
- **Languages:** per-language translation tables for all admin-managed text (e.g. `university_translations`, `course_translations`, `faq_translations`, `blog_post_translations`, `plan_translations` — keyed by `locale` = en / hi / bn / or, with translation status: machine / reviewed); `users.preferred_locale`; fixed UI text in translation files in the codebase
- **System:** `notification_logs`, `audit_logs`

---

## 8. Phased delivery plan

**Why this order:** lead generation earns money from day one (free counselling → counsellor sells plans over the phone), and SEO pages need months to rank, so the public site + CRM ships first. Payments and WhatsApp automation depend on external approvals (Razorpay KYC, Meta business verification), which get processed in parallel during Phase 1.

Durations are **indicative** for a team of ~2 full-stack developers + part-time designer + part-time QA. They'll be firmed up after the open questions are answered.

### Phase 0 — Discovery & Foundation (≈1 week)
- Client sign-off on the requirement spec, open questions (§4), and stack (§7)
- ✅ Sitemap, page list & user flows — [03-sitemap-and-pages.md](03-sitemap-and-pages.md) (step 1)
- ✅ Database design — [04-database-design.md](04-database-design.md) (step 2)
- ✅ Lead Import Template — `docs/templates/College_Suggester_Lead_Import_Template.xlsx` (step 3; generated by `tools/build_lead_import_template.py`, shares master lists with the University template via `tools/catalogue.py`)
- ✅ Design system from the mockup (colours, type for 4 scripts, spacing, components, accessibility) — [05-design-system.md](05-design-system.md) + visual preview `docs/design/style-guide.html` (step 4a)
- ✅ **Mobile designs** — 15 key Phase 1 screens (students + partners) as clickable 360 px mockups: `docs/design/mockups/index.html` (step 4b). Remaining screens (course pages, Admission 2026, landing template, desktop layouts, admin) are designed just before each is built
- ✅ Local git repository with branch strategy and Conventional Commits — see README (since 2026-09-29: one `main` branch, deploy after CI passes)
- Kick off Meta (WhatsApp) business verification, Razorpay KYC, domain, Cloudflare, GTM/GA4/GSC accounts (TRAI DLT no longer needed — see R7)
- ✅ Repo, Next.js app scaffold, CI/CD, DB schema v1, coding standards. **VPS + staging move into Phase 1** (see below) — the KVM 1 is bought once there is something to stage
- ✅ University data template (Excel) ready — `docs/templates/College_Suggester_University_Data_Template.xlsx` (generated by `tools/build_university_template.py`); hand to the client

**Exit:** signed spec, approved designs for Phase 1 screens, staging URL live, data template with client.

### Phase 1 — Lead-Generation MVP + Partner module (≈6–7 weeks, incl. multi-language) → **Go-live #1**
*Multi-language foundation (spec §2.18)*
- next-intl setup, EN default + `/hi` `/bn` `/or`, language switcher, hreflang + per-language sitemaps, script fonts (I18N-01…03, 07)
- **Languages driven by configuration** — adding any other Indian language later = enable in settings + translation file + font, no code change (I18N-12)
- All fixed UI text + forms + legal/consent pages in 4 languages; English fallback for untranslated content (I18N-04, 06, 09)
- ~~Admin language tabs + "Auto-translate from English" for university / course / FAQ / plan content (I18N-05)~~ — **deferred (decided 2026-09-19):** the client keeps university, course, FAQ and plan content in English for now, with no paid translation service. The site's own words (menus, buttons, forms) stay in all four languages, and content falls back to English (I18N-06). The database already stores content per language, so language tabs — and optionally Azure Translator's free F0 tier for auto-translate — can be added later without rework
- Works correctly with the browser's built-in "Translate this page" for unsupported languages (I18N-13)

*Public site*
- Homepage in full client flow, including the FAQ section and two-step hero form (HOME-01…15, G1, G2)
- University search with filters + SEO listing URLs (SRCH-01…06)
- University detail pages with repeated soft CTAs (UNI-01…04)
- Course categories + course detail pages (CRS-01…03)
- Compare 2 colleges (CMP-01…03); Percentage finder (R4)
- Plans page (display only; "Get Started" creates a *plan-interest lead* until payments go live)
- Reusable inquiry form, thank-you state, header/footer, **mobile sticky bar**, click-to-call and `wa.me` WhatsApp (GLB-01…08)
- About, Contact, Privacy, Terms, Refund, Disclaimer pages
- *(Approved 2026-09-11, sitemap §9)* basic **Admission 2026** page built from university data · one simple **campaign landing-page template** (admin-edited) for day-one ads · "Blogs" menu item hidden until Phase 3 · university page as one page with section tabs

*Backend & admin*
- Lead API with validation, dedupe by mobile, bot protection, UTM/channel capture (LEAD-01…05, TRK-03)
- Admin panel v1: login, RBAC, leads list/filter/detail, status pipeline, **manual single/bulk assignment to partners**, notes, follow-up date, import/export (admin only) (ADM-04, LEAD-06)

*Partner (counsellor) module — §3A*
- "Join as Partner" page + application form, stored as Pending, admin-only visibility (PRT-01…03)
- Admin: applications review (approve / reject / hold) with **"Documents verified" tick** (documents collected offline — single approval), create & share credentials, suspend / reactivate, reassign leads (PRT-04, 05, 10, 13; ADM-06)
- Header **Login** chooser — Partner live; Student option enabled in Phase 2 (PRT-06)
- Partner "Forgot password" by email reset link; admin **Content Editor** role (content only — no leads, partners, payments)
- Partner panel v1: forced password change, **Lead Sheet — one simple list** of assigned leads only (no tabs), NEW badge, inline status / remarks / follow-up date, Call & WhatsApp buttons, change history visible to admin; **"+ Add Student"** for partner's own students with consent tick and duplicate block; **masked numbers + tap logging** on client-given leads (PRT-07…12, 14, 15, 16)
- Admin **"Import sheet"** for outside leads (Instagram / Facebook / vendors): Excel / CSV upload or Google Sheet link, source + campaign tagging, **downloadable Lead Import Template**, column auto-detection, row validation with error list, duplicate check, assign to one partner or split between several; **"Add single lead"** form (LEAD-08, 08a, 08b)
- University/course/FAQ/image management + **bulk Excel import** from the University Data Template (ADM-02)
- **Everything dynamic** — homepage sections, stats, plans, contact numbers, footer managed from admin; **"Show on website?" Live / Hidden** workflow; **Delete = Archive** with 301 redirects; 10 starter universities imported as Hidden (ADM-07…10)
- Site settings (contact numbers, stats with show/hide), testimonials module
- New-lead **email** alert to admin/counsellor (interim NOTIF-02)

*Deployment & operations (needs the KVM 1)*
- Ubuntu 24.04 LTS hardening: non-root deploy user, SSH keys only, UFW firewall, fail2ban, unattended security upgrades
- Nginx reverse proxy + TLS (Cloudflare in front: DNS, CDN, WAF, Turnstile), Next.js standalone build running as a **systemd** service
- PostgreSQL 18 on the same box, tuned for 4 GB RAM; app connects over localhost
- **Deploy pipeline:** GitHub Actions builds (so the 1 vCPU box never runs a build), ships the artifact over SSH, runs `prisma migrate deploy`, restarts the service
- Uploads on disk with the storage adapter (images, Excel imports, private student/partner documents)
- **Backups:** nightly `pg_dump` + uploads to Cloudflare R2 free tier, Hostinger's weekly snapshots kept on, and a **written restore runbook that we test once before launch**
- Staging on a subdomain (noindex + basic auth) for client UAT; swap file and basic uptime/disk monitoring

*Marketing & SEO*
- GTM + GA4 + Meta Pixel + Google Ads conversion; events: `lead_submit`, `call_click`, `whatsapp_click` (TRK-01…02)
- Sitemap, robots, canonical, schema.org, Open Graph, Search Console verification (NFR-02)

**Exit:** UAT passed on staging, Lighthouse mobile ≥ 90 on key pages, tracking verified in GA4 DebugView, production launch.

### Phase 2 — Monetisation & Automation (≈3–4 weeks) → **Go-live #2**
- Mobile **SMS OTP** sign-up/login via **Firebase Phone Auth** (client's own Google project; +91 only, bot check, rate limits, budget alert) — verified student numbers; enables the **Student** option in the Login chooser (DASH-01, PRT-06). Sending is isolated behind one module so switching to own DLT + MSG91 later is a settings change
- Checkout: Select Plan → Details → OTP → Razorpay → webhook-verified confirmation with Order ID, plan, auto-assigned counsellor, next step (PAY-01…05)
- Orders, payments, refunds, GST invoice PDF; admin subscription management (ADM-03)
- Student dashboard v1: Dashboard, My Profile, My Subscription, Payment History, Counsellor card (Call/WhatsApp/Message), Support (DASH-02/03)
- Automated WhatsApp / SMS + email to student on lead + purchase; instant alerts to admin on new leads and to partners when leads are assigned to them (NOTIF-01…03)
- Partner: per-lead **"Send payment link"** (sale credited to the partner)
- **Meta Lead Ads auto-import** — Facebook/Instagram form leads arrive automatically; optional campaign → partner rules (LEAD-09)
- *(Optional)* auto-assignment rules — admin can always assign manually
- Admin KPI dashboard: total/today leads, call & WhatsApp clicks, paid subscriptions, revenue, pending follow-ups (ADM-01)

**Exit:** end-to-end test payments in Razorpay test mode → live mode enabled; notification delivery verified.

### Phase 3 — Engagement, Content & Campaigns (≈3–4 weeks)
- Student dashboard v2: My Colleges (shortlist), My Applications (status tracked by counsellor), Documents upload (private storage), messages/support tickets (R12, R13)
- Blog CMS: categories, rich editor, SEO fields, auto end-of-article CTA, related universities (BLOG-01…04)
- **Landing-page builder** in admin: slug, headline, hero, form config, linked course/university, minimal-nav template (LP-01…03) — `/btech-admission-2026`, `/kiit-admission`, etc.
- Admission 2026 hub — richer editorial content on top of the Phase 1 basic page (R14)
- Follow-up reminders (daily digest to counsellors), lead activity timeline, "Admissions" KPI
- Channel-wise reports (leads & revenue by Google / Instagram / Facebook / YouTube / Organic / Referral)
- Partner performance report for admin — leads assigned, contacted / not contacted (from tap logs), average time to first contact, overdue follow-ups, interested, subscriptions & admissions per partner — helps the client track partner effort and calculate the manual partner payments

### Phase 4 — Scale & Optimise (ongoing)
- Scale-up only when revenue justifies it (§7.2): bigger server, self-hosted Meilisearch if the catalogue passes ~1,000 colleges
- 3-way compare
- Cloud-telephony call tracking (R5); Meta Conversions API / server-side tagging
- A/B tests on CTAs and forms; conversion-rate optimisation from GA4 data
- Google Reviews widget, success stories (real data only)
- Add more Indian languages based on analytics demand (e.g. Telugu, Tamil, Marathi, Kannada, Assamese) — configuration + translation only (I18N-12)
- Security audit / penetration test, load test before peak admission season, backup-restore drill

### Definition of Done (every phase)
Code reviewed · unit + E2E tests green · works at 360 px mobile width and desktop **in all 4 languages** · accessibility and Lighthouse checks · tracking events verified · deployed to staging → client UAT sign-off → production · docs updated.

---

## 9. Immediate next steps

1. Share **01-requirements-spec.md** + section 4 of this doc with the client and get answers.
2. Confirm the lean tech stack and running-cost estimate (§7).
3. Client purchases the **Hostinger KVM 1 (India)** — needed part-way through Phase 1, for staging (domain already purchased) — and starts Meta (WhatsApp) business verification and Razorpay KYC in parallel. Before Phase 2, create the Firebase project for SMS OTP (no DLT registration).
4. Start Phase 0: design system + mobile designs + Next.js app scaffold + DB schema v1.
