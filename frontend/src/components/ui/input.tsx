/** Form field primitives (input, textarea, label) shared across Assess / Teacher. */

import * as React from "react";
import { cn } from "@/lib/utils";

/** Single-line text input with MathGauge border/focus styling. */
export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-md border border-[var(--teal-line)] bg-white/80 px-3 py-2 text-sm text-[var(--teal-ink)] shadow-none placeholder:text-[var(--muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";

/** Multi-line explanation field for dual-input submissions. */
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn(
        "flex min-h-[120px] w-full rounded-md border border-[var(--teal-line)] bg-white/80 px-3 py-2 text-sm text-[var(--teal-ink)] placeholder:text-[var(--muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

/** Accessible label paired with form controls. */
export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      className={cn("text-sm font-medium text-[var(--teal-ink)]", className)}
      {...props}
    />
  );
}
