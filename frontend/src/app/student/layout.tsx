import { EntryHeader } from "@/components/workspace";
import { requireDemoMode } from "@/lib/demo-mode";
import type { ReactNode } from "react";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireDemoMode();
  return (
    <>
      <EntryHeader />
      <main id="main-content" tabIndex={-1} className="entry-main">{children}</main>
    </>
  );
}
