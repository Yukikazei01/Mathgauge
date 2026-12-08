"use server";

import { revalidatePath } from "next/cache";
import type { ItemBankReviewInput, ItemBankSaveResult, ItemBankSelection } from "./item-bank-contract";
import { getItemBankService } from "./item-bank-service";

export async function saveBankItemReview(id: string, input: ItemBankReviewInput): Promise<ItemBankSaveResult> {
  const path = `/teacher/item-bank/${encodeURIComponent(id)}`;
  const service = await getItemBankService(path);
  const result = await service.saveReview(id, input);
  if (result.status === "saved") {
    revalidatePath(path);
    revalidatePath("/teacher/item-bank");
  }
  return result;
}

export async function reviewCheckedItems(selection: readonly ItemBankSelection[]): Promise<ItemBankSaveResult> {
  const service = await getItemBankService("/teacher/item-bank");
  const result = await service.markCheckedReviewed(selection);
  if (result.status === "saved") {
    revalidatePath("/teacher/item-bank");
    for (const id of Object.keys(result.reviews)) revalidatePath(`/teacher/item-bank/${id}`);
  }
  return result;
}
