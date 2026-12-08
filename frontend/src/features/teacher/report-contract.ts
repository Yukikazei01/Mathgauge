import { assessmentTopics, type AssessmentTopic } from "@/lib/domain";
import type { EvaluationMode } from "./review-contract";

export const reportTables = {
  sessions: "Sessions",
  responses: "Responses",
  "teacher-reviews": "Teacher reviews",
} as const;

export type ReportTable = keyof typeof reportTables;
export type ReportFilters = {
  table: ReportTable;
  topic?: AssessmentTopic;
  from?: string;
  to?: string;
  mode?: EvaluationMode;
};

export const evidenceQualityLabels = {
  complete: "Complete",
  partial: "Partial",
  missing: "Missing",
  not_applicable: "Not applicable (heuristic)",
} as const;

export type EvidenceQuality = keyof typeof evidenceQualityLabels;
export type QualityCounts = Record<EvidenceQuality, number>;
export type CsvValue = string | number | boolean | null | undefined;

export type ResearchReport = {
  columns: readonly string[];
  rows: readonly (readonly CsvValue[])[];
  quality: QualityCounts;
};

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function readReportFilters(get: (key: string) => unknown): { filters: ReportFilters; error?: string; field?: "from" | "to" } {
  const table = get("table");
  const topic = get("topic");
  const mode = get("mode");
  const from = get("from");
  const to = get("to");
  const filters: ReportFilters = {
    table: table === "responses" || table === "teacher-reviews" ? table : "sessions",
    topic: assessmentTopics.find((entry) => entry === topic),
    mode: mode === "model" || mode === "heuristic" ? mode : undefined,
    from: typeof from === "string" && validDate(from) ? from : undefined,
    to: typeof to === "string" && validDate(to) ? to : undefined,
  };
  if (from && !filters.from) return { filters, field: "from", error: "Enter a valid start date." };
  if (to && !filters.to) return { filters, field: "to", error: "Enter a valid end date." };
  if (filters.from && filters.to && filters.from > filters.to) return { filters, field: "from", error: "The start date must be on or before the end date." };
  return { filters };
}

export function reportQuery(filters: ReportFilters) {
  const query = new URLSearchParams({ table: filters.table });
  if (filters.topic) query.set("topic", filters.topic);
  if (filters.mode) query.set("mode", filters.mode);
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  return query.toString();
}
