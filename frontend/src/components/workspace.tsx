import { ArrowRight, Calculator } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="MathGauge home">
      <span className="brand-mark"><Calculator size={19} aria-hidden="true" /></span>
      MathGauge
    </Link>
  );
}

export function EntryHeader() {
  return <header className="entry-header"><div className="header-inner"><Brand /></div></header>;
}

export function PageHeader({ title, description, headingId }: { title: string; description?: string; headingId?: string }) {
  return (
    <div className="page-heading">
      <h1 id={headingId} tabIndex={headingId ? -1 : undefined}>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ActionLink({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  return (
    <Link className={secondary ? "action action-secondary" : "action"} href={href}>
      {children}<ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "teal" | "amber" }) {
  return <span className={`status status-${tone}`}>{children}</span>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <Card className="empty-state"><h2>{title}</h2><p>{description}</p></Card>;
}

export function DataTable({ caption, columns, children }: { caption: string; columns: readonly string[]; children: ReactNode }) {
  return (
    <div className="table-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
