"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";
import * as React from "react";
import { cn } from "@/lib/cn";
import { buttonVariants } from "./button";

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;

/*
 * Enter and exit are keyframe animations (sheet-in, sheet-out, overlay-in and
 * overlay-out in globals.css): Radix keeps a closing sheet mounted until its
 * animation ends, which a transition would not get.
 */
const overlayClassName =
  "fixed inset-0 z-(--z-sheet) bg-background/70 backdrop-blur-sm data-[state=closed]:animate-[overlay-out_var(--duration-fast)_var(--ease-out)_both] data-[state=open]:animate-[overlay-in_var(--duration-base)_var(--ease-out)_both] motion-reduce:animate-none!";

const sheetVariants = cva(
  "fixed z-(--z-sheet) flex flex-col overflow-y-auto overscroll-contain border-line-strong bg-background text-foreground shadow-(--shadow-dialog) outline-none data-[state=closed]:animate-[sheet-out_var(--duration-fast)_var(--ease-out)_both] data-[state=open]:animate-[sheet-in_var(--duration-base)_var(--ease-out)_both] motion-reduce:animate-none!",
  {
    variants: {
      side: {
        top: "inset-x-0 top-0 max-h-dvh border-b [--sheet-y:-1rem]",
        bottom: "inset-x-0 bottom-0 max-h-dvh border-t [--sheet-y:1rem]",
        start:
          "inset-y-0 start-0 h-full w-3/4 max-w-sm border-e [--sheet-x:-1rem] rtl:[--sheet-x:1rem]",
        end: "inset-y-0 end-0 h-full w-3/4 max-w-sm border-s [--sheet-x:1rem] rtl:[--sheet-x:-1rem]",
      },
    },
    defaultVariants: {
      side: "end",
    },
  },
);

type SheetContentProps = React.ComponentPropsWithoutRef<
  typeof SheetPrimitive.Content
> &
  VariantProps<typeof sheetVariants> & {
    closeLabel: string;
  };

const SheetContent = React.forwardRef<
  React.ComponentRef<typeof SheetPrimitive.Content>,
  SheetContentProps
>(({ children, className, closeLabel, side, ...props }, ref) => (
  <SheetPrimitive.Portal>
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={overlayClassName}
    />
    <SheetPrimitive.Content
      ref={ref}
      data-slot="sheet-content"
      className={cn(sheetVariants({ side }), className)}
      {...props}
    >
      {children}
      <SheetPrimitive.Close
        data-slot="sheet-close"
        aria-label={closeLabel}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "absolute end-[calc(var(--gutter)-0.5rem)] top-[calc((var(--header-height)-2.75rem)/2)]",
        )}
      >
        <X aria-hidden="true" className="size-5" />
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPrimitive.Portal>
));
SheetContent.displayName = SheetPrimitive.Content.displayName;

const SheetTitle = React.forwardRef<
  React.ComponentRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    data-slot="sheet-title"
    className={cn(
      "font-mono text-(length:--text-micro) font-medium tracking-[0.08em] text-muted-foreground uppercase",
      className,
    )}
    {...props}
  />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  sheetVariants,
  type SheetContentProps,
};
