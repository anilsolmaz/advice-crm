// app/(crm)/accounting/denetim/page.tsx
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { ACCOUNTING_HOME, STAFF_HOME } from "@/lib/auth/roles";
import { fetchFinancialAuditRows } from "@/lib/accounting/financialAuditServer";
import { FinancialAuditPanel } from "@/components/crm/accounting/FinancialAuditPanel";

export const dynamic = "force-dynamic";

export default async function FinancialAuditPage() {
  const user = await requireStaff();
  if (user.role !== "ADMIN") {
    redirect(user.role === "ACCOUNTING" ? ACCOUNTING_HOME : STAFF_HOME);
  }

  const auditEvents = await fetchFinancialAuditRows(1000);

  return <FinancialAuditPanel events={auditEvents} standalone />;
}
