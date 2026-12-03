// app/(crm)/[program]/marketing/page.tsx
import { redirect } from "next/navigation";

export default function MarketingRedirectPage({
  params,
}: {
  params: { program: string };
}) {
  redirect(`/${params.program}/communication?audience=LEADS`);
}
