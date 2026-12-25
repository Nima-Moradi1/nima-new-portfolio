import type { CSSProperties } from "react";

type RevealProps = { "data-reveal": ""; style?: CSSProperties };

/**
 * Marks an element for the scroll reveal defined in globals.css. `index`
 * staggers siblings: pass the position inside the row, not inside the page,
 * so the delay never grows with the length of a list.
 */
export function reveal(index = 0): RevealProps {
  if (index <= 0) return { "data-reveal": "" };
  return {
    "data-reveal": "",
    style: { "--reveal-index": index } as CSSProperties,
  };
}
