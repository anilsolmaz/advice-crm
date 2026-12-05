// app/(crm)/accounting/ledger/page.tsx
import { redirect } from "next/navigation";
import { requireAccounting } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AccountingLedgerRedirectPage() {
  await requireAccounting();
  redirect("/accounting");
}
