"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  api,
  type ClassDashboard,
  type StudentDiagnostic,
} from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const BAND_COLORS = {
  Mastered: "#1f6f70",
  Developing: "#0f3d3e",
  Remedial: "#b45309",
} as const;

const PIE_COLORS = ["#1f6f70", "#0f3d3e", "#b45309", "#5b6f72", "#9bb8b4", "#245e4b"];

/** Map competency band to a Badge visual variant. */
function bandVariant(level: string): "default" | "secondary" | "destructive" | "outline" {
  if (level === "Mastered") return "default";
  if (level === "Developing") return "secondary";
  if (level === "Remedial") return "destructive";
  return "outline";
}

/**
 * Teacher Decision-Support Dashboard.
 * Class-wide Recharts summary + per-student drill-down modal from Phase 4 competency logic.
 */
export default function TeacherDashboardPage() {
  const [summary, setSummary] = useState<ClassDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [detail, setDetail] = useState<StudentDiagnostic | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  // Delay chart mount until after CSS grid layout so ResponsiveContainer gets non-zero width.
  const [chartsReady, setChartsReady] = useState(false);

  // Load class-wide competency aggregates for charts + roster.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setChartsReady(false);
      try {
        const data = await api.classDashboard();
        if (!cancelled) setSummary(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load class dashboard.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Two rAFs: wait for paint after summary so Recharts Pie/Bar measure correctly in the grid.
  useEffect(() => {
    if (!summary) {
      setChartsReady(false);
      return;
    }
    let cancelled = false;
    let innerId = 0;
    const outerId = requestAnimationFrame(() => {
      innerId = requestAnimationFrame(() => {
        if (!cancelled) setChartsReady(true);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outerId);
      if (innerId) cancelAnimationFrame(innerId);
    };
  }, [summary]);

  // Fetch learner drill-down when a roster row is selected.
  useEffect(() => {
    if (!selectedStudent) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setDetailLoading(true);
      setDetailError(null);
      try {
        const data = await api.studentDashboard(selectedStudent);
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) {
          setDetail(null);
          setDetailError(err instanceof Error ? err.message : "Failed to load student profile.");
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedStudent]);

  const topicChartData = useMemo(
    () =>
      summary?.topic_breakdown.map((row) => ({
        topic: row.topic.length > 18 ? `${row.topic.slice(0, 16)}…` : row.topic,
        fullTopic: row.topic,
        Mastered: row.mastered,
        Developing: row.developing,
        Remedial: row.remedial,
      })) || [],
    [summary]
  );

  const misconceptionChartData = useMemo(
    () =>
      summary?.misconception_frequency.map((row) => ({
        name: row.code,
        value: row.count,
        description: row.description,
      })) || [],
    [summary]
  );

  if (loading) {
    return <p className="text-[var(--mg-muted)]">Loading class competency profiles…</p>;
  }

  return (
    <section className="animate-rise space-y-10">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--mg-accent)]">
          Teacher decision support
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Class mathematics competency
        </h1>
        <p className="mt-2 max-w-2xl text-[var(--mg-muted)]">
          Topic bands and misconception frequency from dual-input submissions. Open a learner for
          remediation strategies from the competency engine.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Dashboard unavailable</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {summary && (
        <>
          <div className="border-l-4 border-[var(--mg-accent)] bg-[var(--mg-surface)] px-4 py-4">
            <p className="text-sm leading-relaxed text-[var(--mg-ink)]">{summary.teacher_summary}</p>
            <p className="mt-2 text-xs text-[var(--mg-muted)]">
              {summary.student_count} learner{summary.student_count === 1 ? "" : "s"} · window N=
              {summary.window_n}
            </p>
          </div>

          <div className="grid gap-10 lg:grid-cols-2">
            {/* min-w-0 keeps ResponsiveContainer from measuring 0 width in CSS grid. */}
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold">Topic competency breakdown</h2>
              <p className="mt-1 text-sm text-[var(--mg-muted)]">
                Learner counts by Mastered / Developing / Remedial per MATATAG topic.
              </p>
              {topicChartData.length === 0 ? (
                <p className="mt-6 text-sm text-[var(--mg-muted)]">No topic profiles yet.</p>
              ) : !chartsReady ? (
                <p className="mt-6 text-sm text-[var(--mg-muted)]">Preparing topic chart…</p>
              ) : (
                <div className="mt-4 h-80 w-full min-w-0">
                  <ResponsiveContainer width="100%" height={320} minWidth={0}>
                    <BarChart data={topicChartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(18,51,56,0.12)" />
                      <XAxis dataKey="topic" tick={{ fill: "#123338", fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: "#5b6f72", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          background: "#f7faf8",
                          border: "1px solid #9bb8b4",
                          borderRadius: 8,
                        }}
                      />
                      <Legend />
                      <Bar dataKey="Mastered" stackId="a" fill={BAND_COLORS.Mastered} isAnimationActive={false} />
                      <Bar dataKey="Developing" stackId="a" fill={BAND_COLORS.Developing} isAnimationActive={false} />
                      <Bar
                        dataKey="Remedial"
                        stackId="a"
                        fill={BAND_COLORS.Remedial}
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold">Misconception frequency</h2>
              <p className="mt-1 text-sm text-[var(--mg-muted)]">
                How often each flagged misconception code appears across the class.
              </p>
              {misconceptionChartData.length === 0 ? (
                <p className="mt-6 text-sm text-[var(--mg-muted)]">No misconception tags yet.</p>
              ) : !chartsReady ? (
                <p className="mt-6 text-sm text-[var(--mg-muted)]">Preparing misconception chart…</p>
              ) : (
                <div className="mt-4 h-80 w-full min-w-0">
                  <ResponsiveContainer width="100%" height={320} minWidth={0}>
                    <PieChart>
                      <Pie
                        data={misconceptionChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        isAnimationActive={false}
                        label={({ name, percent }) =>
                          `${name} (${((percent ?? 0) * 100).toFixed(0)}%)`
                        }
                      >
                        {misconceptionChartData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name, item) => [
                          value as number,
                          (item?.payload as { description?: string })?.description || String(name),
                        ]}
                        contentStyle={{
                          background: "#f7faf8",
                          border: "1px solid #9bb8b4",
                          borderRadius: 8,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div>
            <h2 className="font-display text-xl font-semibold">Learners</h2>
            <p className="mt-1 text-sm text-[var(--mg-muted)]">
              Select a student to open topic badges, explanation excerpts, and remediation actions.
            </p>
            {summary.students.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--mg-muted)]">
                No submissions yet. Have learners join a room and submit dual-input answers.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--mg-line)] border-t border-[var(--mg-line)]">
                {summary.students.map((student) => (
                  <li
                    key={student.student_id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4"
                  >
                    <div>
                      <p className="font-semibold text-[var(--mg-ink)]">{student.student_id}</p>
                      <p className="text-sm text-[var(--mg-muted)]">
                        {student.response_count} response{student.response_count === 1 ? "" : "s"}
                        {student.priority_topics.length
                          ? ` · Priority: ${student.priority_topics.join(", ")}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={bandVariant(student.dominant_level)}>
                        {student.dominant_level}
                      </Badge>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setSelectedStudent(student.student_id)}
                      >
                        View profile
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <Dialog
        open={Boolean(selectedStudent)}
        onOpenChange={(open) => {
          if (!open) setSelectedStudent(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {selectedStudent || "Learner profile"}
            </DialogTitle>
            <DialogDescription>
              Topic status, flagged explanation excerpts, and remediation strategies.
            </DialogDescription>
          </DialogHeader>

          {detailLoading && <p className="text-[var(--mg-muted)]">Loading diagnostic profile…</p>}
          {detailError && (
            <Alert variant="destructive">
              <AlertTitle>Could not load learner</AlertTitle>
              <AlertDescription>{detailError}</AlertDescription>
            </Alert>
          )}

          {detail && !detailLoading && (
            <div className="space-y-6">
              <p className="text-sm leading-relaxed text-[var(--mg-ink)]">{detail.teacher_summary}</p>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--mg-muted)]">
                  Topic status
                </h3>
                {detail.topics.map((topic) => (
                  <div
                    key={topic.topic}
                    className="border-t border-[var(--mg-line)] pt-3 first:border-t-0 first:pt-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">{topic.topic}</p>
                      <Badge variant={bandVariant(topic.competency_level)}>
                        {topic.competency_level}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--mg-muted)]">
                      Numerical {(topic.num_correct_rate * 100).toFixed(0)}% · Avg reasoning{" "}
                      {topic.avg_reasoning_score.toFixed(2)} / 2 · {topic.responses_considered}{" "}
                      response{topic.responses_considered === 1 ? "" : "s"}
                    </p>
                    {topic.recurring_misconception_codes.length > 0 && (
                      <p className="mt-1 text-xs text-[var(--mg-warn)]">
                        Recurring: {topic.recurring_misconception_codes.join(", ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--mg-muted)]">
                  Explanation excerpts
                </h3>
                <p className="text-xs text-[var(--mg-muted)]">
                  Student text may include English, Filipino, or Taglish; flagged rows show
                  misconception labels from the AI matcher.
                </p>
                {detail.flagged_excerpts.length === 0 ? (
                  <p className="text-sm text-[var(--mg-muted)]">No excerpts available.</p>
                ) : (
                  detail.flagged_excerpts.map((excerpt) => (
                    <article
                      key={excerpt.response_id}
                      className="border-l-2 border-[var(--mg-accent)] pl-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--mg-accent)]">
                          {excerpt.topic}
                        </span>
                        {excerpt.misconception_code && (
                          <Badge variant="destructive">{excerpt.misconception_code}</Badge>
                        )}
                        {excerpt.reasoning_label && (
                          <Badge variant="outline">{excerpt.reasoning_label}</Badge>
                        )}
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--mg-ink)]">
                        “{excerpt.explanation}”
                      </p>
                      {excerpt.misconception_description && (
                        <p className="mt-1 text-xs text-[var(--mg-muted)]">
                          {excerpt.misconception_description}
                        </p>
                      )}
                    </article>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--mg-muted)]">
                  Recommended remediation
                </h3>
                <ul className="space-y-2 text-sm text-[var(--mg-ink)]">
                  {detail.topics.flatMap((topic) =>
                    topic.recommendations.map((tip, idx) => (
                      <li key={`${topic.topic}-${idx}`} className="border-t border-[var(--mg-line)] pt-2">
                        <span className="font-medium">{topic.topic}:</span> {tip}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
