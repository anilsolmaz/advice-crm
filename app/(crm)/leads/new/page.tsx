// app/(crm)/leads/new/page.tsx
import { redirect } from "next/navigation";

export default function NewLeadRedirectPage({
  searchParams,
}: {
  searchParams?: { program?: string };
}) {
  const programQuery = searchParams?.program
    ? `&program=${encodeURIComponent(searchParams.program)}`
    : "";
  redirect(`/leads?new=1${programQuery}`);
}
