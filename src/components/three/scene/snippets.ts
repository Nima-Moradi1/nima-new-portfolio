/**
 * The code the character types on the monitor.
 *
 * These are short, real TypeScript and React snippets in the owner's stack:
 * a typed real-time channel hook with reconnect and de-duplication, a guarded
 * API client, and a component that uses both. They are authored to fit the
 * monitor: no line is longer than MAX_COLUMNS, so nothing is ever clipped,
 * and the type is large enough to read at the real panel size.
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
export const MAX_COLUMNS = 42;

/** Lines of code the monitor shows at once before it scrolls. */
export const VISIBLE_LINES = 10;

const USE_CHANNEL = `export function useChannel<T extends Msg>(
  url: string,
  onMessage: (msg: T) => void,
) {
  const seen = useRef(new Set<string>());

  useEffect(() => {
    const socket = connect(url, {
      retry: backoff({ max: 30_000 }),
    });
    return socket.subscribe<T>((msg) => {
      if (seen.current.has(msg.id)) {
        return;
      }
      seen.current.add(msg.id);
      onMessage(msg);
    });
  }, [url, onMessage]);
}`;

const API_CLIENT = `export async function api<T>(
  path: string,
  schema: ZodType<T>,
  init?: RequestInit,
): Promise<Result<T>> {
  const res = await fetch(base + path, {
    ...init,
    credentials: "include",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) return fail(res.status);

  const body = schema.safeParse(
    await res.json(),
  );
  return body.success
    ? ok(body.data)
    : fail(422);
}`;

const MATCH_ROOM = `export function MatchRoom({ id }: Props) {
  const [state, dispatch] = useReducer(
    reduce,
    initialState,
  );
  useChannel<MatchEvent>(
    \`/match/\${id}\`,
    dispatch,
  );

  return (
    <Board
      cells={state.cells}
      turn={state.turn}
      onPlay={(cell) => play(id, cell)}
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
