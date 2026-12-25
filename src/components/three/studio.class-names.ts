export const studioClassNames = {
  root: "flex flex-col items-start gap-3",
  viewport:
    "relative isolate w-full overflow-hidden rounded-2xl border border-[var(--line)]",
  status:
    "pointer-events-none absolute start-3 bottom-3 z-2 max-w-[calc(100%-1.5rem)] rounded-xl bg-[var(--ink)] px-4 py-3 text-[0.9375rem] leading-snug text-[var(--paper)] empty:p-0 empty:opacity-0",
  toolbar: "flex min-h-11 w-full flex-wrap items-center gap-x-4 gap-y-2",
  // The minimum width keeps the button from resizing when its label swaps.
  toggle: "min-h-11 min-w-32 rounded-full px-5",
  hint: "m-0 min-w-0 flex-1 basis-56 text-sm leading-snug text-[var(--muted-bright)] data-[visible=false]:invisible",
  controls: "absolute end-3 bottom-3 z-2 flex gap-2 [direction:ltr]",
  control:
    "size-11 rounded-full bg-[var(--ink)] aria-pressed:border-[var(--signal)] aria-pressed:text-[var(--signal)]",
} as const;
