-- CreateEnum
CREATE TYPE "visibility" AS ENUM ('live', 'hidden');

-- CreateEnum
CREATE TYPE "translation_status" AS ENUM ('machine', 'reviewed');

-- CreateEnum
CREATE TYPE "text_direction" AS ENUM ('ltr', 'rtl');

-- CreateEnum
CREATE TYPE "course_level" AS ENUM ('ug', 'pg', 'diploma', 'integrated', 'phd');

-- CreateEnum
CREATE TYPE "university_type" AS ENUM ('private', 'deemed', 'state_public', 'central', 'ini', 'autonomous_college', 'affiliated_college', 'standalone');

-- CreateEnum
CREATE TYPE "naac_grade" AS ENUM ('a_plus_plus', 'a_plus', 'a', 'b_plus_plus', 'b_plus', 'b', 'c', 'not_accredited');

-- CreateEnum
CREATE TYPE "hostel_type" AS ENUM ('both', 'boys', 'girls', 'none');

-- CreateEnum
CREATE TYPE "admission_status" AS ENUM ('open', 'opening_soon', 'closing_soon', 'closed');

-- CreateEnum
CREATE TYPE "study_mode" AS ENUM ('full_time', 'part_time', 'online', 'distance');

-- CreateEnum
CREATE TYPE "direct_admission" AS ENUM ('yes', 'no', 'not_sure');

-- CreateEnum
CREATE TYPE "date_event" AS ENUM ('application_start', 'application_last_date', 'entrance_exam', 'result', 'counselling', 'fee_last_date', 'classes_start', 'other');

-- CreateEnum
CREATE TYPE "media_kind" AS ENUM ('logo', 'campus', 'hostel', 'lab', 'blog', 'testimonial', 'partner_photo', 'other');

-- CreateEnum
CREATE TYPE "page_type" AS ENUM ('about', 'contact', 'legal', 'admission_hub', 'custom');

-- CreateEnum
CREATE TYPE "plan_tier" AS ENUM ('basic', 'standard', 'premium', 'complete');

-- CreateTable
CREATE TABLE "languages" (
    "code" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "native_name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "text_direction" "text_direction" NOT NULL DEFAULT 'ltr',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "site_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "menus" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" UUID NOT NULL,
    "menu_id" UUID NOT NULL,
    "parent_id" UUID,
    "url" TEXT,
    "page_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_item_translations" (
    "id" UUID NOT NULL,
    "menu_item_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "label" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_item_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slug_redirects" (
    "id" UUID NOT NULL,
    "from_path" TEXT NOT NULL,
    "to_path" TEXT NOT NULL,
    "hits" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "slug_redirects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "states" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name_i18n" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cities" (
    "id" UUID NOT NULL,
    "state_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name_i18n" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_categories" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name_i18n" JSONB NOT NULL,
    "icon" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "visibility" "visibility" NOT NULL DEFAULT 'live',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "level" "course_level" NOT NULL,
    "typical_duration_years" DECIMAL(3,1),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "visibility" "visibility" NOT NULL DEFAULT 'live',
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_translations" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "short_description" TEXT,
    "overview" TEXT,
    "eligibility_summary" TEXT,
    "career_scope" TEXT,
    "admission_process" TEXT,
    "seo_title" TEXT,
    "seo_description" TEXT,
    "translation_status" "translation_status" NOT NULL DEFAULT 'reviewed',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entrance_exams" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entrance_exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "universities" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "short_name" TEXT,
    "type" "university_type" NOT NULL,
    "established_year" SMALLINT,
    "state_id" UUID NOT NULL,
    "city_id" UUID NOT NULL,
    "address" TEXT,
    "pincode" VARCHAR(6),
    "website_url" TEXT NOT NULL,
    "approvals" TEXT[],
    "naac_grade" "naac_grade",
    "nirf_rank" INTEGER,
    "nirf_category" TEXT,
    "nirf_year" SMALLINT,
    "campus_acres" DECIMAL(8,2),
    "hostel" "hostel_type",
    "hostel_fee_min" INTEGER,
    "hostel_fee_max" INTEGER,
    "admission_status" "admission_status",
    "placement_year" SMALLINT,
    "placement_percent" DECIMAL(5,2),
    "highest_package_lpa" DECIMAL(6,2),
    "average_package_lpa" DECIMAL(6,2),
    "median_package_lpa" DECIMAL(6,2),
    "top_recruiters" TEXT[],
    "without_donation_claim" BOOLEAN NOT NULL DEFAULT false,
    "claim_proof_url" TEXT,
    "show_on_homepage" BOOLEAN NOT NULL DEFAULT false,
    "homepage_sort" INTEGER NOT NULL DEFAULT 0,
    "logo_media_id" UUID,
    "visibility" "visibility" NOT NULL DEFAULT 'hidden',
    "archived_at" TIMESTAMPTZ(6),
    "data_source_urls" TEXT[],
    "last_verified_on" DATE,
    "verified_by" TEXT,
    "admin_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "universities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "university_translations" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "overview_short" TEXT,
    "about" TEXT,
    "highlights" TEXT[],
    "facilities" TEXT[],
    "admission_process" TEXT,
    "other_rankings" TEXT,
    "seo_title" TEXT,
    "seo_description" TEXT,
    "translation_status" "translation_status" NOT NULL DEFAULT 'reviewed',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "university_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "university_courses" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "specialisation" TEXT NOT NULL DEFAULT '',
    "duration_years" DECIMAL(3,1) NOT NULL,
    "mode" "study_mode" NOT NULL DEFAULT 'full_time',
    "total_fee" INTEGER NOT NULL,
    "fee_per_year" INTEGER,
    "min_percent_general" DECIMAL(5,2),
    "min_percent_reserved" DECIMAL(5,2),
    "required_subjects" TEXT,
    "direct_admission" "direct_admission" NOT NULL DEFAULT 'no',
    "seats" INTEGER,
    "application_fee" INTEGER,
    "admission_status" "admission_status",
    "application_last_date" DATE,
    "placement_percent" DECIMAL(5,2),
    "average_package_lpa" DECIMAL(6,2),
    "is_popular" BOOLEAN NOT NULL DEFAULT false,
    "visibility" "visibility" NOT NULL DEFAULT 'hidden',
    "archived_at" TIMESTAMPTZ(6),
    "data_source_url" TEXT,
    "last_verified_on" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "university_courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "university_course_translations" (
    "id" UUID NOT NULL,
    "university_course_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "eligibility_text" TEXT,
    "fee_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "university_course_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "university_course_exams" (
    "university_course_id" UUID NOT NULL,
    "entrance_exam_id" UUID NOT NULL,

    CONSTRAINT "university_course_exams_pkey" PRIMARY KEY ("university_course_id","entrance_exam_id")
);

-- CreateTable
CREATE TABLE "important_dates" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "university_course_id" UUID,
    "event" "date_event" NOT NULL,
    "date" DATE NOT NULL,
    "is_tentative" BOOLEAN NOT NULL DEFAULT false,
    "source_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "important_dates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "important_date_translations" (
    "id" UUID NOT NULL,
    "important_date_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "notes" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "important_date_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scholarships" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "source_url" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholarships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scholarship_translations" (
    "id" UUID NOT NULL,
    "scholarship_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "criteria" TEXT NOT NULL,
    "benefit" TEXT NOT NULL,
    "applicable_courses" TEXT,
    "how_to_apply" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholarship_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faqs" (
    "id" UUID NOT NULL,
    "university_id" UUID,
    "course_id" UUID,
    "landing_page_id" UUID,
    "is_homepage" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "visibility" "visibility" NOT NULL DEFAULT 'live',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "faqs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faq_translations" (
    "id" UUID NOT NULL,
    "faq_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "faq_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media" (
    "id" UUID NOT NULL,
    "kind" "media_kind" NOT NULL,
    "file_path" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "variants" JSONB,
    "alt_i18n" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "university_images" (
    "university_id" UUID NOT NULL,
    "media_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "university_images_pkey" PRIMARY KEY ("university_id","media_id")
);

-- CreateTable
CREATE TABLE "pages" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "page_type" NOT NULL,
    "visibility" "visibility" NOT NULL DEFAULT 'hidden',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_translations" (
    "id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "seo_title" TEXT,
    "seo_description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homepage_sections" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "settings" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homepage_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homepage_section_translations" (
    "id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "content" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homepage_section_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "testimonials" (
    "id" UUID NOT NULL,
    "student_name" TEXT NOT NULL,
    "course" TEXT,
    "university_id" UUID,
    "photo_media_id" UUID,
    "rating" SMALLINT,
    "consent_on_file" BOOLEAN NOT NULL DEFAULT false,
    "visibility" "visibility" NOT NULL DEFAULT 'hidden',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "testimonials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "testimonial_translations" (
    "id" UUID NOT NULL,
    "testimonial_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "quote" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "testimonial_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "landing_pages" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "template" TEXT NOT NULL DEFAULT 'standard',
    "linked_course_id" UUID,
    "linked_university_id" UUID,
    "visibility" "visibility" NOT NULL DEFAULT 'hidden',
    "is_indexable" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "landing_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "landing_page_translations" (
    "id" UUID NOT NULL,
    "landing_page_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "headline" TEXT NOT NULL,
    "subheadline" TEXT,
    "body" JSONB,
    "form_title" TEXT,
    "seo_title" TEXT,
    "seo_description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "landing_page_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "tier" "plan_tier" NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "includes_dedicated_mentor" BOOLEAN NOT NULL DEFAULT false,
    "is_most_popular" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "visibility" "visibility" NOT NULL DEFAULT 'hidden',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_translations" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "locale" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT,
    "features" TEXT[],
    "terms_text" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_translations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "menus_key_key" ON "menus"("key");

-- CreateIndex
CREATE INDEX "menu_items_menu_id_sort_order_idx" ON "menu_items"("menu_id", "sort_order");

-- CreateIndex
CREATE INDEX "menu_item_translations_locale_idx" ON "menu_item_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "menu_item_translations_menu_item_id_locale_key" ON "menu_item_translations"("menu_item_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "slug_redirects_from_path_key" ON "slug_redirects"("from_path");

-- CreateIndex
CREATE UNIQUE INDEX "states_slug_key" ON "states"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "cities_slug_key" ON "cities"("slug");

-- CreateIndex
CREATE INDEX "cities_state_id_idx" ON "cities"("state_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_categories_slug_key" ON "course_categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "courses_slug_key" ON "courses"("slug");

-- CreateIndex
CREATE INDEX "courses_category_id_sort_order_idx" ON "courses"("category_id", "sort_order");

-- CreateIndex
CREATE INDEX "course_translations_locale_idx" ON "course_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "course_translations_course_id_locale_key" ON "course_translations"("course_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "entrance_exams_slug_key" ON "entrance_exams"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "universities_slug_key" ON "universities"("slug");

-- CreateIndex
CREATE INDEX "universities_visibility_state_id_city_id_idx" ON "universities"("visibility", "state_id", "city_id");

-- CreateIndex
CREATE INDEX "universities_type_idx" ON "universities"("type");

-- CreateIndex
CREATE INDEX "universities_show_on_homepage_homepage_sort_idx" ON "universities"("show_on_homepage", "homepage_sort");

-- CreateIndex
CREATE INDEX "university_translations_locale_idx" ON "university_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "university_translations_university_id_locale_key" ON "university_translations"("university_id", "locale");

-- CreateIndex
CREATE INDEX "university_courses_course_id_visibility_total_fee_min_perce_idx" ON "university_courses"("course_id", "visibility", "total_fee", "min_percent_general");

-- CreateIndex
CREATE UNIQUE INDEX "university_courses_university_id_course_id_specialisation_key" ON "university_courses"("university_id", "course_id", "specialisation");

-- CreateIndex
CREATE INDEX "university_course_translations_locale_idx" ON "university_course_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "university_course_translations_university_course_id_locale_key" ON "university_course_translations"("university_course_id", "locale");

-- CreateIndex
CREATE INDEX "university_course_exams_entrance_exam_id_idx" ON "university_course_exams"("entrance_exam_id");

-- CreateIndex
CREATE INDEX "important_dates_university_id_date_idx" ON "important_dates"("university_id", "date");

-- CreateIndex
CREATE INDEX "important_date_translations_locale_idx" ON "important_date_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "important_date_translations_important_date_id_locale_key" ON "important_date_translations"("important_date_id", "locale");

-- CreateIndex
CREATE INDEX "scholarships_university_id_sort_order_idx" ON "scholarships"("university_id", "sort_order");

-- CreateIndex
CREATE INDEX "scholarship_translations_locale_idx" ON "scholarship_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "scholarship_translations_scholarship_id_locale_key" ON "scholarship_translations"("scholarship_id", "locale");

-- CreateIndex
CREATE INDEX "faqs_university_id_sort_order_idx" ON "faqs"("university_id", "sort_order");

-- CreateIndex
CREATE INDEX "faqs_course_id_sort_order_idx" ON "faqs"("course_id", "sort_order");

-- CreateIndex
CREATE INDEX "faqs_landing_page_id_sort_order_idx" ON "faqs"("landing_page_id", "sort_order");

-- CreateIndex
CREATE INDEX "faq_translations_locale_idx" ON "faq_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "faq_translations_faq_id_locale_key" ON "faq_translations"("faq_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "pages_slug_key" ON "pages"("slug");

-- CreateIndex
CREATE INDEX "page_translations_locale_idx" ON "page_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "page_translations_page_id_locale_key" ON "page_translations"("page_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "homepage_sections_key_key" ON "homepage_sections"("key");

-- CreateIndex
CREATE INDEX "homepage_section_translations_locale_idx" ON "homepage_section_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "homepage_section_translations_section_id_locale_key" ON "homepage_section_translations"("section_id", "locale");

-- CreateIndex
CREATE INDEX "testimonial_translations_locale_idx" ON "testimonial_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "testimonial_translations_testimonial_id_locale_key" ON "testimonial_translations"("testimonial_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "landing_pages_slug_key" ON "landing_pages"("slug");

-- CreateIndex
CREATE INDEX "landing_page_translations_locale_idx" ON "landing_page_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "landing_page_translations_landing_page_id_locale_key" ON "landing_page_translations"("landing_page_id", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "plans_slug_key" ON "plans"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "plans_tier_key" ON "plans"("tier");

-- CreateIndex
CREATE INDEX "plan_translations_locale_idx" ON "plan_translations"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "plan_translations_plan_id_locale_key" ON "plan_translations"("plan_id", "locale");

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menus"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "pages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_translations" ADD CONSTRAINT "menu_item_translations_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_translations" ADD CONSTRAINT "menu_item_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cities" ADD CONSTRAINT "cities_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "states"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "course_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_translations" ADD CONSTRAINT "course_translations_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_translations" ADD CONSTRAINT "course_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "universities" ADD CONSTRAINT "universities_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "states"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "universities" ADD CONSTRAINT "universities_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "universities" ADD CONSTRAINT "universities_logo_media_id_fkey" FOREIGN KEY ("logo_media_id") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_translations" ADD CONSTRAINT "university_translations_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_translations" ADD CONSTRAINT "university_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_courses" ADD CONSTRAINT "university_courses_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_courses" ADD CONSTRAINT "university_courses_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_course_translations" ADD CONSTRAINT "university_course_translations_university_course_id_fkey" FOREIGN KEY ("university_course_id") REFERENCES "university_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_course_translations" ADD CONSTRAINT "university_course_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_course_exams" ADD CONSTRAINT "university_course_exams_university_course_id_fkey" FOREIGN KEY ("university_course_id") REFERENCES "university_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_course_exams" ADD CONSTRAINT "university_course_exams_entrance_exam_id_fkey" FOREIGN KEY ("entrance_exam_id") REFERENCES "entrance_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "important_dates" ADD CONSTRAINT "important_dates_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "important_dates" ADD CONSTRAINT "important_dates_university_course_id_fkey" FOREIGN KEY ("university_course_id") REFERENCES "university_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "important_date_translations" ADD CONSTRAINT "important_date_translations_important_date_id_fkey" FOREIGN KEY ("important_date_id") REFERENCES "important_dates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "important_date_translations" ADD CONSTRAINT "important_date_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarships" ADD CONSTRAINT "scholarships_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarship_translations" ADD CONSTRAINT "scholarship_translations_scholarship_id_fkey" FOREIGN KEY ("scholarship_id") REFERENCES "scholarships"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarship_translations" ADD CONSTRAINT "scholarship_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faqs" ADD CONSTRAINT "faqs_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faqs" ADD CONSTRAINT "faqs_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faqs" ADD CONSTRAINT "faqs_landing_page_id_fkey" FOREIGN KEY ("landing_page_id") REFERENCES "landing_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faq_translations" ADD CONSTRAINT "faq_translations_faq_id_fkey" FOREIGN KEY ("faq_id") REFERENCES "faqs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faq_translations" ADD CONSTRAINT "faq_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_images" ADD CONSTRAINT "university_images_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "university_images" ADD CONSTRAINT "university_images_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_translations" ADD CONSTRAINT "page_translations_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_translations" ADD CONSTRAINT "page_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homepage_section_translations" ADD CONSTRAINT "homepage_section_translations_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "homepage_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homepage_section_translations" ADD CONSTRAINT "homepage_section_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_photo_media_id_fkey" FOREIGN KEY ("photo_media_id") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "testimonial_translations" ADD CONSTRAINT "testimonial_translations_testimonial_id_fkey" FOREIGN KEY ("testimonial_id") REFERENCES "testimonials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "testimonial_translations" ADD CONSTRAINT "testimonial_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landing_pages" ADD CONSTRAINT "landing_pages_linked_course_id_fkey" FOREIGN KEY ("linked_course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landing_pages" ADD CONSTRAINT "landing_pages_linked_university_id_fkey" FOREIGN KEY ("linked_university_id") REFERENCES "universities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landing_page_translations" ADD CONSTRAINT "landing_page_translations_landing_page_id_fkey" FOREIGN KEY ("landing_page_id") REFERENCES "landing_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landing_page_translations" ADD CONSTRAINT "landing_page_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_translations" ADD CONSTRAINT "plan_translations_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_translations" ADD CONSTRAINT "plan_translations_locale_fkey" FOREIGN KEY ("locale") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;


-- =============================================================================
-- Rules the database enforces itself (docs/04-database-design.md section 4).
-- Written by hand: Prisma's schema language can't express CHECK constraints.
-- Prisma Migrate leaves CHECK constraints alone, so later migrations keep them.
-- =============================================================================

-- Only English can be the default language (code is the primary key, so at most one default).
ALTER TABLE "languages"
  ADD CONSTRAINT "languages_only_english_default" CHECK (NOT "is_default" OR "code" = 'en'),
  ADD CONSTRAINT "languages_code_format" CHECK ("code" ~ '^[a-z]{2,3}$');

-- URL slugs: lowercase letters, digits and single hyphens (same rule as src/lib/slug.ts).
ALTER TABLE "states"            ADD CONSTRAINT "states_slug_format"            CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "cities"            ADD CONSTRAINT "cities_slug_format"            CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "course_categories" ADD CONSTRAINT "course_categories_slug_format" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "courses"           ADD CONSTRAINT "courses_slug_format"           CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "entrance_exams"    ADD CONSTRAINT "entrance_exams_slug_format"    CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "universities"      ADD CONSTRAINT "universities_slug_format"      CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "pages"             ADD CONSTRAINT "pages_slug_format"             CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "landing_pages"     ADD CONSTRAINT "landing_pages_slug_format"     CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
ALTER TABLE "plans"             ADD CONSTRAINT "plans_slug_format"             CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Universities
ALTER TABLE "universities"
  -- "Without Donation" / direct-admission claims need proof (PLAN-03)
  ADD CONSTRAINT "universities_claim_needs_proof" CHECK (NOT "without_donation_claim" OR "claim_proof_url" IS NOT NULL),
  ADD CONSTRAINT "universities_established_year_range" CHECK ("established_year" IS NULL OR "established_year" BETWEEN 1800 AND 2100),
  ADD CONSTRAINT "universities_pincode_format" CHECK ("pincode" IS NULL OR "pincode" ~ '^[1-9][0-9]{5}$'),
  ADD CONSTRAINT "universities_nirf_rank_positive" CHECK ("nirf_rank" IS NULL OR "nirf_rank" > 0),
  ADD CONSTRAINT "universities_campus_acres_non_negative" CHECK ("campus_acres" IS NULL OR "campus_acres" >= 0),
  ADD CONSTRAINT "universities_hostel_fees_valid" CHECK (
    ("hostel_fee_min" IS NULL OR "hostel_fee_min" >= 0)
    AND ("hostel_fee_max" IS NULL OR "hostel_fee_max" >= 0)
    AND ("hostel_fee_min" IS NULL OR "hostel_fee_max" IS NULL OR "hostel_fee_min" <= "hostel_fee_max")
  ),
  ADD CONSTRAINT "universities_placement_percent_range" CHECK ("placement_percent" IS NULL OR "placement_percent" BETWEEN 0 AND 100),
  ADD CONSTRAINT "universities_packages_non_negative" CHECK (
    COALESCE("highest_package_lpa", 0) >= 0 AND COALESCE("average_package_lpa", 0) >= 0 AND COALESCE("median_package_lpa", 0) >= 0
  );

-- University courses
ALTER TABLE "university_courses"
  ADD CONSTRAINT "university_courses_fees_non_negative" CHECK (
    "total_fee" >= 0 AND ("fee_per_year" IS NULL OR "fee_per_year" >= 0) AND ("application_fee" IS NULL OR "application_fee" >= 0)
  ),
  ADD CONSTRAINT "university_courses_duration_positive" CHECK ("duration_years" > 0),
  ADD CONSTRAINT "university_courses_percent_range" CHECK (
    ("min_percent_general" IS NULL OR "min_percent_general" BETWEEN 0 AND 100)
    AND ("min_percent_reserved" IS NULL OR "min_percent_reserved" BETWEEN 0 AND 100)
    AND ("placement_percent" IS NULL OR "placement_percent" BETWEEN 0 AND 100)
  ),
  ADD CONSTRAINT "university_courses_seats_non_negative" CHECK ("seats" IS NULL OR "seats" >= 0),
  ADD CONSTRAINT "university_courses_package_non_negative" CHECK ("average_package_lpa" IS NULL OR "average_package_lpa" >= 0);

ALTER TABLE "courses"
  ADD CONSTRAINT "courses_typical_duration_positive" CHECK ("typical_duration_years" IS NULL OR "typical_duration_years" > 0);

-- An FAQ belongs to exactly one owner: a university, a course, a landing page or the homepage.
ALTER TABLE "faqs" ADD CONSTRAINT "faqs_exactly_one_owner" CHECK (
  ("university_id" IS NOT NULL)::int + ("course_id" IS NOT NULL)::int
  + ("landing_page_id" IS NOT NULL)::int + "is_homepage"::int = 1
);

-- A menu item links to a URL or a page, never both (a parent heading may have neither).
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_not_url_and_page" CHECK ("url" IS NULL OR "page_id" IS NULL);

ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_rating_range" CHECK ("rating" IS NULL OR "rating" BETWEEN 1 AND 5);
ALTER TABLE "plans"        ADD CONSTRAINT "plans_price_non_negative"  CHECK ("price_paise" >= 0);
ALTER TABLE "media"        ADD CONSTRAINT "media_size_non_negative"   CHECK ("size_bytes" >= 0);