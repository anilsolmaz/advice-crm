// app/(crm)/[program]/communication/page.tsx
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { BulkMarketingPanel } from "@/components/crm/marketing/BulkMarketingPanel";
import { getProgramFromSlug, PROGRAM_TITLES } from "@/lib/utils/programs";
import { ProgramBadge } from "@/components/crm/common/ProgramBadge";
import { PROGRAM_LABELS } from "@/types/crm";

export const dynamic = "force-dynamic";

interface Props {
  params: {
    program: string;
  };
  searchParams?: {
    audience?: string;
  };
}

export default async function ProgramCommunicationPage({
  params,
  searchParams,
}: Props) {
  const user = await requireStaff();
  if (user.role === "ACCOUNTING") {
    redirect("/accounting/ledger");
  }

  const program = getProgramFromSlug(params.program) ?? undefined;
  const title =
    PROGRAM_TITLES[params.program] || (program ? PROGRAM_LABELS[program] : "");
  const initialAudience =
    searchParams?.audience?.toUpperCase() === "LEADS" ? "LEADS" : "STUDENTS";

  return (
    <div className="space-y-6">
      <div>
        {program && (
          <div className="flex items-center gap-2 mb-2">
            <ProgramBadge program={program} showIcon size="md" />
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {title ? `${title} — ` : ""}Toplu İletişim (Öğrenci &amp; Aday Duyuruları)
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Kayıtlı öğrencilere operasyonel duyurular (DS-160, vize, oryantasyon) veya potansiyel adaylara (leadlere) kampanya SMS / E-posta gönderin.
        </p>
      </div>

      <BulkMarketingPanel
        initialProgram={program}
        initialAudience={initialAudience}
      />
    </div>
  );
}
