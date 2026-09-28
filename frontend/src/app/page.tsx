import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Minimal landing pointing students toward the join flow. */
export default function HomePage() {
  return (
    <section className="animate-rise space-y-6 py-10">
      <p className="font-display text-4xl font-semibold tracking-tight text-[var(--mg-ink)] sm:text-5xl">
        MathGauge
      </p>
      <p className="max-w-xl text-base leading-relaxed text-[var(--mg-muted)] sm:text-lg">
        Dual-input diagnostic assessment for Grades 4–6. Enter a room code to join, then answer
        with a numerical solution and an English explanation.
      </p>
      <Link href="/join" className={cn(buttonVariants({ size: "lg" }))}>
        Join a quiz room
      </Link>
    </section>
  );
}
