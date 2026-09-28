/** Shared className and display helpers for the MathGauge UI. */

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class names, resolving conflicts with tailwind-merge. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a 0–1 score as a whole-number percent string (e.g. 0.85 → "85%"). */
export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Map reasoning quality integer to the human label used in the UI. */
export function reasoningBadge(quality: number): string {
  if (quality >= 2) return "Sound";
  if (quality === 1) return "Partial";
  return "Flawed";
}
