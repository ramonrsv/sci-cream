import type { JsonLdObject } from "@/lib/structured-data";

/**
 * Structured data as a JSON-LD script. `<` is escaped, so no string in the data can close the
 * script tag early.
 */
export function JsonLd({ data }: { data: JsonLdObject }) {
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
