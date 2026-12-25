import { cva, type VariantProps } from "class-variance-authority";
import { Slot as SlotPrimitive } from "radix-ui";
import * as React from "react";
import { cn } from "@/lib/cn";

/*
 * THE pill recipe. Every control on the site is built from this string:
 * buttons, the header pills, the theme toggle, the locale trigger and the
 * sheet close button. Focus is not styled here: the one focus outline lives in
 * globals.css and applies to everything.
 */
const buttonVariants = cva(
  "inline-flex min-w-0 shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-full border text-(length:--text-small) leading-none font-medium transition-[color,background-color,border-color,transform] duration-(--duration-fast) ease-(--ease-out) active:translate-y-px disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:translate-y-0 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /* Primary: the one filled signal surface. At most one per view. */
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-signal-soft",
        outline:
          "border-line-strong bg-transparent text-foreground hover:border-muted-foreground hover:bg-surface",
        ghost:
          "border-transparent bg-transparent text-foreground hover:bg-surface",
        link: "min-h-0 rounded-none border-0 p-0 text-signal-soft underline underline-offset-4 active:translate-y-0",
      },
      size: {
        /* 44px: the touch-target height on every layout. */
        default: "min-h-11 px-5",
        sm: "min-h-9 px-3.5",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ asChild = false, className, size, variant, ...props }, ref) => {
    const Comp = asChild ? SlotPrimitive.Root : "button";

    return (
      <Comp
        ref={ref}
        data-slot="button"
        className={cn(buttonVariants({ size, variant }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants, type ButtonProps };
