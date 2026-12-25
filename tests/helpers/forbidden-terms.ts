import { createHash } from "node:crypto";

/**
 * What must never reach a page, a JSON-LD graph or an llms file. The SEO
 * tests run every generated output through both checks below.
 */
export const forbiddenTerms: readonly RegExp[] = [
  // The phone number lives in the résumé PDF only: no international or
  // national mobile number, no tel: link, no Telegram handle.
  /\+\d{2}[\d\s-]{8,}/,
  /\b09\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/,
  /\btel:/i,
  /t\.me\//i,
  /\btelephone\b/i,
  // Projects that were removed from the portfolio.
  /azita-mohajer/i,
  /tarabari/i,
  /xo-arena/i,
  /emerald-case/i,
  // A domain that does not exist (the Play app id "co.robook.app" is real),
  // and a claim the content brief rules out.
  /(?<!co\.)robook\.app/i,
  /\bopen[- ]source\b/i,
];

/**
 * Confidential internal product names. The names themselves must not sit in
 * a public repository either, so only truncated SHA-256 digests of their
 * lower-case forms are stored; a text is checked word by word and as pairs of
 * neighbouring words.
 */
const confidentialNameDigests = new Set([
  "03024acb2086a595",
  "b7b316dbab71081c",
  "8653d56cf0378fcc",
  "a16c20b78fbf445b",
]);

const digest = (value: string) =>
  createHash("sha256").update(value.normalize("NFKC")).digest("hex").slice(0, 16);

/** True when the text names a confidential product by its internal name. */
export function namesConfidentialProduct(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.some(
    (word, index) =>
      confidentialNameDigests.has(digest(word)) ||
      (index > 0 &&
        confidentialNameDigests.has(digest(`${words[index - 1]} ${word}`))),
  );
}

/** Every reason a published text is not allowed, as readable labels. */
export function publishingViolations(text: string): string[] {
  return [
    ...forbiddenTerms
      .filter((term) => term.test(text))
      .map((term) => `matches ${term}`),
    ...(namesConfidentialProduct(text) ? ["names a confidential product"] : []),
  ];
}
