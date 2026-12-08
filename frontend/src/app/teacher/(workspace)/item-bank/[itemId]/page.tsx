import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, StatusBadge } from "@/components/workspace";
import { itemDifficultyLabels } from "@/lib/domain";
import { itemBankPath, readItemBankFilters } from "@/features/teacher/item-bank-contract";
import { ItemBankReviewPanel } from "@/features/teacher/item-bank-review";
import { getItemBankService } from "@/features/teacher/item-bank-service";

export const metadata: Metadata = { title: "Item bank detail" };

export default async function ItemBankDetailPage({
  params, searchParams,
}: {
  params: Promise<{ itemId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ itemId }, query] = await Promise.all([params, searchParams]);
  const filters = readItemBankFilters(query);
  const service = await getItemBankService(itemBankPath(filters, itemId));
  const item = await service.getItem(itemId);
  if (!item) notFound();

  return (
    <>
      <Link className="text-link" href={itemBankPath(filters)}>Back to item bank</Link>
      <PageHeader title={item.id} description={`${item.topic} · Item grade ${item.itemGrade} · ${itemDifficultyLabels[item.difficulty]}`} />
      <div className="review-layout">
        <section className="card teacher-section" aria-labelledby="item-details">
          <div className="section-title"><h2 id="item-details">Item details</h2><StatusBadge>Synthetic sample</StatusBadge></div>
          <p className="math-prompt">{item.prompt}</p>
          <dl className="bank-item-fields">
            <div><dt>MATATAG competency (draft)</dt><dd>{item.competency}</dd></div>
            <div><dt>Answer key</dt><dd>{item.answerKey}</dd></div>
            <div><dt>Expected reasoning</dt><dd>{item.expectedReasoning}</dd></div>
            <div><dt>Accepted answer format</dt><dd>{item.acceptedAnswerFormat.guidance}</dd></div>
          </dl>
        </section>
        <ItemBankReviewPanel key={item.id} id={item.id} initial={item.review} />
      </div>
    </>
  );
}
