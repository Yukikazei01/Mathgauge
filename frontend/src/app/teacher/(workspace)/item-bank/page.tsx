import type { Metadata } from "next";
import Link from "next/link";
import { ActionLink, Card, PageHeader } from "@/components/workspace";
import { assessmentTopics, itemDifficultyLabels } from "@/lib/domain";
import { itemBankPath, itemBankStatuses, readItemBankFilters } from "@/features/teacher/item-bank-contract";
import { ItemBankList } from "@/features/teacher/item-bank-list";
import { getItemBankService } from "@/features/teacher/item-bank-service";

export const metadata: Metadata = { title: "Item bank" };

export default async function ItemBankPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = readItemBankFilters(await searchParams);
  const path = itemBankPath(filters);
  const service = await getItemBankService(path);
  const { items, total } = await service.listItems(filters);

  return (
    <>
      <PageHeader title="Item bank" description="Review synthetic assessment items. MATATAG competency descriptions are draft mappings for the demo." />
      <ActionLink href="/teacher/tests" secondary>Create a custom test</ActionLink>
      <Card className="teacher-section">
        <details className="teacher-disclosure" open={path.includes("?")}>
          <summary>Item bank filters</summary>
          <form className="teacher-filter" action="/teacher/item-bank" method="get" aria-label="Filter items">
            <div className="field"><label htmlFor="bank-topic">Topic</label>
              <select id="bank-topic" name="topic" defaultValue={filters.topic ?? ""}>
                <option value="">All topics</option>
                {assessmentTopics.map((topic) => <option key={topic}>{topic}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="bank-grade">Item grade</label>
              <select id="bank-grade" name="grade" defaultValue={filters.grade ?? ""}>
                <option value="">All grades</option>
                <option value="4">Grade 4</option><option value="5">Grade 5</option><option value="6">Grade 6</option>
              </select>
            </div>
            <div className="field"><label htmlFor="bank-difficulty">Difficulty</label>
              <select id="bank-difficulty" name="difficulty" defaultValue={filters.difficulty ?? ""}>
                <option value="">All difficulties</option>
                {Object.entries(itemDifficultyLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="bank-status">Review status</label>
              <select id="bank-status" name="status" defaultValue={filters.status ?? ""}>
                <option value="">All review states</option>
                {itemBankStatuses.map((state) => <option key={state}>{state}</option>)}
              </select>
            </div>
            <div className="teacher-actions">
              <button className="action" type="submit">Apply filters</button>
              <Link className="action action-secondary" href="/teacher/item-bank">Reset filters</Link>
            </div>
          </form>
        </details>
        <p className="field-hint">Showing {items.length} of {total} synthetic items</p>
      </Card>
      <ItemBankList key={path} items={items} filters={filters} />
    </>
  );
}
