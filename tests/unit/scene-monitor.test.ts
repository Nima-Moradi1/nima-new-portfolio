import { describe, expect, it } from "vitest";
import { DESK, MONITOR } from "@/components/three/scene/layout";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CODE_HEIGHT,
  CODE_LEFT,
  CODE_RIGHT_PADDING,
  CODE_TOP,
  FADE_STEPS,
  LINE_HEIGHT,
  STATUS_HEIGHT,
  fadeStep,
  fitFontSize,
  planRepaint,
  rowTop,
  scrollPixels,
  visibleRows,
  type EditorSnapshot,
} from "@/components/three/scene/monitor/editor-layout";
import {
  highlightCode,
  highlightedSnippet,
  tokenizeLine,
} from "@/components/three/scene/monitor/highlight";
import {
  EDGE_THICKNESS,
  OUTER_HEIGHT,
  OUTER_WIDTH,
  standMount,
} from "@/components/three/scene/monitor/monitor-geometry";
import { MAX_COLUMNS, SNIPPETS, VISIBLE_LINES } from "@/components/three/scene/snippets";

const snapshot = (overrides: Partial<EditorSnapshot> = {}): EditorSnapshot => ({
  revision: 10,
  snippetIndex: 0,
  cursorRow: 4,
  scrollPx: 0,
  fade: 0,
  dark: true,
  family: "monospace",
  ...overrides,
});

describe("editor layout", () => {
  it("matches the 16:10 screen and fills it without overlap", () => {
    expect(CANVAS_WIDTH / CANVAS_HEIGHT).toBeCloseTo(
      MONITOR.screenSize[0] / MONITOR.screenSize[1],
      3,
    );
    expect(CODE_TOP + CODE_HEIGHT + STATUS_HEIGHT).toBe(CANVAS_HEIGHT);
    expect(LINE_HEIGHT * VISIBLE_LINES).toBeLessThanOrEqual(CODE_HEIGHT);
  });

  it("never clips the longest line, whatever face the browser falls back to", () => {
    // Advance per pixel of font size: narrow, typical and wide monospace faces.
    for (const advance of [0.5, 0.6, 0.62, 0.7]) {
      const size = fitFontSize(advance);
      const widest = MAX_COLUMNS * advance * size;
      expect(CODE_LEFT + widest).toBeLessThanOrEqual(CANVAS_WIDTH - CODE_RIGHT_PADDING);
      expect(size).toBeLessThan(LINE_HEIGHT);
    }
    // Few, large lines: the type is at least a sixteenth of the screen height.
    expect(fitFontSize(0.6)).toBeGreaterThanOrEqual(CANVAS_HEIGHT / 16);
  });

  it("shows exactly the visible window of rows and scrolls in whole pixels", () => {
    // The full window, plus at most the sliver of one more row below it.
    expect(visibleRows(0)[0]).toBe(0);
    expect(visibleRows(0)[1]).toBeGreaterThanOrEqual(VISIBLE_LINES - 1);
    expect(visibleRows(0)[1]).toBeLessThanOrEqual(VISIBLE_LINES);
    expect(rowTop(0, 0)).toBeGreaterThanOrEqual(CODE_TOP);
    expect(rowTop(VISIBLE_LINES - 1, 0) + LINE_HEIGHT).toBeLessThanOrEqual(CODE_TOP + CODE_HEIGHT);
    expect(scrollPixels(3)).toBe(3 * LINE_HEIGHT);
    expect(Number.isInteger(scrollPixels(2.37))).toBe(true);
    const [first, last] = visibleRows(scrollPixels(2.5));
    expect(first).toBe(2);
    expect(last).toBeGreaterThanOrEqual(2 + VISIBLE_LINES - 1);
  });

  it("repaints only the rows a keystroke touched", () => {
    expect(planRepaint(null, snapshot()).kind).toBe("full");
    expect(planRepaint(snapshot(), snapshot()).kind).toBe("none");
    const sameRow = planRepaint(snapshot(), snapshot({ revision: 11 }));
    expect(sameRow).toMatchObject({ kind: "rows", from: 4, to: 4 });
    const newLine = planRepaint(snapshot(), snapshot({ revision: 11, cursorRow: 5 }));
    expect(newLine).toMatchObject({ kind: "rows", from: 4, to: 5 });
  });

  it("repaints everything when the whole picture changes", () => {
    for (const change of [
      { snippetIndex: 1 },
      { scrollPx: 12 },
      { fade: 3 },
      { dark: false },
      { family: "Geist Mono, monospace" },
    ] satisfies Partial<EditorSnapshot>[]) {
      expect(planRepaint(snapshot(), snapshot(change)).kind, JSON.stringify(change)).toBe("full");
    }
  });

  it("clears the finished file during the transition only", () => {
    expect(fadeStep("typing", 0.9)).toBe(0);
    expect(fadeStep("hold", 0.9)).toBe(0);
    expect(fadeStep("transition", 0)).toBe(0);
    expect(fadeStep("transition", 1)).toBe(FADE_STEPS);
  });
});

describe("syntax highlighting", () => {
  const kinds = (line: string) => tokenizeLine(line).map((token) => [token.text, token.kind]);

  it("classifies keywords, calls, types, numbers, strings and comments", () => {
    expect(kinds("const CAP = 30_000;")).toEqual([
      ["const", "keyword"],
      ["CAP", "type"],
      ["=", "punctuation"],
      ["30_000", "number"],
      [";", "punctuation"],
    ]);
    expect(kinds("export function useChannel<T>(")).toContainEqual(["useChannel", "function"]);
    expect(kinds("  url: string,")).toContainEqual(["string", "type"]);
    expect(kinds("// Full jitter: no reconnect storms.")).toEqual([
      ["// Full jitter: no reconnect storms.", "comment"],
    ]);
    expect(kinds('      method: "POST",')).toContainEqual(['"POST"', "string"]);
    expect(kinds("    await renew();")).toContainEqual(["renew", "function"]);
  });

  it("highlights code inside template holes and keeps the string around them", () => {
    const tokens = kinds("  useChannel(`/match/${id}`, apply);");
    expect(tokens).toContainEqual(["`/match/", "string"]);
    expect(tokens).toContainEqual(["id", "plain"]);
    expect(tokens).toContainEqual(["`", "string"]);
  });

  it("covers every non-space character of every snippet exactly once", () => {
    SNIPPETS.forEach((snippet, index) => {
      const { lines, tokens } = highlightedSnippet(index);
      expect(lines.join("\n")).toBe(snippet.code);
      lines.forEach((line, row) => {
        let rebuilt = " ".repeat(line.length).split("");
        let cursor = 0;
        for (const token of tokens[row]!) {
          expect(token.start).toBeGreaterThanOrEqual(cursor);
          expect(line.slice(token.start, token.end)).toBe(token.text);
          rebuilt = rebuilt.map((char, column) =>
            column >= token.start && column < token.end ? line[column]! : char,
          );
          cursor = token.end;
        }
        expect(rebuilt.join(""), `${snippet.file}:${row + 1}`).toBe(line);
      });
    });
  });

  it("is stateless per line, so the snippets must not need block state", () => {
    for (const snippet of SNIPPETS) {
      expect(snippet.code).not.toMatch(/\/\*/);
      for (const line of snippet.code.split("\n")) {
        const ticks = line.split("`").length - 1;
        expect(ticks % 2, `${snippet.file}: ${line}`).toBe(0);
      }
    }
    expect(highlightCode("a\nb").lines).toEqual(["a", "b"]);
  });
});

describe("monitor geometry", () => {
  it("is a slim panel a bezel wider than the screen", () => {
    expect(OUTER_WIDTH).toBeCloseTo(MONITOR.screenSize[0] + MONITOR.bezel * 2, 6);
    expect(OUTER_HEIGHT).toBeCloseTo(MONITOR.screenSize[1] + MONITOR.bezel * 2, 6);
    expect(EDGE_THICKNESS).toBeLessThan(MONITOR.depth);
    expect(EDGE_THICKNESS).toBeLessThanOrEqual(0.012);
  });

  it("hangs the panel on a hinge behind the screen, over the foot, clear of the desk", () => {
    const [x, y, z] = standMount();
    // Centred on the foot, between the desk and the centre of the screen.
    expect(Math.abs(x)).toBeLessThan(0.02);
    expect(y).toBeGreaterThan(0.2);
    expect(y).toBeLessThan(MONITOR.screenCenter[1] - DESK.surfaceY);
    // Behind the glass: the screen plane is further from the foot than the hinge.
    const dx = MONITOR.screenCenter[0] - MONITOR.standBase[0];
    const dz = MONITOR.screenCenter[2] - MONITOR.standBase[2];
    const screenPlane = dx * Math.sin(MONITOR.yaw) + dz * Math.cos(MONITOR.yaw);
    expect(z).toBeLessThan(screenPlane - MONITOR.depth * 0.5);
    // The lower edge of the panel clears the desk.
    const lowerEdge =
      MONITOR.screenCenter[1] - (OUTER_HEIGHT / 2) * Math.cos(MONITOR.tilt);
    expect(lowerEdge).toBeGreaterThan(DESK.surfaceY + 0.05);
  });
});
