/** Button primitive styled for MathGauge (shadcn-style + CVA variants). */

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-[var(--teal-ink)] text-[var(--sand)] hover:bg-[var(--teal-deep)]",
        secondary:
          "bg-[var(--sand)] text-[var(--teal-ink)] border border-[var(--teal-line)] hover:bg-[var(--sand-deep)]",
        ghost: "hover:bg-[var(--teal-mist)] text-[var(--teal-ink)]",
        outline:
          "border border-[var(--teal-line)] bg-transparent text-[var(--teal-ink)] hover:bg-[var(--teal-mist)]",
      },
      size: {
        default: "h-11 px-5 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-12 rounded-md px-8 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/** Render a branded button; set `asChild` to style a child Link via Radix Slot. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = "Button";
