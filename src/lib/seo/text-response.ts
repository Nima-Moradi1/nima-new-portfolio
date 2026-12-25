/**
 * Response of a generated text file (llms.txt, its full version and the
 * Markdown mirrors). The files are public and versioned by deploy, so they
 * are cached for an hour and refreshed in the background; `nosniff` comes
 * from the site-wide headers.
 *
 * `canonicalUrl` names the page a file repeats. Search engines then rank the
 * page instead of the text copy, while crawlers and assistants can still read
 * and cite the file (a noindex header would hide it from index-based
 * assistants as well).
 */
export function textResponse(
  body: string,
  type: "text/plain" | "text/markdown",
  canonicalUrl?: string,
): Response {
  return new Response(body, {
    headers: {
      "Content-Type": `${type}; charset=utf-8`,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      ...(canonicalUrl ? { Link: `<${canonicalUrl}>; rel="canonical"` } : {}),
    },
  });
}
