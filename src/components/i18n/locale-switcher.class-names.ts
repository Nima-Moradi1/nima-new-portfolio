import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/*
 * The trigger is the shared pill recipe; the menu is the one floating-menu
 * surface of the design system (control radius, strong hairline, menu shadow).
 */
export const localeSwitcherClassNames = {
  trigger: cn(
    buttonVariants({ variant: "outline" }),
    "group gap-1.5 px-3 md:px-3.5",
  ),
  icon: "hidden text-muted-foreground md:block",
  activeMark:
    "font-mono text-(length:--text-micro) font-medium tracking-[0.04em] [direction:ltr] [unicode-bidi:isolate]",
  chevron:
    "size-3.5! text-muted-foreground transition-transform duration-(--duration-fast) ease-(--ease-out) group-data-[state=open]:rotate-180 motion-reduce:transition-none",
  content:
    "z-(--z-menu) min-w-[12rem] origin-(--radix-dropdown-menu-content-transform-origin) rounded-md border border-line-strong bg-popover p-1.5 text-popover-foreground shadow-(--shadow-menu) data-[state=closed]:animate-[overlay-out_var(--duration-fast)_var(--ease-out)_both] data-[state=open]:animate-[sheet-in_var(--duration-fast)_var(--ease-out)_both] [--sheet-y:-0.25rem] motion-reduce:animate-none!",
  option:
    "flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 text-(length:--text-small) text-muted-bright transition-colors duration-(--duration-fast) [--focus-offset:-2px] hover:bg-surface hover:text-foreground data-[highlighted]:bg-surface data-[highlighted]:text-foreground aria-[current=page]:text-foreground motion-reduce:transition-none",
  optionName: "min-w-0 flex-1 text-start",
  optionMark:
    "font-mono text-(length:--text-micro) text-muted-foreground [direction:ltr] [unicode-bidi:isolate]",
  check: "shrink-0 text-signal opacity-0 data-[active=true]:opacity-100",
} as const;
