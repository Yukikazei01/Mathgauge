import { StatusBadge } from "@/components/workspace";
import type { ItemBankStatus } from "./item-bank-contract";

export function ItemBankStatusBadge({ status }: { status: ItemBankStatus }) {
  return <StatusBadge tone={status === "Reviewed" ? "teal" : status === "Revision needed" ? "amber" : "neutral"}>{status}</StatusBadge>;
}
