import type { Metadata } from "next";
import { Figtree, Fraunces } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const body = Figtree({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "MathGauge",
  description:
    "Quizizz-style diagnostic math assessment for Philippine Grades 4–6 (MATATAG).",
};

/** Root App Router layout with MathGauge brand chrome. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} min-h-screen antialiased`}>
        <div className="min-h-screen bg-[var(--mg-bg)] text-[var(--mg-ink)]">
          <header className="border-b border-[var(--mg-line)]/60 bg-[var(--mg-surface)]/90 backdrop-blur-sm">
            <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
              <Link href="/" className="font-display text-xl font-semibold tracking-tight">
                MathGauge
              </Link>
              <span className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--mg-muted)]">
                Grades 4–6
              </span>
            </div>
          </header>
          <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">{children}</main>
        </div>
      </body>
    </html>
  );
}
