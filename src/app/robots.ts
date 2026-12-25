import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/urls";

/**
 * Search and AI crawlers that are welcome by name. The wildcard rule already
 * allows them; naming them answers the operators that look for an explicit
 * rule before they crawl, cite or train.
 */
export const namedCrawlers = [
  "Googlebot",
  "Bingbot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
] as const;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: [...namedCrawlers], allow: "/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
