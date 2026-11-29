# College Suggester — Database Design

| | |
|---|---|
| **Version** | 1.0 (Draft — for review) |
| **Date** | 2026-09-11 |
| **Database** | PostgreSQL 17 (local) / 18 (CI + server) · Prisma ORM 7.10 · versioned migrations |
| **Built so far** | Step E (2026-09-15): modules B (languages & settings), C (catalogue), F (content), G (plans), plus `media`. Migration `20260915125736_init` with 30 hand-written CHECK rules. Users, leads, partners (A, D, E) are added with the login and lead features |
| **Built from** | [01-requirements-spec.md](01-requirements-spec.md), [03-sitemap-and-pages.md](03-sitemap-and-pages.md), University Data Template (`docs/templates/`) |
| **Related** | Lead Import Template (step 3, done) — column mapping in §7.1 |

Phase tags: **P1** built in Phase 1 · **P2** · **P3**. Tables are designed now for all phases so later phases **add** tables without reshaping existing ones.

---

## 1. Design principles

| # | Principle | Decision |
|---|---|---|
| 1 | **Migrations only** | Every schema change is a versioned Prisma migration file, reviewed in a pull request, applied to staging first, then production. Nobody edits the live database by hand. Changes are *additive* (add new → move data → remove old later) so a release can never break running code |
| 2 | **IDs** | Primary keys are UUIDs (time-ordered UUID v7, generated in the app). People never see them. Humans see **codes**: leads `LD-000123`, partners `PT-012`, orders `ORD-2026-000045`, invoices per GST financial year |
| 3 | **Time** | `timestamptz` stored in UTC, displayed in IST. Every table has `created_at` and `updated_at` |
| 4 | **Money** | Catalogue fees in whole **rupees** (`integer`). Payments in **paise** (`bigint`), matching Razorpay. No floating-point money |
| 5 | **Percentages / packages** | `numeric(5,2)` with checks (0–100). Packages in LPA `numeric(6,2)` |
| 6 | **Phone numbers** | Stored normalised as `+91XXXXXXXXXX`. One lead per phone number is enforced by a **unique index**, so duplicates are blocked by the database itself (LEAD-05) |
| 7 | **Never lose business data** | No cascading deletes on leads, orders, payments or partners. Content is **archived** (`archived_at`), not deleted (ADM-09). Foreign keys use `ON DELETE RESTRICT` |
| 8 | **Live / Hidden** | Content tables have `visibility` = `live` \| `hidden` (ADM-08). The public site only ever reads `live` + not archived rows |
| 9 | **Languages** | Language-neutral data (numbers, links, relations) in the main table; **all translatable text in a `*_translations` table** with one row per language. Small lookup lists (states, cities, categories) use a `name_i18n` JSON column. Languages are rows in a `languages` table, so adding Tamil later = one new row (I18N-12) |
| 10 | **Access rules** | Every partner query is filtered by the logged-in partner's ID in the service layer, and **tested automatically** (partner A can never read partner B's leads). Admin actions are written to `audit_logs` |
| 11 | **Evidence** | Consent (DPDP), data sources, verification dates, payment webhooks and status changes are all stored, never overwritten |

---

## 2. Overview — modules and relationships

```mermaid
erDiagram
    languages ||--o{ university_translations : "locale"
    states ||--o{ cities : has
    cities ||--o{ universities : "located in"
    universities ||--o{ university_translations : text
    universities ||--o{ university_courses : offers
    courses ||--o{ university_courses : "offered as"
    course_categories ||--o{ courses : groups
    university_courses }o--o{ entrance_exams : accepts
    universities ||--o{ important_dates : has
    universities ||--o{ scholarships : has
    universities ||--o{ faqs : has
    universities ||--o{ university_images : has
    media ||--o{ university_images : file

    users ||--o| partner_profiles : "is partner"
    partner_applications ||--o| partner_profiles : "approved into"
    users ||--o{ leads : "assigned partner"
    leads ||--o{ lead_enquiries : "every submission"
    leads ||--o{ lead_activities : history
    leads ||--o{ lead_assignments : "assignment history"
    leads ||--o{ lead_contact_events : "call/WhatsApp taps"
    lead_import_batches ||--o{ leads : imported

    users ||--o{ orders : "student buys"
    plans ||--o{ orders : "plan bought"
    orders ||--o{ payments : paid
    orders ||--o{ refunds : refunded
    orders ||--o| invoices : invoiced
    orders ||--o| subscriptions : creates
    users ||--o{ subscriptions : "mentor (partner)"
```

**Module summary** (≈50 tables in total; 33 in Phase 1):

| Module | Tables | Phase |
|---|---|---|
| A. Users & access | `users`, `sessions`, `audit_logs` | P1 |
| B. Languages & settings | `languages`, `site_settings`, `menus`, `menu_items`, `menu_item_translations`, `slug_redirects` | P1 |
| C. Catalogue | `states`, `cities`, `course_categories`, `courses`, `course_translations`, `entrance_exams`, `universities`, `university_translations`, `university_courses`, `university_course_translations`, `university_course_exams`, `important_dates`, `important_date_translations`, `scholarships`, `scholarship_translations`, `faqs`, `faq_translations`, `media`, `university_images` | P1 |
| D. Leads (CRM) | `leads`, `lead_enquiries`, `lead_activities`, `lead_assignments`, `lead_contact_events`, `lead_import_batches`, `import_column_mappings`, `click_events`, `consent_texts` | P1 |
| E. Partners | `partner_applications`, `partner_profiles` | P1 |
| F. Content | `pages`, `page_translations`, `homepage_sections`, `homepage_section_translations`, `testimonials`, `testimonial_translations`, `landing_pages`, `landing_page_translations` | P1 |
| G. Plans | `plans`, `plan_translations` | P1 |
| H. Payments | `orders`, `payments`, `refunds`, `invoices`, `subscriptions`, `webhook_events` | P2 |
| I. Student | `student_profiles` (P2), `shortlists`, `applications`, `documents`, `support_tickets`, `ticket_messages` (P3) | P2–P3 |
| J. Messaging & jobs | `message_templates`, `notification_logs` (P1: email only; P2: SMS / WhatsApp), job queue tables (managed by **pg-boss**, a free PostgreSQL job queue — no Redis) | P1 |
| K. Blog | `blog_categories`, `blog_category_translations`, `blog_posts`, `blog_post_translations` | P3 |

---

## 3. Tables

Common columns on every table unless stated: `id uuid PK`, `created_at`, `updated_at`. **Bold** = required. 🔑 = unique.

### A. Users & access (P1)

**`users`** — everyone who logs in: Super Admin, Admin, Content Editor, Partner, Student

| Column | Type | Notes |
|---|---|---|
| **role** | enum `super_admin, admin, content_editor, partner, student` | Drives permissions |
| **name** | text | |
| email 🔑 | text | Required for staff and partners (login, password reset) |
| phone 🔑 | text `+91…` | Required for students (SMS OTP login) |
| phone_verified_at | timestamptz | Set when OTP is verified → "Verified number" badge |
| password_hash | text | Staff & partners only (students use OTP) |
| must_change_password | boolean | `true` for new partners until first login (PRT-12) |
| **preferred_locale** | → `languages.code` | Default `en` |
| **status** | enum `active, suspended` | Suspended = instant lock-out (PRT-10) |
| last_login_at | timestamptz | |

**`sessions`** — one row per signed-in browser: **token_hash** 🔑 (the hash only, never the token) · **user_id** · **expires_at** · last_seen_at · ip · user_agent.

Decided 2026-09-17: sessions are ours rather than an auth library's, so suspending an account (PRT-10) takes effect on that person's next request instead of whenever their cookie happens to expire. Password-reset links and OTP codes join them in later steps.

**`audit_logs`** — who changed what (NFR-03)
`actor_user_id` → users · **action** (e.g. `lead.assign`, `university.show_on_website`) · **entity_type** · **entity_id** · `changes jsonb` (before / after) · `ip` · `user_agent`. Append-only.

### B. Languages & settings (P1)

**`languages`** — `code` 🔑 PK (`en, hi, bn, or`) · **name** · **native_name** (हिन्दी, বাংলা, ଓଡ଼ିଆ) · **enabled** · **is_default** (only `en`) · **text_direction** (`ltr`/`rtl` — ready for Urdu later) · sort_order

**`site_settings`** — `key` 🔑 PK · `value jsonb` · updated_by. Holds: phone, WhatsApp number, email, address, homepage stats (each with value, label per language, **show/hide**), admission year, GTM / GA4 / Meta Pixel IDs, percentage-finder thresholds (§5).

**`menus`** (`header`, `footer_quick_links`, `footer_important`, `footer_support`) → **`menu_items`** (parent_id, url or page_id, sort_order, **is_visible** — e.g. hide "Blogs" until P3) → **`menu_item_translations`** (locale, label).

**`slug_redirects`** — **from_path** 🔑 · **to_path** · hits. Created automatically when a slug changes or an item is archived (301 redirects, ADM-09).

### C. Catalogue (P1)

**`states`** — **slug** 🔑 · **name_i18n** jsonb `{en, hi, bn, or}` — seeded with all 36 states / UTs.
**`cities`** — **state_id** · **slug** 🔑 · **name_i18n** jsonb.

**`course_categories`** — **slug** 🔑 · **name_i18n** · icon · sort_order · **visibility**.

**`courses`** — master course list (B.Tech CSE, MBA, …)

| Column | Type | Notes |
|---|---|---|
| **category_id** | → course_categories | |
| **slug** 🔑 | text | `btech-cse` |
| **level** | enum `ug, pg, diploma, integrated, phd` | |
| default_duration_years | numeric(3,1) | |
| **visibility**, archived_at, sort_order | | |

**`course_translations`** — **course_id + locale** 🔑 · **name** · short_description · overview · eligibility_summary · career_scope · admission_process · seo_title · seo_description · **translation_status** (`machine`, `reviewed`). Powers the course page (CRS-02).

**`entrance_exams`** — **slug** 🔑 · **name** (JEE Main, CUET-UG, KIITEE…) · name_i18n.

**`universities`** — one row per university (template sheet "Universities")

| Column | Type | Notes / template column |
|---|---|---|
| **name** | text | Official English name (I18N-08) |
| **slug** 🔑 | text | `kiit-bhubaneswar` |
| short_name | text | "KIIT" |
| **type** | enum `private, deemed, state_public, central, ini, autonomous_college, affiliated_college, standalone` | |
| established_year | smallint | |
| **state_id**, **city_id** | → states, cities | Search filters |
| address, pincode | text | |
| **website_url** | text | |
| approvals | text[] | UGC, AICTE… |
| naac_grade | enum | A++ … Not accredited |
| nirf_rank, nirf_category, nirf_year | | "Ranking" filter |
| campus_acres | numeric | |
| **hostel** | enum `both, boys, girls, none` | "Hostel" filter |
| hostel_fee_min / hostel_fee_max | integer ₹ | |
| **admission_status** | enum `open, opening_soon, closing_soon, closed` | Badge + filter |
| placement_year, placement_percent, highest_package_lpa, average_package_lpa, median_package_lpa | | "Placement" filter, compare |
| top_recruiters | text[] | |
| **without_donation_claim** | boolean, default false | Compliance (PLAN-03) |
| claim_proof_url | text | Required when claim = true (check constraint) |
| show_on_homepage, homepage_sort | boolean, int | "Popular Universities" |
| logo_media_id | → media | |
| **visibility** | enum `live, hidden` | "Show on website?" (ADM-08) |
| archived_at | timestamptz | |
| **data_source_urls** | text[] | Required (no guessed data) |
| **last_verified_on**, **verified_by** | date, text | Required before going Live |
| admin_notes | text | Internal |
| created_by, updated_by | → users | |

**`university_translations`** — **university_id + locale** 🔑 · **overview_short** · about · highlights text[] · facilities text[] · admission_process · other_rankings · seo_title · seo_description · **translation_status**.

**`university_courses`** — one course at one university (template sheet "Courses Offered")

| Column | Type | Notes |
|---|---|---|
| **university_id**, **course_id** | | 🔑 together with `specialisation` |
| specialisation | text | |
| **duration_years** | numeric(3,1) | |
| mode | enum `full_time, part_time, online, distance` | |
| **total_fee** | integer ₹ | "Fees" filter, cards, compare, finder |
| fee_per_year | integer ₹ | |
| **min_percent_general** | numeric(5,2) 0–100 | **Percentage finder** |
| min_percent_reserved | numeric(5,2) | |
| required_subjects | text | PCM / PCB / Any |
| direct_admission | enum `yes, no, not_sure` | Shown only if `yes` |
| seats, application_fee | integer | |
| admission_status | enum, nullable | Null = inherit from university |
| application_last_date | date | |
| placement_percent, average_package_lpa | numeric | |
| is_popular | boolean | "Popular Courses" on cards |
| **visibility**, archived_at, **data_source_url**, **last_verified_on** | | |

**`university_course_translations`** — **university_course_id + locale** 🔑 · **eligibility_text** · fee_notes.
**`university_course_exams`** — **university_course_id + entrance_exam_id** 🔑 (many-to-many).

**`important_dates`** — **university_id** · university_course_id (null = all courses) · **event** enum (`application_start, application_last_date, entrance_exam, result, counselling, fee_last_date, classes_start, other`) · **date** · **is_tentative** · **source_url**. → `important_date_translations` (notes).

**`scholarships`** — **university_id** · **source_url** · sort_order → `scholarship_translations` (**name**, **criteria**, **benefit**, applicable_courses, how_to_apply).

**`faqs`** — owner is exactly one of: `university_id`, `course_id`, `landing_page_id`, or **is_homepage** (check constraint) · sort_order · **visibility** → `faq_translations` (**question**, **answer**).

**`media`** — every uploaded file stored on the server disk: **kind** (`logo, campus, hostel, lab, blog, testimonial, partner_photo, other`) · **file_path** · mime · size_bytes · width · height · `variants jsonb` (thumbnail / card / full WebP paths) · alt_i18n · uploaded_by.
**`university_images`** — **university_id + media_id** 🔑 · sort_order.

### D. Leads — CRM (P1)

**`leads`** — one row per student (phone number)

| Column | Type | Notes |
|---|---|---|
| **code** 🔑 | text | `LD-000123` |
| **name** | text | |
| **phone** 🔑 | text `+91…` | **Unique → duplicates impossible** (LEAD-05) |
| whatsapp_phone | text | |
| email | text | |
| class_qualification | text | |
| preferred_course_id / preferred_course_text | → courses / text | Text keeps what was typed if no match |
| preferred_city_text, preferred_state_id | | |
| percentage | numeric(5,2) | |
| entrance_exam | text | |
| budget_min / budget_max | integer ₹ | |
| **status** | enum `new, contacted, interested, follow_up, subscription_purchased, admission_processing, admission_completed, not_interested` | LEAD-02 |
| assigned_partner_id | → users (role partner) | Null = unassigned |
| assigned_at | timestamptz | |
| partner_seen_at | timestamptz | Null → **NEW** badge (PRT-14) |
| next_follow_up_at | timestamptz | "Pending follow-ups" KPI |
| last_remark | text | Latest remark shown in the sheet (full history in activities) |
| **origin** | enum `website_form, import, partner_added, admin_added, meta_lead_ads` | How it first arrived |
| **source_channel** | enum `google, instagram, facebook, youtube, organic, referral, walk_in, phone_call, partner, direct, other` | TRK-03 — first-touch channel |
| campaign | text | Admin-only (never shown to partners) |
| first_source_page | text | LEAD-01 "Source Page" |
| utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, fbclid, referrer | text | Captured automatically |
| import_batch_id | → lead_import_batches | |
| added_by_user_id | → users | Partner or admin who added it |
| student_user_id | → users | Linked when the student signs up with OTP (LEAD-07) |
| phone_verified | boolean | "Verified number" badge |
| enquiry_count, last_enquired_at | int, timestamptz | "Enquired again" |
| **locale** | → languages | Language used on the form |
| **consent_text_id**, **consent_at** | → consent_texts | DPDP evidence |
| archived_at, anonymised_at | | Archive; data-deletion requests anonymise name/phone but keep statistics |

**`lead_enquiries`** — **every** form submission or import row, including repeats of an existing student
`lead_id` · **form_type** (`inquiry, college_list, plan_interest, contact, landing_page, partner_added, admin_added, import, meta_lead_ads`) · `payload jsonb` (exact fields submitted) · **occurred_at** (when the student actually enquired — "Enquiry Date" on imports, otherwise = created_at) · source_page · utm_* · locale · plan_id (plan interest) · landing_page_id · import_batch_id. → Keeps full attribution for channel reports even when the lead already existed.

**`lead_activities`** — append-only history (PRT-11)
`lead_id` · actor_user_id · **type** (`status_change, remark, follow_up_set, assigned, reassigned, enquired_again, verified_number, duplicate_blocked`) · from_status · to_status · note. Partners see their lead's history; admin sees everything.

**`lead_assignments`** — `lead_id` · **partner_id** · **assigned_by** · **assigned_at** · unassigned_at · reason. Full "who had this student when".

**`lead_contact_events`** — partner taps (PRT-16): `lead_id` · **partner_id** · **channel** (`call, whatsapp`) · created_at. Indexed for the performance report.

**`lead_import_batches`** — **name** · **source_channel** · campaign · **original_filename** · file_path (kept 90 days) · `column_mapping jsonb` · **total_rows, added_count, kept_with_existing_partner_count, invalid_count** · `error_report jsonb` · assigned_partner_ids uuid[] · split_mode (`one_partner, split_evenly`) · **imported_by** · **consent_confirmed_at** + **consent_text_id** (admin ticks "these students agreed to be contacted" before import — DPDP).

**`import_column_mappings`** — saved column matches per source (so the next import of the same kind of sheet matches automatically).

**`click_events`** — website button clicks for the "Calls" / "WhatsApp" KPIs: **type** (`call, whatsapp, enquire`) · page · locale · utm_* · anonymous session id.

**`consent_texts`** — **version + locale** 🔑 · **text** · purpose (`lead_form, partner_application, partner_added_student, admin_import, student_signup`). Every lead stores which exact text the student agreed to.

### E. Partners (P1)

**`partner_applications`** — the public "Join as Partner" form (PRT-02)

| Column | Notes |
|---|---|
| **name, phone, email, city**, state_id, photo_media_id | |
| qualification, experience_years, streams text[], languages text[], organisation, students_per_year, universities_worked_with, linkedin_url, resume_file_path, availability | |
| **consent_text_id, consent_at** | |
| **status** enum `new, on_hold, approved, rejected` | |
| reviewed_by, reviewed_at, rejection_reason, admin_notes | Admin-only |
| **documents_verified**, documents_verified_by, documents_verified_at | PRT-13 — tick only, files stay offline |
| user_id | Set on approval |

**`partner_profiles`** — **user_id** 🔑 → users · **code** 🔑 `PT-012` · **application_id** · display_photo_media_id (shown to students as "Your Mentor") · languages · suspended_at · suspended_reason · notes.

### F. Content (P1)

**`pages`** — **slug** 🔑 · **type** (`about, contact, legal, admission_hub, custom`) · **visibility** → `page_translations` (**title**, body rich text, seo_title, seo_description).
**`homepage_sections`** — **key** 🔑 (`hero, promo_slider, admission_types, search, college_list_form, popular_universities, popular_courses, percentage_finder, compare, how_it_works, plans, why_choose, testimonials, faqs, final_cta`) · **is_visible** · **sort_order** · `settings jsonb` → `homepage_section_translations` (`content jsonb`: headings, text, button labels, steps). Every homepage word is admin-editable (ADM-07).
**`testimonials`** — **student_name** · course · university_id · photo_media_id · rating · **consent_on_file** (must be true to show) · **visibility** · sort_order → `testimonial_translations` (**quote**). Real testimonials only (TRUST-04).
**`landing_pages`** — **slug** 🔑 (blocked from reserved words) · template · linked_course_id · linked_university_id · **visibility** · is_indexable → `landing_page_translations` (headline, subheadline, `body jsonb`, form_title, seo_title, seo_description).

### G. Plans (P1 display, P2 purchase)

**`plans`** — **slug** 🔑 · **tier** (`basic, standard, premium, complete`) · **price_paise** · **includes_dedicated_mentor** (true for premium & complete → "Your Dedicated Mentor") · is_most_popular · sort_order · **visibility** → `plan_translations` (**name**, tagline, **features** text[], terms_text).

### H. Payments (P2)

| Table | Key columns |
|---|---|
| **`orders`** | **code** 🔑 `ORD-2026-000045` · **student_user_id** · lead_id · **plan_id** · **plan_snapshot jsonb** (name, price, features at time of purchase) · **amount_paise** · **status** (`created, pending, paid, failed, cancelled, refunded, partially_refunded`) · credited_partner_id (payment link) · razorpay_order_id 🔑 · paid_at |
| **`payments`** | **order_id** · razorpay_payment_id 🔑 · method (`upi, card, netbanking, wallet`) · **amount_paise** · **status** · `raw jsonb` |
| **`refunds`** | **order_id** · payment_id · razorpay_refund_id 🔑 · **amount_paise** · reason · **status** · initiated_by |
| **`invoices`** | **order_id** 🔑 · **invoice_number** 🔑 (sequential per financial year, GST) · pdf_path · `seller_snapshot jsonb` (GSTIN, address) · issued_at |
| **`subscriptions`** | **student_user_id** · **order_id** 🔑 · **plan_id** · mentor_partner_id · **status** (`active, completed, cancelled`) · started_at |
| **`webhook_events`** | **provider + event_id** 🔑 · `payload jsonb` · status · processed_at — the same Razorpay event can never be processed twice |

### I. Student (P2–P3)

`student_profiles` (P2) — **user_id** 🔑 · lead_id · class_qualification · percentage · preferred_course_id · city · budget.
`shortlists` (P3) — **student_user_id + university_id** 🔑.
`applications` (P3) — **student_user_id** · **university_course_id** · **status** (`shortlisted, applied, offer_received, admitted, rejected, withdrawn`) · updated_by (mentor) · notes.
`documents` (P3) — **student_user_id** · **type** (`marksheet_10, marksheet_12, id_proof, photo, other`) · **file_path** (private folder) · mime · size_bytes.
`support_tickets`, `ticket_messages` (P3).

### J. Messaging & jobs (P1 → P2)

**`message_templates`** — **key + channel + locale** 🔑 (`lead_received_student`, `new_lead_admin`, `lead_assigned_partner`, `partner_credentials`, `password_reset`, `payment_success`, `otp`…) · subject · **body** · provider_template_id (Meta template name; DLT template ID once the client uses their own SMS sender) · **status**. OTP SMS exists in English only (I18N-10) — while Firebase Phone Auth sends the OTP, Google supplies that message, so the `otp` row is only needed if the client moves to their own DLT sender.
**`notification_logs`** — **channel** (`email, sms, whatsapp`) · template_key · **to** · locale · **status** (`queued, sent, delivered, failed`) · provider_message_id · error · attempts · lead_id / order_id.
Background jobs (sending, retries, reminders, backups) use **pg-boss**, which creates and manages its own tables in a separate `pgboss` schema.

### K. Blog (P3)

`blog_categories` → `blog_category_translations` · `blog_posts` (**slug** 🔑, cover_media_id, author_id, **visibility**, published_at, related university_ids) → `blog_post_translations` (**title**, excerpt, **body**, seo_title, seo_description).

---

## 4. Rules the database enforces itself

These are guaranteed even if application code has a bug:

| Rule | How | Req |
|---|---|---|
| One lead per mobile number | Unique index on `leads.phone` | LEAD-05 |
| No duplicate slugs / codes | Unique indexes | I18N-02 |
| One course per university per specialisation | Unique (`university_id, course_id, specialisation`) | — |
| One translation per item per language | Unique (`item_id, locale`) | I18N-05 |
| Percentages 0–100, fees ≥ 0 | Check constraints | — |
| "Without Donation" claim needs proof | Check: `without_donation_claim = false OR claim_proof_url IS NOT NULL` | PLAN-03 |
| FAQ belongs to exactly one owner | Check constraint | — |
| A payment event is processed once | Unique (`provider, event_id`) in `webhook_events` | PAY-04 |
| Leads, orders, payments, partners can't be cascade-deleted | `ON DELETE RESTRICT` | ADM-09 |

**Enforced in application code + automated tests** (can't be pure database rules):
- Partner sees only leads where `assigned_partner_id` = self (PRT-09) · masked phone for client-given leads (PRT-16) · no source / campaign fields in partner responses (PRT-14)
- Import never reassigns a lead that already has a partner; adds an "enquired_again" activity instead (LEAD-05)
- A university can go **Live** only when all required fields + an English translation exist (ADM-08)
- English translation always exists; missing languages fall back to English (I18N-06)
- Landing-page slugs can't use reserved words (sitemap §1)

---

## 5. Percentage finder logic (HOME-07, R4)

Reads live `university_courses` for the chosen course (+ optional state / city):

| Label | Condition (thresholds editable in `site_settings`) |
|---|---|
| **Good Match** | student % ≥ `min_percent_general` + **5** **and** `total_fee` ≤ budget |
| **Moderate Match** | student % between `min_percent_general` and +5, **or** fee up to **20 %** above budget |
| Not shown | student % below minimum |

Sorted: Good first, then by NIRF rank, then fee. Always labelled "indicative — talk to a counsellor". Courses without `min_percent_general` are excluded (no guessing).

---

## 6. Indexes (speed)

| Table | Index | For |
|---|---|---|
| leads | (`assigned_partner_id`, `created_at desc`) | Partner Lead Sheet |
| leads | (`status`), (`source_channel`, `created_at`), (`next_follow_up_at`) | Admin filters, reports, follow-ups |
| universities | (`visibility`, `state_id`, `city_id`), (`type`), trigram index on `name`, `short_name` | Search & filters (typo-tolerant) |
| university_courses | (`course_id`, `visibility`, `total_fee`, `min_percent_general`) | Fee filter, percentage finder |
| lead_activities, lead_contact_events | (`lead_id`, `created_at`), (`partner_id`, `created_at`) | History, performance report |
| *_translations | (`locale`) + unique (`item_id`, `locale`) | Language pages |

---

## 7. University Data Template → tables

| Template sheet | Table(s) | Notes |
|---|---|---|
| Universities | `universities` + `university_translations` (en) + `media` / `university_images` | "Show on website?" → `visibility`; semicolon lists → arrays; state/city matched to `states` / `cities` (new cities created) |
| Courses Offered | `university_courses` + `university_course_translations` + `university_course_exams` | Course matched to `courses` by name; unknown courses flagged in the import report |
| Important Dates | `important_dates` (+ translations for notes) | |
| Scholarships | `scholarships` + `scholarship_translations` | |
| FAQs | `faqs` + `faq_translations` | |
| Lists | Seed data for `states`, `course_categories`, `courses`, `entrance_exams` | |

Rows whose University Name contains "(EXAMPLE ROW)" are skipped. Import is **re-runnable**: matching on university name updates instead of duplicating.

### 7.1 Lead Import Template → tables

File: `docs/templates/College_Suggester_Lead_Import_Template.xlsx` (generated by `tools/build_lead_import_template.py`; master lists shared with the University template via `tools/catalogue.py`).

| Template column | Table.column | Import rule |
|---|---|---|
| Student Name \* | `leads.name` | Required |
| Mobile Number \* | `leads.phone` | Required; strip +91 / 0 / spaces → must be 10 digits starting 6–9, else row rejected |
| WhatsApp Number | `leads.whatsapp_phone` | Blank → same as mobile |
| Email | `leads.email` | Format check |
| Class / Qualification | `leads.class_qualification` | |
| Course Interested | `leads.preferred_course_id` / `preferred_course_text` | Matched to `courses`; unmatched text kept |
| 12th Percentage | `leads.percentage` | 0–100 |
| Entrance Exam | `leads.entrance_exam` | |
| Preferred City | `leads.preferred_city_text` | |
| Preferred State | `leads.preferred_state_id` | Matched to `states` |
| Budget | `leads.budget_min` / `budget_max` | Range → min/max (e.g. "₹5-10 Lakh" → 500000 / 1000000); same ranges as website forms |
| Source | `leads.source_channel` | Blank → source chosen at upload |
| Campaign | `leads.campaign` | Blank → campaign chosen at upload; admin-only |
| Enquiry Date | `lead_enquiries.occurred_at` | Blank → upload date |
| Remarks | `lead_activities` (type `remark`) + `leads.last_remark` | |
| *(every row)* | `lead_enquiries` (form_type `import`, import_batch_id) | Always recorded, even for duplicates |
| *(existing phone)* | — | Lead **not** reassigned; `lead_activities` type `enquired_again`; counted as "kept with existing partner" |

Rows whose Student Name contains "(EXAMPLE ROW)" are skipped.

---

## 8. Seed data

| Environment | Seeded with |
|---|---|
| All | 4 languages · 36 states / UTs · course categories, master course list, entrance exams (from template Lists) · homepage sections with default English text · default menus · 4 plans (₹1,000 / 5,000 / 10,000 / 15,000) · consent texts · message templates |
| Development & staging only | 10 starter universities (Hidden) + **clearly fake** demo partners, leads and orders for testing — never loaded into production |
| Production | Real admin account created at setup · the client's imported University Data Template |

---

## 9. Backups, retention & privacy

- Database + uploads backed up **once a day (nightly)** to Cloudflare R2 (encrypted, 30-day retention); monthly restore test on staging. *(Decided 2026-09-11 — 6-hourly backups not needed.)*
- Lead-import source files deleted after **90 days** (rows stay in the database).
- Leads that never convert: personal fields **anonymised after 3 years** (name / phone removed, statistics kept) — *confirm final period with the client's legal adviser*.
- Data-deletion request (DPDP): lead / student personal fields **anonymised**; statistics and payment records kept as required by law (invoices).
- Personal data never copied to staging from production.

---

## 10. How this is tested

| Test | Example |
|---|---|
| Migration check in CI | Every pull request applies all migrations to a fresh test database — a broken migration can't be merged |
| Constraint tests | Inserting a second lead with the same phone must fail; a claim without proof must fail |
| Access tests | Partner A requests Partner B's lead → denied; partner responses never contain `campaign` / `source_channel` |
| Import tests | Template with duplicates, invalid phones, example row → correct counts and "kept with existing partner" |
| Finder tests | Fixed data set → expected Good / Moderate labels |
| Seed test | Seed script runs cleanly on an empty database |

---

## 11. Decisions — ✅ answered 2026-09-11

| # | Question | Decision |
|---|---|---|
| 1 | Percentage-finder thresholds | ✅ Good = min % + 5 and fee within budget; Moderate = up to 20 % over budget (editable in settings) |
| 2 | Backup frequency | ✅ **Nightly** (once a day) — 6-hourly not needed |
| 3 | Lead import source files | ✅ Kept 90 days, then deleted |
| 4 | Leads that never convert | ✅ Anonymise after 3 years (final period to be confirmed by the client's legal adviser) |
