import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function reasoningBadge(quality: number): string {
  if (quality >= 2) return "Sound";
  if (quality === 1) return "Partial";
  return "Flawed";
}
