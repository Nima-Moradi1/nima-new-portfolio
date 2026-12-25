/**
 * Response of a generated text file (llms.txt, its full version and the
 * Markdown mirrors). The files are public and versioned by deploy, so they
 * are cached for an hour and refreshed in the background; `nosniff` comes
 * from the site-wide headers.
 */
export function textResponse(
  body: string,
  type: "text/plain" | "text/markdown",
): Response {
  return new Response(body, {
    headers: {
      "Content-Type": `${type}; charset=utf-8`,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      // Assistants may quote the file, search engines should rank the pages.
      "X-Robots-Tag": "noindex, follow",
    },
  });
}
