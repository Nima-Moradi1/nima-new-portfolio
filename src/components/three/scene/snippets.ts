/**
 * The code the character types on the monitor.
 *
 * Three short files from one small real-time feature, in the owner's stack:
 * a typed channel hook with jittered reconnect that drops replayed frames, an
 * API client whose token refresh is single-flight, and the component that
 * uses both. Each one names what the next one calls (`useChannel`, `api`).
 *
 * They are authored for the monitor, not for a 100-column editor: the screen
 * is about 120 CSS pixels wide at the default view, so legibility is bought
 * with few columns. No line is longer than MAX_COLUMNS, which lets the
 * editor set its type about a fifth larger than a 42-column layout would,
 * and nothing is ever clipped.
 */

export type Snippet = {
  readonly id: string;
  /** File name shown in the editor tab. */
  readonly file: string;
  readonly language: "ts" | "tsx";
  /** Two-space indentation, "\n" line ends, no trailing newline. */
  readonly code: string;
};

/** Hard authoring limit; the monitor lays out its type for this width. */
export const MAX_COLUMNS = 36;

/** Lines of code the monitor shows at once before it scrolls. */
export const VISIBLE_LINES = 8;

const USE_CHANNEL = `const BASE = 400;
const CAP = 30_000;

// Full jitter: no reconnect storms.
const delay = (tries: number) =>
  Math.random() *
  Math.min(CAP, BASE * 2 ** tries);

export function useChannel<T>(
  url: string,
  emit: (data: T) => void,
) {
  useEffect(() => {
    let last = 0;
    return connect<T>(url, {
      retryIn: delay,
      // Replays after a reconnect
      // are dropped by sequence.
      onFrame({ seq, data }) {
        if (seq <= last) return;
        last = seq;
        emit(data);
      },
    });
  }, [url, emit]);
}`;

const API_CLIENT = `// One refresh for parallel 401s.
function singleFlight<T>(
  run: () => Promise<T>,
) {
  let task: Promise<T> | undefined;
  return () =>
    (task ??= run().finally(() => {
      task = undefined;
    }));
}

const renew = singleFlight(refresh);

export async function api(
  path: string,
  init?: RequestInit,
) {
  const call = () =>
    fetch(API + path, init);
  const res = await call();
  if (res.status === 401) {
    await renew();
    return call();
  }
  return res;
}`;

const MATCH_ROOM = `export function MatchRoom({
  id,
}: Props) {
  const [match, apply] = useReducer(
    reduce,
    initialMatch,
  );
  useChannel(\`/match/\${id}\`, apply);

  const play = (cell: number) =>
    api(\`/match/\${id}/moves\`, {
      method: "POST",
      body: JSON.stringify(cell),
    });

  return (
    <Board
      cells={match.cells}
      turn={match.turn}
      onPlay={play}
    />
  );
}`;

export const SNIPPETS: readonly Snippet[] = [
  { id: "use-channel", file: "use-channel.ts", language: "ts", code: USE_CHANNEL },
  { id: "api-client", file: "api-client.ts", language: "ts", code: API_CLIENT },
  { id: "match-room", file: "match-room.tsx", language: "tsx", code: MATCH_ROOM },
];

/** Length of the longest line. */
export function measureColumns(code: string): number {
  let longest = 0;
  for (const line of code.split("\n")) {
    if (line.length > longest) longest = line.length;
  }
  return longest;
}

export function countLines(code: string): number {
  return code.split("\n").length;
}

/** Longest line across every snippet; always <= MAX_COLUMNS (unit-tested). */
export const MEASURED_MAX_COLUMNS = SNIPPETS.reduce(
  (longest, snippet) => Math.max(longest, measureColumns(snippet.code)),
  0,
);

/** Most lines in any snippet, so the monitor can size its line-number gutter. */
export const MEASURED_MAX_LINES = SNIPPETS.reduce(
  (most, snippet) => Math.max(most, countLines(snippet.code)),
  0,
);
