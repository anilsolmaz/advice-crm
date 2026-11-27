// app/(crm)/[program]/marketing/page.tsx
import { requireStaff } from "@/lib/auth/session";
import { BulkMarketingPanel } from "@/components/crm/marketing/BulkMarketingPanel";
import type { Program } from "@prisma/client";

interface Props {
  params: {
    program: string;
  };
}

function resolveProgramFromParam(slug: string): Program | undefined {
  switch (slug) {
    case "wat":
      return "WORK_AND_TRAVEL";
    case "academy":
      return "ACADEMY";
    case "language":
      return "LANGUAGE_SCHOOL";
    case "summer-camp":
      return "SUMMER_CAMP";
    case "visa":
      return "VISA_CONSULTING";
    default:
      return undefined;
  }
}

export default async function MarketingPage({ params }: Props) {
  await requireStaff();
  const program = resolveProgramFromParam(params.program);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">
          Toplu Pazarlama (Aday / Lead Kampanyaları)
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Henüz kayıt olmamış potansiyel adaylara (leadlere) erken kayıt, bilgilendirme ve kampanya mesajları gönderin.
        </p>
      </div>

      <BulkMarketingPanel initialProgram={program} initialAudience="LEADS" />
    </div>
  );
}
