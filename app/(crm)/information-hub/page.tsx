// app/(crm)/information-hub/page.tsx
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { InformationHubClient } from "./InformationHubClient";

export const dynamic = "force-dynamic";

export default async function InformationHubPage({
  searchParams,
}: {
  searchParams?: { article?: string };
}) {
  const user = await requireStaff();

  const articles = await prisma.informationHubArticle.findMany({
    where:
      user.role === "ADMIN"
        ? {}
        : {
            OR: [{ status: "PUBLISHED" }, { authorId: user.id }],
          },
    include: {
      author: { select: { fullName: true } },
      updatedBy: { select: { fullName: true } },
    },
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
  });

  return (
    <InformationHubClient
      isAdmin={user.role === "ADMIN"}
      initialArticleId={searchParams?.article}
      articles={articles.map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        content: a.content,
        status: a.status as any,
        visibility: a.visibility as any,
        isPinned: a.isPinned,
        officialLink: a.officialLink,
        expiresAt: a.expiresAt ? a.expiresAt.toISOString().slice(0, 10) : null,
        editorName: a.updatedBy?.fullName || a.author?.fullName || "Operasyon Ekibi",
        updatedAt: a.updatedAt.toISOString(),
        versions: Array.isArray(a.versions) ? (a.versions as any[]) : [],
      }))}
    />
  );
}
