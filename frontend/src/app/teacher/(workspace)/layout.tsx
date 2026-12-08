import { Brand, StatusBadge } from "@/components/workspace";
import { demoSignOut } from "@/features/teacher/actions";
import { getTeacherDemoAccess } from "@/features/teacher/demo-access";
import { TeacherNavigation } from "@/features/teacher/navigation";
import type { ReactNode } from "react";

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const access = await getTeacherDemoAccess();
  if (access.state !== "signed-in") return <>{children}</>;

  return (
    <div className="teacher-frame">
      <aside className="teacher-sidebar">
        <Brand />
        <TeacherNavigation />
      </aside>
      <main id="main-content" tabIndex={-1} className="teacher-output">
        <div className="teacher-topline">
          <span>Teacher workspace</span>
          <div className="teacher-actions">
            <StatusBadge>{access.role === "administrator" ? "Demo administrator" : "Demo teacher"}</StatusBadge>
            <form action={demoSignOut}><button className="teacher-signout" type="submit">Sign out</button></form>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
