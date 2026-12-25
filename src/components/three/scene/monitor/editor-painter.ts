/**
 * Paints the code editor into the monitor's canvas: a tab strip with the
 * three files, line numbers, highlighted code revealed up to the typing
 * cursor, and a status bar with the cursor position.
 *
 * Canvas text is the expensive part of the monitor, so a keystroke repaints
 * only the rows editor-layout.ts asks for. The caller uploads the texture
 * when `paint` returns true.
 */

import { PALETTES } from "../palette";
import { MEASURED_MAX_LINES, SNIPPETS } from "../snippets";
import type { TypingState } from "../typing-script";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CODE_HEIGHT,
  CODE_LEFT,
  CODE_TOP,
  FADE_STEPS,
  LINE_HEIGHT,
  STATUS_HEIGHT,
  TAB_HEIGHT,
  fadeStep,
  fitFontSize,
  planRepaint,
  rowTop,
  scrollPixels,
  visibleRows,
  type EditorSnapshot,
} from "./editor-layout";
import { highlightedSnippet, type TokenKind } from "./highlight";

type Colors = (typeof PALETTES)["dark"]["colors"];

export type EditorPainter = {
  /** Returns true when pixels changed and the texture needs an upload. */
  paint: (typing: TypingState, dark: boolean, family: string) => boolean;
};

const STATUS_TOP = CANVAS_HEIGHT - STATUS_HEIGHT;
const POSITION_RIGHT = CANVAS_WIDTH - 108;
const POSITION_WIDTH = 200;
const LINE_LABELS = Array.from({ length: MEASURED_MAX_LINES }, (_, row) =>
  String(row + 1),
);

function colorOf(kind: TokenKind, colors: Colors): string {
  switch (kind) {
    case "keyword":
      return colors.editorKeyword;
    case "string":
      return colors.editorString;
    case "function":
      return colors.editorFunction;
    case "number":
    case "type":
      return colors.editorNumber;
    case "comment":
      return colors.editorMuted;
    default:
      return colors.editorText;
  }
}

function emptySnapshot(): EditorSnapshot {
  return {
    revision: -1,
    snippetIndex: -1,
    cursorRow: 0,
    scrollPx: 0,
    fade: 0,
    dark: false,
    family: "",
  };
}

export function createEditorPainter(canvas: HTMLCanvasElement): EditorPainter {
  const context = canvas.getContext("2d", { alpha: false });
  const previous = emptySnapshot();
  const next = emptySnapshot();
  let painted = false;
  let codeFont = "";
  let gutterFont = "";
  let chromeFont = "";
  let advance = 0;
  let fontSize = 0;

  function measure(ctx: CanvasRenderingContext2D, family: string) {
    ctx.font = `600 100px ${family}`;
    fontSize = fitFontSize(ctx.measureText("0".repeat(20)).width / 2000);
    codeFont = `600 ${fontSize}px ${family}`;
    gutterFont = `500 ${Math.round(fontSize * 0.6)}px ${family}`;
    chromeFont = `500 24px ${family}`;
    ctx.font = codeFont;
    advance = ctx.measureText("0".repeat(20)).width / 20;
  }

  function paintTabs(ctx: CanvasRenderingContext2D, colors: Colors) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.editorChrome;
    ctx.fillRect(0, 0, CANVAS_WIDTH, TAB_HEIGHT);
    ctx.font = chromeFont;
    ctx.textAlign = "left";
    let x = 0;
    SNIPPETS.forEach((snippet, index) => {
      const active = index === next.snippetIndex;
      const width = Math.ceil(ctx.measureText(snippet.file).width) + 76;
      if (active) {
        ctx.fillStyle = colors.editorBackground;
        ctx.fillRect(x, 0, width, TAB_HEIGHT);
        ctx.fillStyle = colors.editorKeyword;
        ctx.fillRect(x, 0, width, 4);
      }
      ctx.globalAlpha = active ? 1 : 0.55;
      ctx.fillStyle = active ? colors.editorKeyword : colors.editorMuted;
      ctx.beginPath();
      ctx.arc(x + 28, TAB_HEIGHT / 2 + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = active ? colors.editorText : colors.editorMuted;
      ctx.fillText(snippet.file, x + 46, TAB_HEIGHT / 2 + 3);
      ctx.globalAlpha = 1;
      x += width;
    });
  }

  function paintPosition(ctx: CanvasRenderingContext2D, typing: TypingState, colors: Colors) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.editorChrome;
    ctx.fillRect(POSITION_RIGHT - POSITION_WIDTH, STATUS_TOP + 2, POSITION_WIDTH, STATUS_HEIGHT - 2);
    ctx.font = chromeFont;
    ctx.textAlign = "right";
    ctx.fillStyle = colors.editorText;
    ctx.globalAlpha = 0.85;
    ctx.fillText(
      `${typing.cursorRow + 1}:${typing.cursorCol + 1}`,
      POSITION_RIGHT,
      STATUS_TOP + STATUS_HEIGHT / 2 + 2,
    );
    ctx.globalAlpha = 1;
  }

  function paintStatus(ctx: CanvasRenderingContext2D, typing: TypingState, colors: Colors) {
    const middle = STATUS_TOP + STATUS_HEIGHT / 2 + 2;
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.editorChrome;
    ctx.fillRect(0, STATUS_TOP, CANVAS_WIDTH, STATUS_HEIGHT);
    ctx.fillStyle = colors.editorKeyword;
    ctx.beginPath();
    ctx.arc(26, middle - 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = chromeFont;
    ctx.fillStyle = colors.editorMuted;
    ctx.textAlign = "left";
    ctx.fillText("main", 44, middle);
    ctx.textAlign = "right";
    ctx.fillText(
      (SNIPPETS[next.snippetIndex]?.language ?? "ts").toUpperCase(),
      CANVAS_WIDTH - 24,
      middle,
    );
    paintPosition(ctx, typing, colors);
  }

  function paintRow(ctx: CanvasRenderingContext2D, typing: TypingState, colors: Colors, row: number) {
    const top = rowTop(row, next.scrollPx);
    const current = row === typing.cursorRow;
    const ink = 1 - next.fade / FADE_STEPS;
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.editorBackground;
    ctx.fillRect(0, top, CANVAS_WIDTH, LINE_HEIGHT);
    if (row > typing.cursorRow) return;
    const { lines, tokens } = highlightedSnippet(next.snippetIndex);
    const line = lines[row];
    if (line === undefined) return;
    if (current) {
      // The active line sits on a soft band, like any editor.
      ctx.globalAlpha = 0.6 * ink;
      ctx.fillStyle = colors.editorChrome;
      ctx.fillRect(0, top, CANVAS_WIDTH, LINE_HEIGHT);
    }
    const baseline = top + LINE_HEIGHT / 2 + 2;
    ctx.font = gutterFont;
    ctx.textAlign = "right";
    ctx.globalAlpha = (current ? 0.95 : 0.7) * ink;
    ctx.fillStyle = current ? colors.editorText : colors.editorMuted;
    ctx.fillText(LINE_LABELS[row] ?? "", CODE_LEFT - 16, baseline);

    ctx.font = codeFont;
    ctx.textAlign = "left";
    const typed = current ? typing.cursorCol - typing.typo.length : line.length;
    for (const token of tokens[row]!) {
      if (token.start >= typed) break;
      ctx.globalAlpha = (token.kind === "punctuation" ? 0.8 : 1) * ink;
      ctx.fillStyle = colorOf(token.kind, colors);
      ctx.fillText(
        token.end <= typed ? token.text : token.text.slice(0, typed - token.start),
        CODE_LEFT + token.start * advance,
        baseline,
      );
    }
    if (!current) return;
    ctx.globalAlpha = ink;
    if (typing.typo) {
      ctx.fillStyle = colors.editorText;
      ctx.fillText(typing.typo, CODE_LEFT + typed * advance, baseline);
    }
    const cursorHeight = Math.round(fontSize * 1.16);
    ctx.fillStyle = colors.editorCursor;
    ctx.fillRect(
      Math.round(CODE_LEFT + typing.cursorCol * advance) + 1,
      top + Math.round((LINE_HEIGHT - cursorHeight) / 2),
      5,
      cursorHeight,
    );
  }

  /** Rows are clipped to the code area: a scroll step shows half lines. */
  function paintRows(
    ctx: CanvasRenderingContext2D,
    typing: TypingState,
    colors: Colors,
    from: number,
    to: number,
  ) {
    const [first, last] = visibleRows(next.scrollPx);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, CODE_TOP, CANVAS_WIDTH, CODE_HEIGHT);
    ctx.clip();
    for (let row = Math.max(from, first); row <= Math.min(to, last); row++) {
      paintRow(ctx, typing, colors, row);
    }
    ctx.restore();
  }

  return {
    paint(typing, dark, family) {
      if (!context) return false;
      next.revision = typing.revision;
      next.snippetIndex = typing.snippetIndex;
      next.cursorRow = typing.cursorRow;
      next.scrollPx = scrollPixels(typing.scrollOffset);
      next.fade = fadeStep(typing.phase, typing.phaseProgress);
      next.dark = dark;
      next.family = family;
      const plan = planRepaint(painted ? previous : null, next);
      if (plan.kind === "none") return false;

      const colors = PALETTES[dark ? "dark" : "light"].colors;
      context.textBaseline = "middle";
      if (plan.kind === "full") {
        if (previous.family !== family || !painted) measure(context, family);
        paintTabs(context, colors);
        context.fillStyle = colors.editorBackground;
        context.fillRect(0, CODE_TOP, CANVAS_WIDTH, CODE_HEIGHT);
        paintRows(context, typing, colors, 0, Number.MAX_SAFE_INTEGER);
        paintStatus(context, typing, colors);
      } else {
        paintRows(context, typing, colors, plan.from, plan.to);
        paintPosition(context, typing, colors);
      }
      Object.assign(previous, next);
      painted = true;
      return true;
    },
  };
}
