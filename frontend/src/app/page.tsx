import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Landing page: brand-first hero plus a three-step “how it works” section. */
export default function HomePage() {
  return (
    <div>
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(135deg, var(--hero-grad-a) 0%, var(--hero-grad-b) 48%, var(--hero-grad-c) 100%)",
          }}
        />
        <div className="absolute inset-0 grid-atmosphere opacity-40" />
        <div className="absolute -right-16 top-10 h-72 w-72 rounded-full bg-[rgba(243,239,228,0.08)] blur-2xl" />
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-[var(--sand)] to-transparent" />

        <div className="relative mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-center px-4 py-16 sm:px-6 lg:py-24">
          <p className="animate-rise font-display text-5xl font-semibold tracking-tight text-[var(--sand)] sm:text-6xl md:text-7xl">
            MathGauge
          </p>
          <h1 className="animate-rise-delay mt-5 max-w-2xl text-2xl font-medium leading-snug text-[var(--sand)]/95 sm:text-3xl">
            Dual-input diagnosis for Grades 4–6 — numerical answer plus explanation in English,
            Filipino, or Taglish.
          </h1>
          <p className="animate-rise-delay-2 mt-4 max-w-xl text-base text-[var(--sand)]/80 sm:text-lg">
            Topic competency profiles, misconception tags, and teacher-ready remediation cues for
            Philippine public elementary classrooms.
          </p>
          <div className="animate-rise-delay-2 mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-[var(--sand)] text-[var(--teal-ink)] hover:bg-white">
              <Link href="/assess">Start an assessment</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-[var(--sand)]/40 text-[var(--sand)] hover:bg-white/10"
            >
              <Link href="/teacher">Open teacher view</Link>
            </Button>
          </div>

          <div className="pointer-events-none absolute right-6 top-1/2 hidden -translate-y-1/2 md:block lg:right-16">
            <svg width="220" height="220" viewBox="0 0 220 220" aria-hidden className="opacity-90">
              <circle cx="110" cy="110" r="88" fill="none" stroke="rgba(243,239,228,0.15)" strokeWidth="14" />
              <circle
                cx="110"
                cy="110"
                r="88"
                fill="none"
                stroke="rgba(243,239,228,0.85)"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray="220 553"
                className="gauge-arc"
                style={{ ["--gauge-offset" as string]: "90" }}
                transform="rotate(-90 110 110)"
              />
              <text
                x="110"
                y="118"
                textAnchor="middle"
                fill="rgba(243,239,228,0.95)"
                fontSize="28"
                fontFamily="var(--font-display)"
              >
                Diagnose
              </text>
            </svg>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-3xl font-semibold text-[var(--teal-ink)]">How it works</h2>
        <p className="mt-2 max-w-2xl text-[var(--muted)]">
          One pipeline, two signals — answer correctness and reasoning quality — mapped to topic
          profiles teachers can act on.
        </p>
        <ol className="mt-10 grid gap-8 sm:grid-cols-3">
          {[
            {
              step: "01",
              title: "Dual input",
              body: "Learners submit a numerical answer and a typed explanation in EN, FIL, or Taglish.",
            },
            {
              step: "02",
              title: "Evaluate & tag",
              body: "Strict/tolerant numerical checks plus reasoning classification and embedding-based misconception matching.",
            },
            {
              step: "03",
              title: "Teacher action",
              body: "Competency bands and remediation hints surface which topics need reteach first.",
            },
          ].map((item) => (
            <li key={item.step} className="border-t border-[var(--teal-line)] pt-5">
              <p className="text-xs font-semibold tracking-[0.2em] text-[var(--coral)]">{item.step}</p>
              <h3 className="mt-2 font-display text-xl font-semibold text-[var(--teal-ink)]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{item.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
