import "server-only";

import type { CsvValue, ResearchReport } from "./report-contract";

function csvCell(value: CsvValue) {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return String(value);

  // Spreadsheet apps can interpret quoted strings as formulas after parsing the CSV.
  const startsWithFormula = /^[\s\uFEFF]*[=+@\-＝＋＠－−]/u.test(value) || /^[\t\r\n]/u.test(value);
  const literal = startsWithFormula ? "'" + value : value;
  return '"' + literal.replaceAll('"', '""') + '"';
}

export function researchCsv({ columns, rows }: Pick<ResearchReport, "columns" | "rows">) {
  return [columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
