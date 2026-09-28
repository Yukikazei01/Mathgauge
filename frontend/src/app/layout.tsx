import type { Metadata } from "next";
import { Fraunces, Figtree } from "next/font/google";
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
  title: "MathGauge — Diagnostic Assessment",
  description:
    "AI-assisted dual-input math diagnosis for Philippine public elementary learners (Grades 4–6).",
};

/** Root layout: fonts, site chrome (brand + nav), and page shell. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} antialiased`}>
        <div className="min-h-screen">
          <header className="border-b border-[var(--teal-line)]/50 bg-[var(--sand)]/70 backdrop-blur-sm">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
              <Link href="/" className="group flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--teal-ink)] text-[var(--sand)]">
                  <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
                    <path
                      d="M6 22c4-10 8-14 10-14s6 4 10 14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <circle cx="16" cy="22" r="2.2" fill="currentColor" />
                  </svg>
                </span>
                <span className="font-display text-xl font-semibold tracking-tight text-[var(--teal-ink)] group-hover:text-[var(--teal-mid)]">
                  MathGauge
                </span>
              </Link>
              <nav className="flex items-center gap-1 text-sm font-medium text-[var(--teal-ink)] sm:gap-2">
                <Link
                  href="/assess"
                  className="rounded-md px-3 py-2 hover:bg-[var(--teal-mist)]"
                >
                  Assess
                </Link>
                <Link
                  href="/teacher"
                  className="rounded-md px-3 py-2 hover:bg-[var(--teal-mist)]"
                >
                  Teacher
                </Link>
              </nav>
            </div>
          </header>
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}
