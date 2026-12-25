import { cva, type VariantProps } from "class-variance-authority";
import { Slot as SlotPrimitive } from "radix-ui";
import * as React from "react";
import { cn } from "@/lib/cn";

/*
 * The badge vocabulary (DESIGN_SYSTEM.md, "Badges"). Every badge is a 12px
 * pill with a hairline border. There are three meanings and no others:
 * - tech:   a technology name. Outline only, muted-bright text.
 * - status: a disclosure level (Confidential, Internal platform, Pre-release,
 *           MVP). Neutral surface fill, paper text, optional leading icon.
 * - signal: the single thing that matters in a card or section ("Current").
 *           Signal-soft text on the faint signal tint. At most one per card.
 */
const tech = "border-border bg-transparent font-normal text-muted-bright";
const status = "border-border bg-surface text-foreground";
const signal = "border-border bg-accent text-signal-soft";

const badgeVariants = cva(
  "inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-(length:--text-micro) leading-[1.35] font-medium whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3 [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        tech,
        status,
        signal,
        /* Earlier names, kept so existing call sites render the same recipes. */
        default: signal,
        secondary: status,
        surface: status,
        outline: tech,
        muted: tech,
      },
    },
    defaultVariants: {
      variant: "tech",
    },
  },
);

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants> & {
    asChild?: boolean;
  };

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ asChild = false, className, variant, ...props }, ref) => {
    const Comp = asChild ? SlotPrimitive.Root : "span";

    return (
      <Comp
        ref={ref}
        data-slot="badge"
        className={cn(badgeVariants({ variant }), className)}
        {...props}
      />
    );
  },
);
Badge.displayName = "Badge";

export { Badge, badgeVariants, type BadgeProps };
