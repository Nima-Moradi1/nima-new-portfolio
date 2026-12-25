import { describe, expect, it } from "vitest";
import { strokeForChar } from "@/components/three/scene/key-layout";
import {
  MAX_COLUMNS,
  MEASURED_MAX_COLUMNS,
  MEASURED_MAX_LINES,
  SNIPPETS,
  VISIBLE_LINES,
  countLines,
  measureColumns,
} from "@/components/three/scene/snippets";

describe("monitor snippets", () => {
  it("ships at least three snippets with unique ids and files", () => {
    expect(SNIPPETS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(SNIPPETS.map((snippet) => snippet.id)).size).toBe(SNIPPETS.length);
    expect(new Set(SNIPPETS.map((snippet) => snippet.file)).size).toBe(
      SNIPPETS.length,
    );
    for (const snippet of SNIPPETS) {
      expect(snippet.file.endsWith(`.${snippet.language}`)).toBe(true);
    }
  });

  it("never clips a line: every line fits the measured column limit", () => {
    for (const snippet of SNIPPETS) {
      for (const line of snippet.code.split("\n")) {
        expect(line.length, `${snippet.file}: "${line}"`).toBeLessThanOrEqual(
          MAX_COLUMNS,
        );
      }
    }
    expect(MEASURED_MAX_COLUMNS).toBeLessThanOrEqual(MAX_COLUMNS);
    expect(MEASURED_MAX_COLUMNS).toBe(
      Math.max(...SNIPPETS.map((snippet) => measureColumns(snippet.code))),
    );
  });

  it("is long enough to scroll and short enough to finish", () => {
    for (const snippet of SNIPPETS) {
      const lines = countLines(snippet.code);
      expect(lines).toBeGreaterThan(VISIBLE_LINES);
      expect(lines).toBeLessThanOrEqual(26);
    }
    expect(MEASURED_MAX_LINES).toBe(
      Math.max(...SNIPPETS.map((snippet) => countLines(snippet.code))),
    );
  });

  it("uses only characters the keyboard can type", () => {
    for (const snippet of SNIPPETS) {
      for (const char of snippet.code) {
        expect(strokeForChar(char), `${snippet.file}: "${char}"`).toBeDefined();
      }
    }
  });

  it("is authored cleanly: no tabs, trailing spaces or trailing newline", () => {
    for (const snippet of SNIPPETS) {
      expect(snippet.code).not.toMatch(/\t/);
      expect(snippet.code).not.toMatch(/ +$/m);
      expect(snippet.code.endsWith("\n")).toBe(false);
      expect(snippet.code).not.toMatch(/[\u2014\u2013]/);
    }
  });
});
