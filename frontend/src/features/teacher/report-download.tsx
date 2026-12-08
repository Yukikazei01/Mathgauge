"use client";

import { Download } from "lucide-react";
import { useRef, useState } from "react";
import type { ReportTable } from "./report-contract";

export function ReportDownload({ query, table, unavailable }: { query: string; table: ReportTable; unavailable: boolean }) {
  const [state, setState] = useState<"idle" | "loading" | "ready" | "failure">("idle");
  const busy = useRef(false);

  async function download() {
    if (busy.current || unavailable) return;
    busy.current = true;
    setState("loading");
    try {
      const response = await fetch(`/teacher/reports/download?${query}`, { cache: "no-store" });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("text/csv")) {
        throw new Error("CSV unavailable");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `mathgauge-synthetic-${table}.csv`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setState("ready");
    } catch {
      setState("failure");
    } finally {
      busy.current = false;
    }
  }

  return (
    <div className="teacher-actions report-download">
      <button type="button" className="action" disabled={unavailable || state === "loading"} onClick={download}>
        <Download size={17} aria-hidden="true" />{state === "loading" ? "Preparing CSV…" : state === "failure" ? "Retry CSV download" : "Download CSV"}
      </button>
      {state === "ready" && <p className="field-hint" role="status">CSV download started.</p>}
      {state === "failure" && <p className="form-alert" role="alert">The CSV couldn’t be downloaded. The applied filters are still selected.</p>}
    </div>
  );
}
