import { serializeJsonLd, type JsonLdGraph } from "@/lib/seo/json-ld";

/**
 * The single structured-data block of a page. Every page passes one `@graph`
 * here; `serializeJsonLd` escapes `<`, `>` and `&`, so no catalog string can
 * close the script element or open a new one.
 */
export function JsonLd({ graph }: { graph: JsonLdGraph }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }}
    />
  );
}
