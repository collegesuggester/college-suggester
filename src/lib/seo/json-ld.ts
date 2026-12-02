/**
 * schema.org structured data (NFR-02). Pure builders, unit-tested; the page
 * puts the result in a <script type="application/ld+json"> through
 * components/seo/json-ld.tsx, which escapes it.
 *
 * Only facts the page already shows are described, and a property with no
 * value is left out, never guessed.
 */

type Json = Record<string, unknown>;

/** Removes empty values, so nothing is claimed that we don't know. */
function clean(value: Json): Json {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([, item]) =>
        item !== null &&
        item !== undefined &&
        item !== "" &&
        !(Array.isArray(item) && item.length === 0),
    ),
  );
}

export function organizationLd(input: {
  name: string;
  url: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  /** Absolute URL of the logo (Google: 112x112 px at least). */
  logoUrl?: string | null;
  alternateNames?: readonly string[];
}): Json {
  return clean({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: input.name,
    alternateName: input.alternateNames ? [...input.alternateNames] : null,
    url: input.url,
    logo: input.logoUrl,
    email: input.email,
    telephone: input.phone ? `+${input.phone.replace(/^\+/, "")}` : null,
    address: input.address
      ? {
          "@type": "PostalAddress",
          streetAddress: input.address,
          addressCountry: "IN",
        }
      : null,
  });
}

/**
 * The site's name for search results (Google's "site name"): the name, and
 * the other ways people write it, on the homepage.
 */
export function websiteLd(input: {
  name: string;
  url: string;
  alternateNames?: readonly string[];
}): Json {
  return clean({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: input.name,
    alternateName: input.alternateNames ? [...input.alternateNames] : null,
    url: input.url,
  });
}

export function universityLd(input: {
  name: string;
  url: string;
  websiteUrl: string;
  city: string;
  state: string;
  address: string | null;
  description: string | null;
  logoUrl: string | null;
  foundingYear: number | null;
}): Json {
  return clean({
    "@context": "https://schema.org",
    "@type": "CollegeOrUniversity",
    name: input.name,
    url: input.url,
    sameAs: [input.websiteUrl],
    description: input.description,
    logo: input.logoUrl,
    foundingDate: input.foundingYear ? String(input.foundingYear) : null,
    address: clean({
      "@type": "PostalAddress",
      streetAddress: input.address,
      addressLocality: input.city,
      addressRegion: input.state,
      addressCountry: "IN",
    }),
  });
}

/** A blog article (BLOG-03): what Google shows as an article result. */
export function articleLd(input: {
  headline: string;
  url: string;
  description: string;
  imageUrl: string | null;
  datePublished: Date;
  dateModified: Date;
  authorName: string;
  publisherName: string;
}): Json {
  return clean({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.headline,
    mainEntityOfPage: input.url,
    description: input.description,
    image: input.imageUrl ? [input.imageUrl] : null,
    datePublished: input.datePublished.toISOString(),
    dateModified: input.dateModified.toISOString(),
    author: { "@type": "Organization", name: input.authorName },
    publisher: { "@type": "Organization", name: input.publisherName },
  });
}

export function breadcrumbLd(items: { name: string; url: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function faqLd(
  items: { question: string; answer: string }[],
): Json | null {
  if (items.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

/**
 * JSON for inside a <script> tag: "<" is escaped so text such as
 * "</script><script>…" in a university's name can never close the tag.
 */
// Built from character codes so no escape sequence is needed in the source.
const BACKSLASH = String.fromCharCode(92);
const LESS_THAN = new RegExp(String.fromCharCode(60), "g");
const LINE_SEPARATOR = new RegExp(String.fromCharCode(0x2028), "g");
const PARAGRAPH_SEPARATOR = new RegExp(String.fromCharCode(0x2029), "g");

export function jsonLdString(value: Json): string {
  return JSON.stringify(value)
    .replace(LESS_THAN, BACKSLASH + "u003c")
    .replace(LINE_SEPARATOR, BACKSLASH + "u2028")
    .replace(PARAGRAPH_SEPARATOR, BACKSLASH + "u2029");
}
