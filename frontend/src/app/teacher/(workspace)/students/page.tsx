import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/workspace";
import { assessmentTopics } from "@/lib/domain";
import type { LearnerFilters } from "@/features/teacher/contract";
import { getTeacherService } from "@/features/teacher/service";
import { LearnerTable } from "@/features/teacher/tables";

export const metadata: Metadata = { title: "Learners" };

export default async function LearnersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const filters: LearnerFilters = {
    code: typeof query.code === "string" ? query.code.trim().slice(0, 32) : undefined,
    grade: query.grade === "5" ? 5 : query.grade === "6" ? 6 : undefined,
    topic: assessmentTopics.find((topic) => query.topic === topic),
  };
  const activeCount = Object.values(filters).filter(Boolean).length;
  const params = new URLSearchParams();
  if (filters.code) params.set("code", filters.code);
  if (filters.grade) params.set("grade", String(filters.grade));
  if (filters.topic) params.set("topic", filters.topic);
  const path = "/teacher/students";
  const service = await getTeacherService(activeCount ? `${path}?${params}` : path);
  const learners = await service.listLearners(filters);

  return (
    <>
      <PageHeader title="Learners" description="Find a participant code and open the learner’s mathematics competency profile." />
      <Card className="teacher-section">
        <details key={params.toString()} className="teacher-disclosure" open={activeCount > 0}>
          <summary>{activeCount ? `Filters (${activeCount} active)` : "Filters"}</summary>
          <form method="get" action={path} className="teacher-filter" aria-label="Filter learners">
            <div className="field">
              <label htmlFor="learner-code">Participant code</label>
              <input id="learner-code" name="code" type="search" className="room-code" defaultValue={filters.code} maxLength={32} autoComplete="off" />
            </div>
            <div className="field">
              <label htmlFor="learner-grade">Grade</label>
              <select id="learner-grade" name="grade" defaultValue={filters.grade ?? ""}>
                <option value="">All grades</option>
                <option value="5">Grade 5</option>
                <option value="6">Grade 6</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="learner-topic">Topic assessed</label>
              <select id="learner-topic" name="topic" defaultValue={filters.topic ?? ""}>
                <option value="">All topics</option>
                {assessmentTopics.map((topic) => <option key={topic}>{topic}</option>)}
              </select>
            </div>
            <div className="teacher-actions">
              <button className="action" type="submit">Apply filters</button>
              <Link href={path} className="action action-secondary">Reset filters</Link>
            </div>
          </form>
        </details>
        <p className="field-hint">{learners.length} {learners.length === 1 ? "learner" : "learners"}</p>
        <LearnerTable learners={learners} />
      </Card>
    </>
  );
}
