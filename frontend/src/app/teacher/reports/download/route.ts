import { researchCsv } from "@/features/teacher/csv";
import { getTeacherDemoAccess } from "@/features/teacher/demo-access";
import { readReportFilters, reportQuery } from "@/features/teacher/report-contract";
import { getTeacherService } from "@/features/teacher/service";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const access = await getTeacherDemoAccess();
  if (access.state !== "signed-in") {
    return Response.json({ error: "Teacher session required." }, { status: access.state === "forbidden" ? 403 : 401, headers: privateHeaders });
  }
  if (access.workspace === "unavailable") {
    return Response.json({ error: "Reports are temporarily unavailable." }, { status: 503, headers: privateHeaders });
  }

  const query = new URL(request.url).searchParams;
  const { filters, error } = readReportFilters((key) => {
    const values = query.getAll(key);
    return values.length > 1 ? values : values[0];
  });
  if (error) return Response.json({ error }, { status: 400, headers: privateHeaders });

  const service = await getTeacherService(`/teacher/reports?${reportQuery(filters)}`);
  const report = await service.getResearchReport(filters);
  if (!report.rows.length) return Response.json({ error: "No report rows match these filters." }, { status: 409, headers: privateHeaders });

  return new Response("\uFEFF" + researchCsv(report), {
    headers: {
      ...privateHeaders,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mathgauge-synthetic-${filters.table}.csv"`,
    },
  });
}
