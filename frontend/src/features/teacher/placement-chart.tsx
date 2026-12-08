"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { assessmentPlacements, type AssessmentPlacement } from "@/lib/domain";

export function PlacementChart({ movement }: { movement: readonly AssessmentPlacement[] }) {
  const points = movement.map((placement, index) => ({ position: index, level: assessmentPlacements.indexOf(placement) }));

  return (
    <div className="placement-chart" aria-hidden="true">
      <ResponsiveContainer width="100%" height={224} minWidth={0}>
        <LineChart data={points} margin={{ top: 12, right: 18, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="position" type="number" domain={[0, Math.max(1, movement.length - 1)]}
            ticks={points.map((point) => point.position)} tickFormatter={(value: number) => value === 0 ? "Start" : `Q${value}`}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <YAxis type="number" width={80} domain={[0, 2]} ticks={[0, 1, 2]} interval={0}
            tickFormatter={(value: number) => assessmentPlacements[value] ?? ""}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <Line type="stepAfter" dataKey="level" stroke="var(--primary)" strokeWidth={3}
            dot={{ r: 4, fill: "var(--primary)" }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
