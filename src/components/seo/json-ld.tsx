import { jsonLdString } from "@/lib/seo/json-ld";

/** A schema.org block for search engines; the text is escaped (see jsonLdString). */
export function JsonLd({ data }: { data: Record<string, unknown> | null }) {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdString(data) }}
    />
  );
}
