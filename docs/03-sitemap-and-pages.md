# College Suggester — Sitemap, Page List & User Flows

| | |
|---|---|
| **Version** | 1.0 (Draft — for review) |
| **Date** | 2026-09-11 |
| **Built from** | [01-requirements-spec.md](01-requirements-spec.md) (requirement IDs), [02-analysis-and-phase-plan.md](02-analysis-and-phase-plan.md) (phases), University Data Template |
| **Used by** | Designer (screens), developers (routes), database design (step 2), QA (test cases) |

Legend — **Phase**: P1 = Lead-generation MVP · P2 = Payments & automation · P3 = Engagement & content · **Index**: ✅ Google may index · 🚫 `noindex` (private, personal or duplicate pages)

---

## 1. URL rules

| Rule | Decision |
|---|---|
| Languages | English has **no prefix** (`/universities`); Hindi `/hi/…`, Bengali `/bn/…`, Odia `/or/…` — for **public pages** only (I18N-02) |
| Slugs | Lowercase, hyphenated, **English slugs in every language** (`/hi/universities/kiit-bhubaneswar`) — one slug per item keeps hreflang, sharing and redirects simple |
| Slug creation | Auto-generated from name + city (e.g. `kiit-bhubaneswar`), editable by admin; **changing a slug auto-creates a 301 redirect** from the old URL |
| Logged-in areas | `/student`, `/partner`, `/admin` — **no language prefix**; language comes from the user's saved preference; always 🚫 noindex |
| Filters | Query parameters (`/universities?state=odisha&hostel=yes`) → canonical to the clean listing page, 🚫 for multi-filter combinations (avoids thousands of duplicate pages) |
| Archived items | Old URL 301-redirects to the closest related page (ADM-09) |
| Reserved words | Campaign landing pages live at the root (`/btech-admission-2026`), so these can never be used as landing slugs: `universities, courses, compare, college-finder, plans, admission-*, blog, about, contact, join-as-partner, login, student, partner, admin, search, thank-you, checkout, api, hi, bn, or` + legal page slugs |
| Hidden items | A university/course with "Show on website?" = No returns 404 to visitors (admins see a preview) |

---

## 2. Who can see what

| Area | Visitor | Student (OTP) | Partner | Admin / Super Admin | Content Editor* |
|---|---|---|---|---|---|
| Public website | ✅ | ✅ | ✅ | ✅ | ✅ |
| Student dashboard `/student` | — | ✅ own data | — | view via admin | — |
| Partner panel `/partner` | — | — | ✅ own leads only | — | — |
| Admin panel `/admin` | — | — | — | ✅ all | ✅ content only |

\*Content Editor role (universities, courses, blogs, pages — no leads, partners or payments) — approved 2026-09-11 (§9 #6).

---

## 3. Public website

### 3.1 Site tree

```
/                                   Home
├── universities                    All universities + search & filters
│   ├── state/{state}               e.g. /universities/state/odisha
│   ├── city/{city}                 e.g. /universities/city/bhubaneswar
│   └── {university}                University page — e.g. /universities/kiit-bhubaneswar
│       └── courses/{course}        University-course page — e.g. /universities/kiit-bhubaneswar/courses/btech-cse
├── courses                         All course categories
│   └── {category}                  e.g. /courses/engineering
│       └── {course}                Course page — e.g. /courses/engineering/btech-cse
├── compare                         Pick 2 colleges
│   └── {a}-vs-{b}                  e.g. /compare/kiit-bhubaneswar-vs-soa-bhubaneswar
├── college-finder                  "Find College Based on Your Percentage"
│   └── results                     Personal matches (after lead form)
├── admission-2026                  Admission hub (year from settings)
├── plans                           Subscription plans
│   └── {plan}/checkout             P2 — details → OTP → payment
├── checkout/success · /failed      P2
├── blog                            P3
│   ├── category/{category}
│   └── {post}
├── {landing-page}                  P3 — e.g. /btech-admission-2026, /kiit-admission
├── about · contact
├── join-as-partner                 Partner application form
├── login                           Chooser: Student / Partner
│   ├── student                     P2 — mobile OTP
│   └── partner                     ID + password (+ forgot password)
├── search                          Site search results
├── thank-you                       After any lead form
├── privacy-policy · terms · refund-policy · disclaimer
└── sitemap.xml · robots.txt        Per-language sitemaps
```
Every public page above also exists at `/hi/…`, `/bn/…`, `/or/…`.

### 3.2 Page list

| # | Page | URL (English) | Purpose & key sections | Main CTA | Req IDs | Index | Phase |
|---|---|---|---|---|---|---|---|
| 1 | **Home** | `/` | Client's exact flow: Hero + search → 2-step college-list form → Popular Universities → Popular Courses → % finder → Compare → How it works → Plans → Why Choose Us → Testimonials → FAQs → Final CTA. All sections admin-managed | Get Free Counselling | HOME-01…15, ADM-07 | ✅ | P1 |
| 2 | **Universities** (search) | `/universities` | Search box, 9 filters (State, City, Course, Type, Fees, Ranking, Placement, Hostel, Admission Status), popular-search chips, result cards (location, courses, fee, eligibility, status, placement), sort, pagination | View Details · Ask a Counsellor · Apply / Get Admission Help | SRCH-01…06 | ✅ (base) / 🚫 (filter combos) | P1 |
| 3 | Universities by state | `/universities/state/{state}` | Same listing, pre-filtered; SEO intro text (admin-editable) | same | SRCH-06 | ✅ | P1 |
| 4 | Universities by city | `/universities/city/{city}` | Same, by city | same | SRCH-06 | ✅ | P1 |
| 5 | **University page** | `/universities/{university}` | Sticky section tabs: Overview · Courses & Fees · Eligibility · Admission Process · Important Dates · Placements · Hostel · Campus (gallery) · Scholarships · FAQs; repeated soft CTA "Need help choosing this university?"; inline inquiry form; related universities | Talk to Counsellor · WhatsApp · Get Admission Guidance | UNI-01…04 | ✅ | P1 |
| 6 | University-course page | `/universities/{university}/courses/{course}` | One course at one university: fee, eligibility, min %, exams, seats, last date, placement; targets searches like "KIIT B.Tech CSE fees" | Get Admission Help | SRCH-03, UNI-02 | ✅ | P1 |
| 7 | Courses hub | `/courses` | Category tiles (Engineering, Management, Computer Applications, Medical, Law, Design, Hotel Management, Agriculture, …) | Explore | CRS-01 | ✅ | P1 |
| 8 | Course category | `/courses/{category}` | Courses in the category with short info | — | CRS-01 | ✅ | P1 |
| 9 | **Course page** | `/courses/{category}/{course}` | Overview → Eligibility → Top Colleges → Fees → Career → Admission Process → Counselling CTA | Get Free Counselling | CRS-02 | ✅ | P1 |
| 10 | **Compare** | `/compare` | Pick College A + B (search dropdowns) | Compare Now | CMP-01 | ✅ | P1 |
| 11 | Compare result | `/compare/{a}-vs-{b}` | Table: Location, Fees, Ranking, Placement, Courses, Hostel, Admission; "Still Confused?" block. Slugs in **alphabetical order** so A-vs-B and B-vs-A are one page | Get Free Expert Guidance | CMP-02…03 | ✅ | P1 |
| 12 | **College finder** | `/college-finder` | % slider + course, location, budget (step 1) | Get My College List | HOME-04, HOME-07 | ✅ | P1 |
| 13 | College finder results | `/college-finder/results` | Shown after step 2 (name, mobile, WhatsApp, class, exam, consent). Matches labelled Good / Moderate, "indicative" note, counsellor CTA | Talk to Counsellor | HOME-04, R4 | 🚫 | P1 |
| 14 | **Admission 2026** | `/admission-2026` | Universities with admissions open, upcoming dates, entrance exams — generated from data; year set in settings (next year old URL redirects) | Get Free Counselling | R14 | ✅ | **P1 basic** (§9 #1) |
| 15 | **Plans** | `/plans` | 4 plans from admin, "Most Popular" badge, Important Information box, T&C link. P1: Get Started → plan-interest lead; P2: → checkout | Get Started | PLAN-01…03 | ✅ | P1 |
| 16 | Checkout | `/plans/{plan}/checkout` | Steps: Student details → Mobile OTP → Razorpay (UPI / card / net banking) | Pay | PAY-01…02 | 🚫 | P2 |
| 17 | Payment success | `/checkout/success` | "🎉 Welcome to College Suggester!" — Order ID, plan, **Your (Dedicated) Mentor**, next step | Go to Dashboard | PAY-03 | 🚫 | P2 |
| 18 | Payment failed | `/checkout/failed` | Reason, retry, contact | Try Again | PAY-01 | 🚫 | P2 |
| 19 | **Join as Partner** | `/join-as-partner` | Why partner with us, application form (PRT-02 fields), consent; success message "We'll review and contact you" | Submit Application | PRT-01…03 | ✅ | P1 |
| 20 | **Login chooser** | `/login` | Two cards: Student · Partner (Student card says "coming soon" until P2) | — | PRT-06 | 🚫 | P1 |
| 21 | Partner login | `/login/partner` | ID + password, "Forgot password?" | Login | PRT-05, 12 | 🚫 | P1 |
| 22 | Partner forgot / reset password | `/login/partner/forgot-password` · `/reset-password` | Email reset link (free via Resend) (§9 #4) | Send Link | PRT-12 | 🚫 | P1 |
| 23 | Student login / sign-up | `/login/student` | Mobile number → SMS OTP → (new users) name + consent | Verify | DASH-01, LEAD-07 | 🚫 | P2 |
| 24 | Blog home | `/blog` | Latest posts, 10 categories | Read | BLOG-01…02 | ✅ | P3 |
| 25 | Blog category | `/blog/category/{category}` | Posts in category | — | BLOG-02 | ✅ | P3 |
| 26 | Blog post | `/blog/{post}` | Article, related universities, end CTA "Need personalized college guidance?" | Talk to College Suggester | BLOG-03 | ✅ | P3 |
| 27 | Campaign landing page | `/{landing-page}` | Minimal navigation, headline, lead form, Call + WhatsApp prominent, trust points | Get Free Counselling | LP-01…03 | ✅ (or 🚫 for ad-only pages) | **P1 simple template** · P3 full builder (§9 #3) |
| 28 | About Us | `/about` | Admin-managed content | Talk to Counsellor | ADM-07 | ✅ | P1 |
| 29 | Contact | `/contact` | Phone, WhatsApp, email, address, map, inquiry form | Send | GLB-03 | ✅ | P1 |
| 30 | Search results | `/search?q=` | Universities + courses (+ blog posts from P3) matching the query | — | SRCH-01 | 🚫 | P1 |
| 31 | Thank you | `/thank-you` | "Thank You! Our counsellor will contact you shortly." + Call / WhatsApp buttons. Separate URL = reliable Google Ads / Meta conversion tracking | Call Now · WhatsApp Now | GLB-04, TRK-02 | 🚫 | P1 |
| 32–35 | Privacy Policy · Terms · Refund & Cancellation · Disclaimer | `/privacy-policy` `/terms` `/refund-policy` `/disclaimer` | Admin-managed legal text in 4 languages, "English version prevails"; privacy page includes grievance contact (DPDP) | — | I18N-09, R8 | ✅ | P1 |
| 36 | Not found / error | (any) | Friendly 404 with search + popular links; 500 error page; maintenance page | Search | — | 🚫 | P1 |

---

## 4. Student dashboard (`/student`, Phase 2 → 3)

Language: all 4 (user preference). Menu follows DASH-02.

| # | Page | URL | Contents | Req IDs | Phase |
|---|---|---|---|---|---|
| S1 | Dashboard | `/student` | Plan status, next step, Mentor card, recent activity | DASH-02 | P2 |
| S2 | My Profile | `/student/profile` | Name, mobile (verified), WhatsApp, class, %, course, city, budget, language | DASH-02 | P2 |
| S3 | My Subscription | `/student/subscription` | Plan, features, start date, Mentor, upgrade option | DASH-02 | P2 |
| S4 | Payment History | `/student/payments` | Orders, receipts / GST invoices (download) | DASH-02, PAY-05 | P2 |
| S5 | **My Mentor** | `/student/mentor` | "Your Mentor is available" / "Your Dedicated Mentor" — Call · WhatsApp · Message | DASH-03 | P2 |
| S6 | Support | `/student/support` | P2: contact options; P3: support tickets | DASH-02 | P2 → P3 |
| S7 | My Colleges | `/student/colleges` | Shortlisted universities (heart icon on university pages) | DASH-02 | P3 |
| S8 | My Applications | `/student/applications` | Applications with status updated by Mentor (Shortlisted → Applied → Offer → Admitted) | DASH-02, R13 | P3 |
| S9 | Documents | `/student/documents` | Upload mark sheets / ID (private folder on server) | DASH-02, R12 | P3 |

---

## 5. Partner panel (`/partner`, Phase 1)

Language: English + Hindi (toggle). Deliberately small — the partner works in **one list** (PRT-14).

| # | Page | URL | Contents | Req IDs | Phase |
|---|---|---|---|---|---|
| T1 | First login — set password | `/partner/set-password` | Forced on first login | PRT-12 | P1 |
| T2 | **My Leads (Lead Sheet)** | `/partner/leads` (home of the panel) | One list: Name · Mobile (masked for client-given leads) · Course · % · City · Budget · Status ▾ · Follow-up · Remarks · 📞 · 💬; NEW and "Enquired again" badges; simple search box; inline edits; taps logged | PRT-08, 14, 16, LEAD-05 | P1 |
| T3 | Lead detail (side panel) | `/partner/leads/{id}` | Full details + history of status changes and remarks | PRT-11 | P1 |
| T4 | + Add Student | `/partner/leads/new` (opens as a form panel) | Name*, Mobile*, WhatsApp, Course, %, City, Budget, Remarks, consent tick; duplicate → neutral message | PRT-15 | P1 |
| T5 | My Profile | `/partner/profile` | Own details (read-only), change password, language | PRT-12 | P1 |
| — | Send payment link | action on a lead row | Sends plan checkout link credited to the partner | §3A | P2 |

---

## 6. Admin panel (`/admin`, English only)

| # | Section | URL | Contents | Req IDs | Phase |
|---|---|---|---|---|---|
| A1 | Dashboard | `/admin` | P1: total / today's leads, unassigned leads, partner applications pending, call & WhatsApp clicks. P2 adds paid subscriptions, revenue, pending follow-ups, admissions | ADM-01 | P1 → P2 |
| A2 | **Leads** | `/admin/leads` | All leads: filters (status, source, partner, date, language, verified), bulk select → assign / reassign, export | LEAD-01…07, ADM-04 | P1 |
| A3 | Lead detail | `/admin/leads/{id}` | All fields, source/UTM, history, contact taps, duplicate enquiries, assignment | LEAD-05, PRT-11 | P1 |
| A4 | Add lead | `/admin/leads/new` | Single lead (phone call / walk-in) with source + partner | LEAD-08b | P1 |
| A5 | **Import leads** | `/admin/leads/import` | Upload template / own sheet / Google Sheet link → source & campaign → column matching → validation report → assign (one partner or split) | LEAD-08, 08a | P1 |
| A6 | Import history | `/admin/leads/imports` | Past batches with counts (added / kept with existing partner / invalid) | LEAD-08 | P1 |
| A7 | **Partner applications** | `/admin/partners/applications` | New / on hold / rejected; detail → "Documents verified" tick → Approve & create login / Reject (reason) / Hold | PRT-02…05, 13 | P1 |
| A8 | Partners | `/admin/partners` · `/admin/partners/{id}` | Active / suspended partners; profile, their leads, suspend / reactivate, reset password, reassign all leads; P3: performance report | PRT-10, ADM-06 | P1 (+P3 report) |
| A9 | **Universities** | `/admin/universities` · `/new` · `/{id}` | List with 🟢 Live / 🟡 Hidden, Show on website / Hide, archive. Edit tabs: Details · Courses & Fees · Important Dates · Scholarships · FAQs · Images · Languages (HI/BN/OR + Auto-translate) · SEO | ADM-02, 07…09, I18N-05 | P1 |
| A10 | Import universities | `/admin/universities/import` | Upload the University Data Template → validation report → import (Hidden / Live per row) | ADM-10 | P1 |
| A11 | Course catalogue | `/admin/courses` · `/admin/course-categories` | Master list of courses & categories (with translations, career info for course pages) | CRS-01…03 | P1 |
| A12 | Plans | `/admin/plans` | Plans, prices, features, "Most Popular", order, T&C text (4 languages) | PLAN-01, ADM-03 | P1 |
| A13 | Orders · Payments · Refunds | `/admin/orders` `/admin/payments` `/admin/refunds` | Razorpay orders, status, invoices, refund status | ADM-03 | P2 |
| A14 | Students | `/admin/students` | Registered (OTP-verified) students, subscriptions, linked lead | DASH-01, LEAD-07 | P2 |
| A15 | **Homepage & content** | `/admin/content/homepage` · `/pages` · `/faqs` · `/testimonials` · `/menus` | Every homepage section, About / legal pages, homepage FAQs, testimonials (real only, show/hide), header & footer menus (e.g. hide "Blogs" until P3) | ADM-05, 07, TRUST-01…04 | P1 |
| A16 | Blog | `/admin/blog` | Posts, categories, SEO, languages | BLOG-01…04 | P3 |
| A17 | Landing pages | `/admin/landing-pages` | Page builder: slug, headline, form, linked course/university | LP-01…03 | P3 |
| A18 | Reports | `/admin/reports` | Leads & revenue by channel, partner performance (contact taps, response time, conversions) | TRK-03, PRT-16 | P3 |
| A19 | **Settings** | `/admin/settings` | Phone, WhatsApp, email, address, homepage stats (show/hide), admission year, languages on/off, GTM / GA4 / Pixel IDs | ADM-05, I18N-12 | P1 |
| A20 | Message templates | `/admin/settings/messages` | WhatsApp / SMS / email texts per language | NOTIF-01…03 | P2 |
| A21 | Admin users & roles | `/admin/users` | Super Admin, Admin, Content Editor* | NFR-03 | P1 |
| A22 | Audit log | `/admin/audit-log` | Who changed what and when | NFR-03 | P1 |

---

## 7. Shared building blocks (on many pages)

| Component | Where | Notes | Req IDs |
|---|---|---|---|
| Header | All public pages | Logo, dynamic menu, 🌐 language switcher, Call Now, WhatsApp, Login, "Join as Partner" link (desktop; inside menu on mobile) | GLB-01, I18N-03 |
| Minimal header | Landing pages, checkout | Logo + Call + WhatsApp only | LP-02 |
| Footer | All public pages | Dynamic links, legal pages, social, "Join as Partner" | GLB-06 |
| **Mobile sticky bar** | All public pages on mobile | CALL · WHATSAPP · ENQUIRE (opens inquiry form) — student-only | GLB-02 |
| Inquiry form "Get Expert Guidance" | University, course, compare, blog, contact pages + Enquire button | Name, Mobile, Course, 12th %, City, Budget, consent → `/thank-you`; records source page + UTM | GLB-03, LEAD-01, TRK-03 |
| College-list form (2-step) | Home hero, `/college-finder` | Step 1 (course, location, %, budget) → Step 2 modal (name, mobile, WhatsApp, class, exam, consent) → results | HOME-04 |
| Soft CTA block | University, course, blog pages | "Need help choosing…?" + 3 buttons | UNI-03, BLOG-03 |
| Final CTA band | Home + most pages | "Still Confused About Your College?" | GLB-05 |
| University card | Home, listing, course page, related | Logo, image, name, status badge, location, courses, fee, placement, 2–3 buttons | HOME-05, SRCH-03 |
| Cookie / tracking notice | First visit | Required for GA4 / Meta Pixel | §6 compliance |
| Breadcrumbs | All inner public pages | Also schema.org `BreadcrumbList` | NFR-02 |

---

## 8. Main user flows

**F1 — Free counselling (every page)**
Visitor → inquiry form (or sticky Enquire) → `/thank-you` → lead saved (source page, UTM, language) → admin alert → admin assigns → appears in partner's Lead Sheet (NEW) → partner taps 📞 / 💬 → updates status.

**F2 — Personalised college list (home hero / college finder)**
Step 1: course, location, %, budget → Step 2: name, mobile, WhatsApp, class, exam, consent → lead saved (form type "college list") → `/college-finder/results` with Good / Moderate matches → Talk to Counsellor.

**F3 — Become a partner**
`/join-as-partner` → application saved (admin-only) → client collects PAN / ID / agreement offline → admin ticks "Documents verified" → Approve & create login → credentials emailed → `/login/partner` → `/partner/set-password` → `/partner/leads`.

**F4 — Outside leads (ads, calls, walk-ins)**
Admin fills Lead Import Template → `/admin/leads/import` → source + campaign → validation report → assign to partner(s) → students already with a partner stay with them ("Enquired again") → partner sees new rows.

**F5 — Partner's own student**
`/partner/leads` → + Add Student → consent → saved to that partner (source "Added by Partner") — or neutral "already registered" message + admin alert.

**F6 — Buy a plan (P2)**
`/plans` (or partner's payment link) → `/plans/{plan}/checkout` → details → SMS OTP (creates / links student account + verified-number badge) → Razorpay → `/checkout/success` (Order ID, plan, Your Mentor, next step) → `/student`.

**F7 — Language**
🌐 switcher → same page in the chosen language (`/hi/…`) → choice remembered; untranslated content shows English.

---

## 9. Proposals — ✅ all approved 2026-09-11

| # | Proposal | Why |
|---|---|---|
| 1 | **Basic "Admission 2026" page in Phase 1** (auto-built from university data: open admissions + upcoming dates), instead of Phase 3 | It's in the main menu; a menu link to a missing page looks broken. Being data-driven, it's cheap to build |
| 2 | **Hide "Blogs" in the menu until Phase 3** (menus are admin-controlled) | No empty blog page at launch |
| 3 | **One simple campaign landing-page template in Phase 1** (admin edits headline, text, linked course/university; full builder stays in Phase 3) | The client runs Instagram / Facebook ads from day one — landing pages with minimal navigation convert better than the homepage |
| 4 | **Partner "Forgot password" by email reset link** (free) | Partners shouldn't have to call the admin every time they forget a password |
| 5 | **University page = one page with section tabs** (not separate sub-pages for fees, placement etc.) at launch | Faster to build and easier to maintain for 100 colleges; sub-pages can be added later for SEO if needed |
| 6 | **Content Editor role** in the admin panel | Lets the client give someone access to update universities / blogs without seeing leads, partners or payments |

---

## 10. Screens to design (Phase 0 design work)

Only the desktop homepage exists today (G8, G9). Each screen is needed at **mobile (360 px) and desktop**, and must fit Hindi / Bengali / Odia text (G12).

| Phase | Screens (unique templates) |
|---|---|
| **P1 — public** (14) | Home (update: FAQ, language switcher, 2-step form) · Universities listing · University page · University-course page · Courses hub · Course category · Course page · Compare (select + result) · College finder + results · Admission 2026 · Plans · Join as Partner · Login chooser + partner login · Thank you / About / Contact / legal (1 shared content template) · 404 |
| **P1 — partner** (3) | Set password · Lead Sheet (+ Add Student panel, lead detail panel) · Profile |
| **P1 — admin** (≈10) | Dashboard · Leads list + detail · Import wizard · Partner applications · Partners · Universities list + edit (tabs) · Content / homepage editor · Plans · Settings · Users |
| **P2** (≈8) | Checkout steps · Success / failed · Student login (OTP) · Student dashboard, profile, subscription, payments, mentor · Admin orders / payments |
| **P3** (≈7) | Blog home / post · Landing page builder + template · Student colleges, applications, documents, support · Reports |

Admin screens can use a ready component library (shadcn/ui) with light custom design — standard practice that saves design cost.
