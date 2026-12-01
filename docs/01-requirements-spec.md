# College Suggester — Consolidated Requirements Specification

| | |
|---|---|
| **Version** | 1.1 (Draft — pending client sign-off on open questions in [02-analysis-and-phase-plan.md](02-analysis-and-phase-plan.md)) |
| **Date** | 2026-09-11 (v1.0: 2026-09-10) |
| **Sources** | `COLLEGE SUGGESTER_requirement.docx` (client blueprint, Hindi + English), `proposedUIDesign.jpeg` (homepage mockup), client clarification on the counsellor/partner model (2026-09-11) |
| **Changes in 1.1** | Counsellor (Partner) model confirmed — new §2.17; Login chooser (Student / Partner); manual lead assignment by Admin; public-facing name is **"Partner"** ("Join as Partner"); **multi-language (English default, Hindi, Bengali, Odia) — new §2.18** |
| **Purpose** | Single English source of truth for design, development and QA. Every requirement has an ID so it can be traced to tickets, test cases and phases. |

Legend — **UI:** ✅ shown in mockup · ⚠️ shown but differs · ❌ not in mockup (needs design)

---

## 1. Product summary

**Business goal (translated from client):** Give students accurate college/course information and *naturally* convert them into a **Call, WhatsApp chat, Inquiry, or paid Subscription**.

**Conversion funnel:** Information → Doubt → Free Counselling → Counsellor → Subscription → Admission Support

**UX principle (client-mandated):** The student must never feel pressure or misleading urgency. *Clear information + strong CTA + easy contact* gives the best conversion.

**Revenue model:** Paid admission-support plans (₹1,000 – ₹15,000) sold online; free counselling is the lead magnet.

**Initial scope & budget (client, 2026-09-11):** small startup, low budget; start with **~100 colleges** and grow. The platform must be industry standard and premium, **with every feature in this spec delivered**. Costs are kept low by choosing cost-efficient providers and free tiers, never by dropping features (see NFR-08).

### 1.1 User roles

| Role | Description | Source |
|---|---|---|
| Visitor | Anonymous user browsing, searching, submitting forms | Explicit |
| Student | Logged in via mobile OTP; buys plans; uses dashboard (parents may share the account) | Explicit |
| Partner (the counsellor) | Counsellors are called **Partners** everywhere on the site — the client wants them to feel ownership. Applies via **Join as Partner**; approved by Admin; receives credentials from Admin (no self sign-up); logs in as **Partner**; works the leads Admin assigns and contacts students directly | **Confirmed** by client 2026-09-11 — see §2.17 |
| Admin | Full control: leads, universities, courses, plans, orders, content; reviews counsellor applications, creates counsellor credentials, assigns leads | Explicit |
| Content Editor | Blogs, landing pages, university data | **Suggested** (industry standard RBAC) |

---

## 2. Functional requirements

### 2.1 Global / site-wide (GLB)

| ID | Requirement | UI |
|---|---|---|
| GLB-01 | Header: logo "College Suggester"; menu — Home, Universities, Courses, Compare Colleges, Admission 2026, Subscription Plans, Blogs, About Us, Contact; top-right **Call Now** and **WhatsApp** buttons; **Login** button (→ Student / Partner, PRT-06); **Join as Partner** entry point (PRT-01) | ⚠️ Login & Join not in mockup |
| GLB-02 | **Mobile sticky bottom bar** on every page: `CALL | WHATSAPP | ENQUIRE`. "A student should never have to search for a contact button." (client: *very important*) | ✅ |
| GLB-03 | **Short inquiry form "Get Expert Guidance"** on every important page — Name, Mobile, Course, 12th %, Preferred City, Budget → **GET FREE COUNSELLING** | ⚠️ partial |
| GLB-04 | On form submit: "Thank You! Our counsellor will contact you shortly." + Call Now + WhatsApp Now buttons | ❌ |
| GLB-05 | Final CTA block: "Still Confused About Your College?" — Talk to Counsellor / WhatsApp Us / Get Free Counselling | ✅ |
| GLB-06 | Footer: quick links, important pages, support/legal links, social links | ✅ |
| GLB-07 | Mobile-first responsive design ("most students will come from mobile") | ❌ only desktop mockup provided |
| GLB-08 | Every CTA (call, WhatsApp, form) is tracked (see TRK) | — |

### 2.2 Homepage (HOME) — section order as specified by client

| ID | Section | Requirement | UI |
|---|---|---|---|
| HOME-01 | Header | GLB-01 | ✅ |
| HOME-02 | Hero | Headline "Confused About Your College & Career? Let Us Help You Choose Right." Sub-heading "Explore top universities, courses, fees, eligibility and admission guidance in one place." Buttons: Get Free Counselling, Talk to Counsellor, WhatsApp Now | ✅ |
| HOME-03 | Hero search | University/course search in or right below hero | ✅ (separate band below hero) |
| HOME-04 | Lead form "Get Your Personalized College List" | Fields: Student Name, Mobile, WhatsApp Number, Class/Qualification, Preferred Course, Preferred Location, Percentage, Entrance Exam, Budget → **GET MY COLLEGE LIST** | ⚠️ mockup has only Course, Location, 12th %, Budget — **no name/mobile** |
| HOME-05 | Popular Universities | Cards with logo, image, location, popular courses, approx. fee, placement, admission status, View Details, Ask Counsellor | ✅ |
| HOME-06 | Popular Courses | Course category tiles | ✅ ("Explore Courses") |
| HOME-07 | Find College Based on Your Percentage | % input/slider → top matches with match label | ✅ |
| HOME-08 | Compare Colleges | College A vs B selector → Compare Now | ✅ |
| HOME-09 | How College Suggester Works | 5 steps: Tell us your requirements → Get personalized options → Choose your college → Get application support → Complete your admission | ✅ ("Your Admission Journey") |
| HOME-10 | Subscription Plans | See PLAN | ✅ |
| HOME-11 | Why Choose Us | Personalized Counselling, Multiple University Options, Application Assistance, Dedicated Mentor, Transparent Process, Student & Parent Support | ✅ |
| HOME-12 | Student Testimonials | Real testimonials only | ✅ |
| HOME-13 | **FAQs** | Homepage FAQ accordion | ❌ **missing in mockup** |
| HOME-14 | Final CTA | GLB-05 | ✅ |
| HOME-15 | Footer | GLB-06 | ✅ |

### 2.3 University search (SRCH) — "the most important feature"

| ID | Requirement |
|---|---|
| SRCH-01 | Free-text search across university / college / course (e.g. "B.Tech CSE") |
| SRCH-02 | Filters: State, City, Course, University Type, Fees, Ranking, Placement, Hostel, Admission Status |
| SRCH-03 | Result card: name, Location, Popular Courses, Approx. Fee, **Eligibility**, Admission Status, Placement info |
| SRCH-04 | Result card buttons: **VIEW DETAILS**, **ASK A COUNSELLOR**, **APPLY / GET ADMISSION HELP** (mockup cards show only the first two — third must be added on search results) |
| SRCH-05 | "Popular searches" chips (B.Tech CSE, MBA, BCA, MBBS, B.Pharm) — from mockup |
| SRCH-06 | Filters reflected in URL (shareable, SEO-crawlable listing pages e.g. `/universities/odisha/btech-cse`) — *derived* |

### 2.4 University detail page (UNI)

| ID | Requirement |
|---|---|
| UNI-01 | Dedicated **SEO-friendly page per university** (e.g. `/universities/kiit-university-bhubaneswar`) |
| UNI-02 | Sections: Overview, Courses, Fees, Eligibility, Admission Process, Important Dates, Placements, Hostel, Campus, Scholarships, FAQs |
| UNI-03 | **Repeated soft CTA** through the page: "Need help choosing this university?" — Talk to Counsellor / WhatsApp Counsellor / Get Admission Guidance |
| UNI-04 | Inline inquiry form (GLB-03) pre-filled with this university as source |

### 2.5 Courses (CRS)

| ID | Requirement |
|---|---|
| CRS-01 | Categories & courses: **Engineering** (B.Tech CSE, AI & ML, Data Science, Cyber Security, ECE, Mechanical) · **Management** (BBA, MBA) · **Computer Applications** (BCA, MCA) · **Medical** (MBBS, BDS, B.Pharm, Nursing, Veterinary) · **Other** (Law, Design, Hotel Management, Agriculture, etc.) |
| CRS-02 | Course page flow: Course Overview → Eligibility → Top Colleges → Fees → Career → Admission Process → Counselling CTA |
| CRS-03 | Categories/courses are admin-managed (list will grow — "etc.") |

### 2.6 Compare colleges (CMP)

| ID | Requirement |
|---|---|
| CMP-01 | Student selects College A vs College B |
| CMP-02 | Comparison rows: Location, Fees, Ranking, Placement, Courses, Hostel, Admission |
| CMP-03 | Below table: "Still Confused?" → **GET FREE EXPERT GUIDANCE** |

### 2.7 Subscription plans (PLAN) — "major revenue section"

Heading: **Choose Your Admission Support Plan**

| Plan | Price | Features |
|---|---|---|
| Basic | ₹1,000 | College Selection Guidance, Basic Counselling, College Shortlisting, Admission Process Guidance |
| Standard *(mockup: "Most Popular")* | ₹5,000 | Everything in Basic + Application/Form Assistance, Document Guidance, Personalized Counselling, Multiple College Options, Regular Follow-up |
| Premium | ₹10,000 | Everything in Standard + Dedicated Mentor, Form Filling Assistance, Application Tracking, Admission Guidance, Parent Counselling, Personal Support |
| Complete Admission Support | ₹15,000 | Complete Counselling, College Shortlisting, Form Filling, Document Support, Dedicated Mentor, Application Tracking, Admission Process Support, Regular Student/Parent Updates, Admission assistance till completion |

| ID | Requirement |
|---|---|
| PLAN-01 | Plans, prices, features are admin-editable (client wrote "example structure") |
| PLAN-02 | Each plan has **GET STARTED** → payment flow (PAY) |
| PLAN-03 | **Compliance note (client-mandated):** "Without Donation" or "guaranteed admission" claims may be shown **only** for institutions/courses where legally and factually true. Terms & Conditions must be clearly displayed. (Mockup's "Important Information" box ✅) |

### 2.8 Payment flow (PAY)

| ID | Requirement |
|---|---|
| PAY-01 | Flow: Select Plan → Student Details → Login/OTP → Payment → Confirmation |
| PAY-02 | Methods: UPI, Credit Card, Debit Card, Net Banking (Razorpay or approved gateway) |
| PAY-03 | Confirmation screen "🎉 Welcome to College Suggester!" showing Order/Subscription ID, Selected Plan, **Your Mentor** (the assigned partner — client wrote "Assigned Counsellor"; label changed 2026-09-11), Next Step |
| PAY-04 | Payment verified server-side (gateway webhook + signature check) — *derived* |
| PAY-05 | Receipt / GST invoice sent by email/WhatsApp — *derived* |

### 2.9 Student dashboard (DASH)

| ID | Requirement |
|---|---|
| DASH-01 | Sign-up / login via **mobile SMS OTP** — verifies the student's real number so partners can contact them (client-mandated, 2026-09-11). This is the **only** place OTP is used (LEAD-07). **Delivery (decided 2026-09-16):** start with **Firebase Phone Auth** (Google's own DLT registration, no ₹5,900 fee; Google lists India at ≈$0.07 (≈₹6) per SMS with the first 10 SMS a day free, so ≈₹0 at 10–20 students a month — checked 2026-11-30); move to the client's **own DLT + MSG91** when volume grows (~400+ codes a month) or when SMS in the client's own sender name is wanted. The feature is unchanged either way; the sending code is swappable |
| DASH-02 | Menu: Dashboard, My Profile, My Applications, My Colleges, My Subscription, Documents, Counsellor, Payment History, Support |
| DASH-03 | Mentor card: **"Your Mentor is available"** — Call / WhatsApp / Message. The assigned partner is shown to students as their **Mentor** (decided 2026-09-11). Premium / Complete Admission Support students see **"Your Dedicated Mentor"**; Basic / Standard students see "Your Mentor" (confirmed 2026-09-11) |

### 2.10 Lead management (LEAD)

| ID | Requirement |
|---|---|
| LEAD-01 | Every form submission creates a lead with: Name, Phone, Course, Percentage, Location, **Source Page**, Date/Time, Counsellor Assigned, Lead Status |
| LEAD-02 | Lead statuses: New → Contacted → Interested → Follow-up → Subscription Purchased → Admission Processing → Admission Completed; plus Not Interested |
| LEAD-03 | Lead stores marketing source: Google / Instagram / Facebook / YouTube / Organic / Referral (see TRK-03) |
| LEAD-04 | Counsellor notes, activity history, follow-up date — *derived (needed for "Pending Follow-ups" KPI)* |
| LEAD-05 | **Duplicate handling by mobile number** — never create a second lead. If the student is already assigned to a partner, **they stay with that partner** and are never reassigned by an import or a new form; the new enquiry is added to the lead's history and the partner sees an **"Enquired again"** note. The import summary tells the admin how many rows were kept with their existing partner. Only the admin can reassign manually — *confirmed 2026-09-11* |
| LEAD-06 | **Admin assigns leads to counsellors manually** (single or bulk); assigned leads appear in that counsellor's Lead Sheet (PRT-08) — *confirmed 2026-09-11* |
| LEAD-07 | **OTP is used only at student sign-up — never on lead/inquiry forms** (client decision 2026-09-11). When a student signs up with OTP, their existing lead (matched by mobile number) is linked to the account and marked **"Verified number"** in the admin panel and Lead Sheet — *linking/badge derived* |
| LEAD-08 | **Import outside leads** (Instagram / Facebook ads, third-party ad vendors, other sheets): admin uploads Excel / CSV or pastes a Google Sheet link → tags source + campaign → matches columns → duplicates by mobile flagged → assigns to one partner or splits between several. Source/campaign stay admin-only — *confirmed 2026-09-11* |
| LEAD-08a | **Lead Import Template** (Excel, Google-Sheets compatible) downloadable from admin — `docs/templates/College_Suggester_Lead_Import_Template.xlsx`. Columns: Student Name\*, Mobile Number\*, WhatsApp, Email, Class / Qualification, Course Interested, 12th %, Entrance Exam, Preferred City, Preferred State, Budget (ranges), Source, Campaign, Enquiry Date, Remarks (only Name + Mobile required). Before importing, the admin confirms the students agreed to be contacted (DPDP). The client builds their own sheet from any source (ads, calls, walk-ins) → uploads → picks the partner. Row-by-row validation with an error list (e.g. "Row 14: mobile has 9 digits"). Non-template sheets: common headers auto-detected ("Student Name", "Phone", "Contact No."…), admin matches only the unknown ones. Blank Source → one source chosen for the whole sheet at upload (Instagram / Facebook / Google / YouTube / Referral / Walk-in / Other) — *confirmed 2026-09-11* |
| LEAD-08b | **Add single lead** form in admin (phone call / walk-in) with source + partner assignment — *derived* |
| LEAD-09 | Automatic import of Facebook/Instagram Lead Ads into the platform, with optional campaign → partner rules — *Phase 2, derived* |

### 2.11 Automatic follow-up (NOTIF)

| ID | Requirement |
|---|---|
| NOTIF-01 | To student on submit (WhatsApp/SMS): "Hi [Name], thank you for contacting College Suggester. Your counselling request has been received. Our counsellor will contact you shortly." |
| NOTIF-02 | Instant alert to Admin/Counsellor: "🔔 New Lead Received — Student, Course, Percentage, Mobile" |
| NOTIF-03 | Channels: WhatsApp, SMS, Email |

### 2.12 Blog & SEO (BLOG)

| ID | Requirement |
|---|---|
| BLOG-01 | Blog for long-term Google traffic |
| BLOG-02 | Categories: College Reviews, University Fees, Admission Updates, B.Tech Colleges, MBA Colleges, BCA Colleges, Career Guidance, Entrance Exams, Scholarships, Placement Updates |
| BLOG-03 | End of every article: "Need personalized college guidance?" → Talk to College Suggester |
| BLOG-04 | Example articles: Top B.Tech Colleges in India 2026; Best Private Universities for CSE; B.Tech CSE Fees & Admission Guide 2026; Best Colleges After 60% in Class 12 |

### 2.13 Campaign landing pages (LP)

| ID | Requirement |
|---|---|
| LP-01 | Separate pages for marketing campaigns, e.g. `/btech-admission-2026`, `/btech-cse-admission`, `/kiit-admission`, `/soa-admission`, `/mba-admission`, `/bca-admission`, `/direct-admission` |
| LP-02 | Minimal navigation; lead form + Call + WhatsApp most prominent |
| LP-03 | Admin can create new landing pages without a developer — *derived (campaigns change often)* |

### 2.14 Admin panel (ADM) — "Admin needs full control"

| ID | Requirement |
|---|---|
| ADM-01 | Dashboard KPIs: Total Leads, Today's Leads, Calls, WhatsApp Leads, Paid Subscriptions, Revenue, Pending Follow-ups, Admissions |
| ADM-02 | University management: Add/Edit University, Add Courses, Update Fees, Update Admission Status, Upload Images, FAQs |
| ADM-03 | Subscription management: Plans, Pricing, Features, Orders, Payments, Refund Status |
| ADM-04 | Lead management UI (list, filter, assign, status, notes, export) — *derived from LEAD* |
| ADM-05 | Content management: blogs, landing pages, testimonials, FAQs, site settings (phone, WhatsApp number, stats) — *derived* |
| ADM-06 | Counsellor management: review applications, approve / reject / hold, create & share credentials, suspend / reactivate, reassign leads (see §2.17) — *confirmed 2026-09-11* |
| ADM-07 | **Everything is dynamic — nothing hard-coded.** All content is managed from the admin panel: universities, courses, fees, dates, scholarships, FAQs, plans & prices, homepage sections (hero text, stats with show/hide, popular universities, course tiles, "How it works", testimonials, FAQs, final CTA), contact numbers, footer links, landing pages, blogs — in every language (§2.18) — *confirmed 2026-09-11* |
| ADM-08 | **"Show on website?" (Live / Hidden):** every university / course / page has a status — **🟡 Hidden** (saved in admin, not shown to students) or **🟢 Live** (visible to everyone). Admin panel buttons: **[Show on website]** / **[Hide]**; Excel column "Show on website?" = *Yes - Live / No - Hidden*. Going Live requires all required fields (the system lists anything missing). Can be hidden again at any time without losing data — *confirmed 2026-09-11 (plain wording chosen for the client)* |
| ADM-09 | **Delete = Archive:** removed items disappear from the website but can be restored; the old URL redirects (301) to a related page so Google links never break. Permanent delete only for Super Admin — *derived (industry standard)* |
| ADM-10 | **Starter data:** 10 universities pre-loaded as **Hidden** (identity facts only: name, type, location, official website — no guessed fees/eligibility/rankings). Client verifies, completes and makes them **Live**, or replaces/archives them. List: KIIT, SOA, Amity Noida, SRMIST, VIT, Centurion, C.V. Raman Global, Adamas, LPU, Chandigarh University — *confirmed 2026-09-11 (list changeable by client)* |
### 2.15 Marketing & tracking (TRK) — "integrate from day one"

| ID | Requirement |
|---|---|
| TRK-01 | Google Analytics 4, Google Search Console, Meta Pixel, Google Ads conversion tracking |
| TRK-02 | Event tracking: WhatsApp click, Call click, Form conversion |
| TRK-03 | Every lead's source known (Google / Instagram / Facebook / YouTube / Organic / Referral) — "so you know which channel to spend money on" |

### 2.16 Trust (TRUST)

| ID | Requirement |
|---|---|
| TRUST-01 | "Why Choose College Suggester?" section (HOME-11) |
| TRUST-02 | Student reviews / testimonials |
| TRUST-03 | Google Reviews, success stories, admission numbers — **only if genuine** |
| TRUST-04 | **No fake reviews or fake admission numbers** (client-mandated) |

### 2.17 Partner (counsellor) onboarding & panel (PRT) — *client clarification 2026-09-11*

**Naming rule (decided 2026-09-11):** the same person has one name for each audience:

| Audience | Term | Where |
|---|---|---|
| The counsellors themselves | **Partner** — gives them a sense of ownership | "Join as Partner" button & form, Partner Login, Partner Panel, partner emails/messages |
| Students & parents after login | **Mentor** — "Your Mentor" (Basic / Standard), "Your Dedicated Mentor" (Premium / Complete) | Student dashboard (DASH-03), payment confirmation (PAY-03), student messages |
| Public website visitors | **Counsellor** (client's original CTA wording) | "Talk to Counsellor", "Ask a Counsellor", "Get Free Counselling" buttons |
| Code & database | `partner` | Internal only |

| ID | Requirement | Status |
|---|---|---|
| PRT-01 | Homepage has a **"Join as Partner"** button → opens the Partner page with an application form | Confirmed |
| PRT-02 | The form collects the partner's necessary information (field list below). Submitted applications are visible **only to Admin** | Confirmed |
| PRT-03 | **No self sign-up for counsellors** — submitting the form never creates an account ("anyone could create an account as a counsellor") | Confirmed |
| PRT-04 | Admin reviews each application and decides whether the counsellor is valid: Approve / Reject (with reason) / On hold | Confirmed |
| PRT-05 | On approval, **Admin creates the counsellor's credentials** for the website and shares them with the counsellor | Confirmed |
| PRT-06 | Header **Login** button → two options: **Student** and **Partner**. (Admin logs in on a separate, unlisted URL) | Confirmed (admin URL: *derived*) |
| PRT-07 | Admin assigns leads to counsellors (single / bulk) | Confirmed |
| PRT-08 | After login the counsellor sees their assigned leads as a **sheet** and works on it — contacts students directly (call / WhatsApp), updates status, remarks, follow-up date | Confirmed — **built-in Lead Sheet** inside the Partner Panel (decided 2026-09-11, see 02 §3A) |
| PRT-09 | A counsellor sees only the leads assigned to them; no bulk export for partners | *Derived* (data protection) |
| PRT-10 | Admin can suspend a counsellor at any time → immediate lock-out; their leads can be reassigned | *Derived* |
| PRT-11 | Every counsellor update is visible to Admin in real time (feeds dashboard KPIs) with change history | *Derived* |
| PRT-12 | First login forces the counsellor to set their own password | *Derived* (security) |
| PRT-13 | **Single approval, documents offline:** the client collects PAN, ID proof and the signed partner agreement offline (WhatsApp / email). When approving, the admin ticks **"Documents verified"** (saved with date + admin name). No document upload on the website and no second verification step | Confirmed 2026-09-11 (option C) |
| PRT-14 | **Lead Sheet is one simple list — no tabs or categories** (too many tabs confuse partners). All assigned leads, newest on top, **NEW** badge until first update. Columns: Name, Mobile (masked for client-given leads — PRT-16), Course, %, City, Budget, Status, Follow-up date, Remarks, Call, WhatsApp. Source/campaign/batch are **not** shown to partners (admin-only) | Confirmed 2026-09-11 |
| PRT-15 | **Partners can add their own students** — "+ Add Student" form (Name\*, Mobile\*, WhatsApp, Course, %, City, Budget, Remarks) + required consent tick ("This student has agreed to be contacted by College Suggester"). The student is auto-assigned to that partner and appears in their single list. Source recorded as **"Added by Partner – [name]"** (admin-only) and credited in the partner performance report. If the mobile number already exists anywhere in the system, the add is blocked with a neutral message ("already registered with College Suggester" — no details of the other partner) and admin is alerted to decide. Partner-added students belong to College Suggester; admin can reassign them if the partner is suspended or leaves | Confirmed 2026-09-11 (incl. duplicate + ownership rules) |
| PRT-16 | **Phone numbers & contact tracking (option B):** for leads given by the client (website forms + admin imports) the partner sees a **masked number** (`98xxxxxx12`) with one-tap 📞 Call (phone dialer, partner's own SIM) and 💬 WhatsApp (normal WhatsApp chat) buttons. **Every tap is logged** (partner, lead, call/WhatsApp, time). Students the partner added themselves show the full number. Running cost ₹0. Limitation: logs the tap, not call connection/duration (that needs paid cloud telephony — Phase 4 option) | Confirmed 2026-09-11 |
**Proposed application form fields (for client confirmation)**
- *Personal:* Full name, Mobile, Email, City, State, Photo (optional)
- *Professional:* Highest qualification, Years of counselling experience, Streams specialised in (Engineering / Medical / Management / …), Languages spoken, Currently with an organisation or independent, Approx. students guided per year, Universities worked with (optional), LinkedIn / website (optional), Resume (PDF)
- *Availability:* Full-time / Part-time
- *Declaration:* information is accurate + privacy-notice consent
- *Not on the form — collected offline by the client before approval (PRT-13):* PAN, ID proof, signed partner agreement

**Partner payments:** handled **manually by the client, outside the website** (confirmed 2026-09-11). The platform has no commission, earnings, payout or bank-details features. It only provides reports (leads worked, conversions per partner) that the client can use to calculate payments.

### 2.18 Multi-language (I18N) — *client requirement 2026-09-11*

**Languages:** English (**default**), Hindi, Bengali, Odia.

| ID | Requirement | Status |
|---|---|---|
| I18N-01 | Site available in **English (default), Hindi (`hi`), Bengali (`bn`), Odia (`or`)** | Confirmed |
| I18N-02 | URL per language: `/` English (no prefix), `/hi/…`, `/bn/…`, `/or/…`; `hreflang` tags + per-language sitemaps for SEO; no forced redirect by browser language | *Derived* (SEO standard) |
| I18N-03 | Language switcher (🌐 EN ▾) in the header and mobile menu; choice remembered | *Derived* — not in mockup |
| I18N-04 | **Fixed UI text** (menus, buttons, labels, errors, forms, emails) translated into all 4 languages via translation files | Confirmed |
| I18N-05 | **Admin-managed content** (universities, courses, FAQs, blogs, landing pages, plans, testimonials) has per-language fields — language tabs in admin + **"Auto-translate from English"** button (machine translation, then human review) | *Derived* |
| I18N-06 | **English fallback** — any untranslated content shows in English; pages never break | *Derived* |
| I18N-07 | Script-specific web fonts (Noto Sans Devanagari / Bengali / Oriya), loaded only for the active language; layouts allow taller line height and longer text | *Derived* |
| I18N-08 | ₹ amounts in Indian format (₹3,50,000 / "3.5 Lakh") and Latin digits in all languages; official college names stay in English | *Derived — to confirm* |
| I18N-09 | Privacy / consent notice, Terms, Refund pages available in all 4 languages ("English version prevails" clause) | *Derived* (DPDP) |
| I18N-10 | Student's preferred language saved; WhatsApp and email messages sent in that language. **OTP SMS in English only** (Firebase sends its own English OTP message; later, on the client's own DLT sender, non-English SMS costs ~2–3× and needs separate templates per language) | *Suggested — to confirm* |
| I18N-11 | Coverage: public website + student dashboard in **all 4**; Partner Panel **English + Hindi**; Admin Panel **English only** | *Suggested — to confirm* |
| I18N-12 | **Add-any-language architecture:** the language list is configuration. Any of India's 22 scheduled languages can be added later (enable in settings + translation file + Noto font + content translation) with **no code change**; right-to-left scripts (Urdu, Kashmiri, Sindhi) would need an extra layout pass. Next languages are chosen from analytics data (likely Telugu, Tamil, Marathi, Kannada, Assamese) | Confirmed 2026-09-11 |
| I18N-13 | Visitors whose language isn't supported see English (default) and can use the browser's built-in "Translate this page" (e.g. Android Chrome) — the site must not block it | Confirmed 2026-09-11 |

---

## 3. Non-functional requirements (derived — industry standard)

| ID | Area | Requirement |
|---|---|---|
| NFR-01 | Performance | Mobile Lighthouse ≥ 90; Core Web Vitals "good" (LCP < 2.5 s, INP < 200 ms, CLS < 0.1) on 4G |
| NFR-02 | SEO | Server-rendered/static pages, clean slugs, meta + Open Graph, XML sitemap, robots.txt, canonical URLs, schema.org (`CollegeOrUniversity`, `Course`, `FAQPage`, `Article`, `BreadcrumbList`) |
| NFR-03 | Security | OWASP Top 10; rate limiting + bot protection on forms and OTP; RBAC; secrets in env/vault; HTTPS only; audit log for admin actions |
| NFR-04 | Privacy | DPDP Act 2023 compliant consent notice on every form; many users are minors → parental-consent handling; data retention policy |
| NFR-05 | Accessibility | WCAG 2.1 AA (contrast, labels, keyboard navigation) |
| NFR-06 | Reliability | Daily DB backups, error monitoring, uptime alerts; notifications processed via queue with retries |
| NFR-07 | Browsers | Latest 2 versions of Chrome, Safari (iOS), Edge, Firefox; Android Chrome priority |
| NFR-09 | Localisation | Multi-language from day one (§2.18): no hard-coded UI text; every page tested in all 4 languages at 360 px width; Lighthouse ≥ 90 per language |
| NFR-08 | Cost efficiency | Low-budget infrastructure: pay only for unavoidable services (domain, server, SMS OTP, payment gateway, WhatsApp messages); use free tiers/open source for everything else; open standards so hosting can scale later without a rewrite. **No client-required feature is dropped to save cost** |

---

## 4. Client-mandated content rules

1. No fake reviews, testimonials, ratings or admission/student counts.
2. "Without Donation" / guaranteed-admission claims only where legally and factually applicable.
3. Terms & Conditions clearly visible, especially on plans and checkout.
4. No pressure tactics or misleading urgency (no fake countdown timers, fake "seats left" etc.).

---

## Appendix A — English translation of the Hindi notes in the client document

| Section | Hindi (original) | English |
|---|---|---|
| Main goal | Student को सही college/course की information देना और उसे Call, WhatsApp, Inquiry या Subscription लेने के लिए naturally convert करना। | Give the student correct college/course information and naturally convert them into a Call, WhatsApp, Inquiry or Subscription. |
| 2. Search | सबसे important feature. Student search कर सके | The most important feature. The student should be able to search. |
| 2. Search | Results में | In the results: |
| 3. University page | हर university का dedicated SEO-friendly page होना चाहिए। | Every university must have its own dedicated SEO-friendly page. |
| 3. University page | और page पर बार-बार soft CTA | And soft CTAs repeatedly throughout the page. |
| 4. Courses | हर course के लिए | For every course: |
| 5. Compare | बहुत useful feature. Student select करे … नीचे: | Very useful feature. Student selects … Below it: |
| 6. Plans | यह website का major revenue section होगा। | This will be the website's main revenue section. |
| 6. Plans | "Without Donation" या guaranteed admission जैसे claims केवल उन्हीं institutions/courses के लिए दिखाएं जहां legally और factually applicable हों। Terms & conditions clearly दिखाई जाएं। | Show claims like "Without Donation" or guaranteed admission only for institutions/courses where they are legally and factually applicable. Terms & conditions must be clearly shown. |
| 7. Payment | Payment के बाद … Student को … दिखे। | After payment, the student should see … |
| 8. Dashboard | Login के बाद student देख सके | After login the student can see: |
| 9. Inquiry form | हर important page पर छोटा form होना चाहिए। | Every important page should have a short form. |
| 9. Inquiry form | Form submit होते ही … साथ में | As soon as the form is submitted … along with: |
| 10. Leads | Developer को backend में proper lead management बनाना है। हर lead के साथ | The developer must build proper lead management in the backend. With every lead: |
| 11. Follow-up | Form submit होने के बाद | After the form is submitted: |
| 12. Mobile | क्योंकि maximum students mobile से आएंगे। | Because most students will come from mobile. |
| 12. Mobile | यह बहुत important है। Student को contact button खोजने की जरूरत नहीं पड़नी चाहिए। | This is very important. The student should never have to search for the contact button. |
| 13. Blog | Long-term Google traffic के लिए। … हर article के अंत में | For long-term Google traffic. … At the end of every article: |
| 14. Landing pages | Marketing campaigns के लिए अलग-अलग pages बनाएं। | Create separate pages for marketing campaigns. |
| 14. Landing pages | इन pages पर navigation कम रखें और lead form + Call + WhatsApp ज्यादा prominent रखें। | Keep navigation minimal on these pages and make the lead form + Call + WhatsApp more prominent. |
| 15. Admin | Admin को पूरा control चाहिए। | Admin needs full control. |
| 16. Tracking | Developer को शुरुआत से integrate करना चाहिए | The developer should integrate these from the very beginning. |
| 16. Tracking | हर lead का source पता चलना चाहिए … इससे आपको पता चलेगा कि पैसा किस marketing channel पर लगाना है। | The source of every lead must be known … this tells you which marketing channel to spend money on. |
| 17. Trust | Homepage पर … साथ में … और अगर वास्तविक हों तो | On the homepage … along with … and, if genuine: |
| 17. Trust | Fake reviews या fake admission numbers नहीं लगाने हैं। | Do not put fake reviews or fake admission numbers. |
| 18. Home flow | HOMEPAGE का पूरा FLOW — Developer को यह flow exactly समझाएं | Complete homepage flow — explain this flow to the developer exactly. |
| Lead strategy | सबसे जरूरी Lead Strategy | The most important lead strategy |
| Lead strategy | Website का उद्देश्य सिर्फ information देना नहीं होना चाहिए। हर information page के बाद student को अगला logical step मिलना चाहिए | The website's purpose should not be only to give information. After every information page the student should get the next logical step: |
| Lead strategy | लेकिन UX ऐसा रखें कि student को दबाव या misleading urgency महसूस न हो। Clear information + strong CTA + easy contact सबसे अच्छा conversion देगा। | But keep the UX such that the student feels no pressure or misleading urgency. Clear information + strong CTA + easy contact will give the best conversion. |
| Tech | Developer के लिए Tech Structure | Tech structure for the developer |
