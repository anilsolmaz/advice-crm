// app/(crm)/[program]/notifications/page.tsx
import { redirect } from "next/navigation";

export default function ProgramNotificationsRedirectPage({
  params,
}: {
  params: { program: string };
}) {
  redirect(`/${params.program}/communication?audience=STUDENTS`);
}
