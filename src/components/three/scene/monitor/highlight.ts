/**
 * A small TypeScript/TSX highlighter for the monitor.
 *
 * It tokenises one line at a time and is only as clever as the snippets
 * need: line comments, strings, template literals with `${}` holes, numbers,
 * keywords, types, calls and JSX. It keeps no state between lines, so block
 * comments and multi-line templates are out of scope (a unit test guards the
 * snippets against both).
 *
 * The editor highlights the FINISHED file once and reveals it as he types,
 * so a half-typed word already has its final colour and nothing flickers.
 */

import { SNIPPETS } from "../snippets";

export type TokenKind =
  | "plain"
  | "keyword"
  | "string"
  | "number"
  | "function"
  | "type"
  | "comment"
  | "punctuation";

export type Token = {
  /** Columns [start, end) of the line. */
  readonly start: number;
  readonly end: number;
  readonly kind: TokenKind;
  readonly text: string;
};

export type HighlightedSnippet = {
  readonly lines: readonly string[];
  /** Tokens of each line, left to right, without whitespace. */
  readonly tokens: readonly (readonly Token[])[];
};

const KEYWORDS = new Set([
  "as", "async", "await", "break", "case", "catch", "class", "const",
  "continue", "default", "else", "export", "extends", "finally", "for",
  "from", "function", "if", "import", "in", "interface", "let", "new", "of",
  "return", "switch", "throw", "try", "type", "typeof", "while",
]);
const LITERALS = new Set(["true", "false", "null", "undefined"]);
const PRIMITIVES = new Set([
  "any", "boolean", "never", "number", "object", "string", "unknown", "void",
]);

const WORD_START = /[A-Za-z_$#]/;
const WORD = /[\w$#]/;
const DIGIT = /[0-9]/;
/** `name(` or `name<T>(`: a call or a declaration. */
const CALL_AHEAD = /^\s*(<[^<>()=]*>)?\(/;
/** `name = (...) =>`: an arrow function being named. */
const ARROW_AHEAD = /^\s*=\s*(async\s*)?\([^=]*\)\s*=>/;

function classifyWord(word: string, line: string, start: number, end: number): TokenKind {
  const rest = line.slice(end);
  const isMember = line.slice(0, start).trimEnd().endsWith(".");
  if (isMember) return CALL_AHEAD.test(rest) ? "function" : "plain";
  if (KEYWORDS.has(word)) return "keyword";
  if (LITERALS.has(word)) return "number";
  if (PRIMITIVES.has(word)) return "type";
  if (/^[A-Z]/.test(word)) return "type";
  if (CALL_AHEAD.test(rest) || ARROW_AHEAD.test(rest)) return "function";
  // A JSX attribute: `turn={...}`.
  if (rest.startsWith("={")) return "function";
  return "plain";
}

function push(tokens: Token[], line: string, start: number, end: number, kind: TokenKind) {
  if (end <= start) return;
  const last = tokens[tokens.length - 1];
  // Runs of punctuation become one token: fewer canvas calls per repaint.
  if (kind === "punctuation" && last?.kind === kind && last.end === start) {
    tokens[tokens.length - 1] = { ...last, end, text: line.slice(last.start, end) };
    return;
  }
  tokens.push({ start, end, kind, text: line.slice(start, end) });
}

/** Index just past the closing quote of the string that opens at `start`. */
function stringEnd(line: string, start: number): number {
  const quote = line[start];
  for (let i = start + 1; i < line.length; i++) {
    if (line[i] === "\\") i += 1;
    else if (line[i] === quote) return i + 1;
  }
  return line.length;
}

function scan(line: string, from: number, to: number, tokens: Token[]) {
  let i = from;
  while (i < to) {
    const char = line[i]!;
    if (char === " ") {
      i += 1;
    } else if (char === "/" && line[i + 1] === "/") {
      push(tokens, line, i, to, "comment");
      i = to;
    } else if (char === '"' || char === "'") {
      const end = Math.min(to, stringEnd(line, i));
      push(tokens, line, i, end, "string");
      i = end;
    } else if (char === "`") {
      i = scanTemplate(line, i, to, tokens);
    } else if (DIGIT.test(char)) {
      let end = i + 1;
      while (end < to && /[0-9_.]/.test(line[end]!)) end += 1;
      push(tokens, line, i, end, "number");
      i = end;
    } else if (WORD_START.test(char)) {
      let end = i + 1;
      while (end < to && WORD.test(line[end]!)) end += 1;
      push(tokens, line, i, end, classifyWord(line.slice(i, end), line, i, end));
      i = end;
    } else {
      push(tokens, line, i, i + 1, "punctuation");
      i += 1;
    }
  }
}

/** A template literal: string parts, and code inside each `${ }` hole. */
function scanTemplate(line: string, start: number, to: number, tokens: Token[]): number {
  let partStart = start;
  let i = start + 1;
  while (i < to) {
    if (line[i] === "\\") {
      i += 2;
    } else if (line[i] === "`") {
      push(tokens, line, partStart, i + 1, "string");
      return i + 1;
    } else if (line[i] === "$" && line[i + 1] === "{") {
      const close = line.indexOf("}", i);
      const end = close < 0 || close >= to ? to : close;
      push(tokens, line, partStart, i, "string");
      push(tokens, line, i, i + 2, "punctuation");
      scan(line, i + 2, end, tokens);
      if (end < to) push(tokens, line, end, end + 1, "punctuation");
      i = Math.min(to, end + 1);
      partStart = i;
    } else {
      i += 1;
    }
  }
  push(tokens, line, partStart, to, "string");
  return to;
}

export function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  scan(line, 0, line.length, tokens);
  return tokens;
}

export function highlightCode(code: string): HighlightedSnippet {
  const lines = code.split("\n");
  return { lines, tokens: lines.map(tokenizeLine) };
}

const cache: (HighlightedSnippet | undefined)[] = [];

/** Highlighted lines of `SNIPPETS[index]`, computed once per page. */
export function highlightedSnippet(index: number): HighlightedSnippet {
  const snippet = SNIPPETS[index] ?? SNIPPETS[0]!;
  return (cache[index] ??= highlightCode(snippet.code));
}
