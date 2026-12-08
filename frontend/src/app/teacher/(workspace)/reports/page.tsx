import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader, StatusBadge } from "@/components/workspace";
import { FocusOnRender } from "@/components/focus-on-render";
import { assessmentTopics } from "@/lib/domain";
import { ReportDownload } from "@/features/teacher/report-download";
import { evidenceQualityLabels, readReportFilters, reportQuery, reportTables, type EvidenceQuality } from "@/features/teacher/report-contract";
import { evaluationModeLabels } from "@/features/teacher/review-contract";
import { getTeacherService } from "@/features/teacher/service";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const { filters, error, field } = readReportFilters((key) => query[key]);
  const applied = reportQuery(filters);
  const service = await getTeacherService(`/teacher/reports?${applied}`);
  const report = error ? null : await service.getResearchReport(filters);
  const count = report?.rows.length;

  return (
    <>
      <PageHeader title="Research reports" description="Preview and download synthetic assessment records identified by participant code." />
      <Card className="teacher-section">
        <h2>Report filters</h2>
        <form className="teacher-filter" action="/teacher/reports" method="get" aria-label="Report filters">
          <div className="field"><label htmlFor="report-table">Research table</label>
            <select id="report-table" name="table" defaultValue={filters.table}>
              {Object.entries(reportTables).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="report-topic">Topic</label>
            <select id="report-topic" name="topic" defaultValue={filters.topic ?? ""}>
              <option value="">All topics</option>
              {assessmentTopics.map((topic) => <option key={topic}>{topic}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="report-mode">Evaluation mode</label>
            <select id="report-mode" name="mode" defaultValue={filters.mode ?? ""}>
              <option value="">All modes</option>
              {Object.entries(evaluationModeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="report-from">Session ended from</label>
            <input id="report-from" type="date" name="from" defaultValue={filters.from} aria-invalid={field === "from"} aria-describedby={field === "from" ? "report-date-error report-date-hint" : "report-date-hint"} />
          </div>
          <div className="field"><label htmlFor="report-to">Session ended through</label>
            <input id="report-to" type="date" name="to" defaultValue={filters.to} aria-invalid={field === "to"} aria-describedby={field === "to" ? "report-date-error report-date-hint" : "report-date-hint"} />
          </div>
          <p id="report-date-hint" className="field-hint report-date-hint">Dates are inclusive and use the session’s end date in UTC.</p>
          {error && field && (
            <div className="report-date-hint">
              <p id="report-date-error" className="form-alert" role="alert">{error}</p>
              <FocusOnRender targetId={`report-${field}`} />
            </div>
          )}
          <div className="teacher-actions">
            <button className="action" type="submit">Apply filters</button>
            <Link className="action action-secondary" href="/teacher/reports">Reset filters</Link>
          </div>
        </form>
      </Card>
      <Card className="teacher-section">
        <div className="section-title"><h2>Applied report</h2><StatusBadge>Synthetic records</StatusBadge></div>
        <dl className="summary-list report-selection">
          <div><dt>Table</dt><dd>{reportTables[filters.table]}</dd></div>
          <div><dt>Topic</dt><dd>{filters.topic ?? "All topics"}</dd></div>
          <div><dt>Mode</dt><dd>{filters.mode ? evaluationModeLabels[filters.mode] : "All modes"}</dd></div>
          <div><dt>Session end dates (UTC)</dt><dd>{filters.from ?? "Any start"} to {filters.to ?? "Any end"}</dd></div>
          <div><dt>Row count</dt><dd className="numeric">{count ?? "Unavailable"}</dd></div>
        </dl>
        {count === 0 && <p role="status">No rows match these filters. Change the selection to download a CSV.</p>}
        {report && (
          <div>
            <h3 className="teacher-label">Model evidence quality</h3>
            <p className="field-hint">Counts describe responses represented by this report. Heuristic records are labeled separately.</p>
            <dl className="reasoning-counts">
              {(Object.keys(evidenceQualityLabels) as EvidenceQuality[]).map((quality) => (
                <div key={quality}><dt>{evidenceQualityLabels[quality]}</dt><dd className="numeric">{report.quality[quality]}</dd></div>
              ))}
            </dl>
          </div>
        )}
        <ReportDownload key={applied} query={applied} table={filters.table} unavailable={!count} />
        <p className="field-hint">Apply changes in the filter form to update this preview and its CSV.</p>
      </Card>
    </>
  );
}
