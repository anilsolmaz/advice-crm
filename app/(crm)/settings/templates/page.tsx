// app/(crm)/settings/templates/page.tsx
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { EmailTemplatesClient } from "./EmailTemplatesClient";

export const dynamic = "force-dynamic";

export default async function EmailTemplatesPage() {
  await requireAdmin();

  const templates = await prisma.emailTemplate.findMany({
    orderBy: [{ program: "asc" }, { name: "asc" }],
  });

  return (
    <EmailTemplatesClient
      initialTemplates={templates.map((t) => ({
        id: t.id,
        key: t.key,
        name: t.name,
        description: t.description,
        program: t.program,
        subject: t.subject,
        body: t.body,
        variables: t.variables,
        isActive: t.isActive,
        updatedAt: t.updatedAt.toISOString(),
      }))}
    />
  );
}
