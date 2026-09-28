"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, type Diagnostic, type Learner } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { formatPercent } from "@/lib/utils";

/**
 * Teacher dashboard: pick a learner, load diagnostic profiles, chart competency, show recommendations.
 */
export default function TeacherPage() {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [learnerId, setLearnerId] = useState("");
  const [diagnostic, setDiagnostic] = useState<Diagnostic | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Load learner roster for the selector
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await api.learners();
        if (cancelled) return;
        setLearners(list);
        if (list[0]) setLearnerId(list[0].id);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load learners");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Fetch the teacher diagnostic payload for the selected learner. */
  async function loadDiagnostic() {
    if (!learnerId || refreshing) return;
    setError(null);
    setRefreshing(true);
    try {
      const data = await api.diagnostic(learnerId);
      setDiagnostic(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load diagnostic");
    } finally {
      setRefreshing(false);
    }
  }

  // Auto-refresh when the selected learner changes
  useEffect(() => {
    if (learnerId) {
      void loadDiagnostic();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learnerId]);

  const chartData =
    diagnostic?.profiles.map((p) => ({
      topic: p.topic?.code || p.topic_id.slice(0, 6),
      overall: Math.round(p.avg_overall_score * 100),
      numerical: Math.round(p.avg_numerical_score * 100),
      reasoning: Math.round(p.avg_reasoning_score * 100),
    })) || [];

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <p className="text-[var(--muted)]">Loading teacher dashboard…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="font-display text-4xl font-semibold text-[var(--teal-ink)]">Teacher</p>
      <p className="mt-2 max-w-2xl text-[var(--muted)]">
        Topic-level competency profiles and diagnostic recommendations from dual-input submissions.
      </p>

      <div className="mt-8 flex flex-wrap items-end gap-4">
        <div className="min-w-[220px] flex-1 space-y-2">
          <Label htmlFor="teacher-learner">Learner</Label>
          <select
            id="teacher-learner"
            value={learnerId}
            onChange={(e) => setLearnerId(e.target.value)}
            className="flex h-11 w-full rounded-md border border-[var(--teal-line)] bg-white/80 px-3 text-sm"
          >
            {learners.map((l) => (
              <option key={l.id} value={l.id}>
                {l.display_name} · Grade {l.grade_level}
              </option>
            ))}
          </select>
        </div>
        <Button
          id="refresh-diagnostic"
          type="button"
          onClick={() => void loadDiagnostic()}
          disabled={refreshing}
          variant="secondary"
        >
          {refreshing ? "Refreshing…" : "Refresh diagnostic"}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 border border-[var(--coral)]/40 bg-[var(--coral)]/10 px-4 py-3 text-sm text-[var(--coral)]"
        >
          {error}
        </div>
      )}

      {diagnostic && (
        <div className="mt-10 space-y-10">
          <section className="border-l-4 border-[var(--teal-mid)] bg-white/50 px-5 py-5">
            <h2 className="font-display text-2xl font-semibold text-[var(--teal-ink)]">
              {diagnostic.learner_name}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Grade {diagnostic.grade_level}</p>
            <p className="mt-4 leading-relaxed text-[var(--teal-ink)]">{diagnostic.teacher_summary}</p>
            {diagnostic.priority_topics.length > 0 && (
              <p className="mt-3 text-sm font-medium text-[var(--coral)]">
                Priority: {diagnostic.priority_topics.join(", ")}
              </p>
            )}
          </section>

          {chartData.length > 0 ? (
            <section>
              <h3 className="font-display text-xl font-semibold text-[var(--teal-ink)]">
                Topic competency
              </h3>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,62,0.12)" />
                    <XAxis dataKey="topic" tick={{ fill: "#0f3d3e", fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: "#5f6f6e", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        background: "#f3efe4",
                        border: "1px solid #9bbfb8",
                        borderRadius: 6,
                      }}
                    />
                    <Bar dataKey="overall" name="Overall %" fill="#1f6f70" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="numerical" name="Numerical %" fill="#0f3d3e" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="reasoning" name="Reasoning %" fill="#c45c26" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          ) : (
            <p className="text-[var(--muted)]">
              No profiles yet. Have this learner complete an assessment first.
            </p>
          )}

          <section className="space-y-6">
            <h3 className="font-display text-xl font-semibold text-[var(--teal-ink)]">
              Profiles & recommendations
            </h3>
            {diagnostic.profiles.length === 0 && (
              <p className="text-sm text-[var(--muted)]">No competency data for this learner.</p>
            )}
            {diagnostic.profiles.map((p) => (
              <article key={p.id} className="border-t border-[var(--teal-line)] pt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-semibold text-[var(--teal-ink)]">
                    {p.topic?.name || "Topic"}{" "}
                    <span className="text-sm font-normal text-[var(--muted)]">
                      ({p.topic?.code})
                    </span>
                  </h4>
                  <span className="text-sm font-semibold text-[var(--teal-mid)]">
                    {p.competency_level} · {formatPercent(p.avg_overall_score)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  {p.attempts} attempt{p.attempts === 1 ? "" : "s"} · Numerical{" "}
                  {formatPercent(p.avg_numerical_score)} · Reasoning{" "}
                  {formatPercent(p.avg_reasoning_score)}
                </p>
                <p className="mt-3 text-sm text-[var(--teal-ink)]">{p.recommendation}</p>
                {p.common_misconceptions?.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm text-[var(--muted)]">
                    {p.common_misconceptions.map((m, idx) => (
                      <li key={`${String(m.code)}-${idx}`}>
                        • {String(m.label || m.code)}
                        {m.remediation_hint ? ` — ${String(m.remediation_hint)}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
