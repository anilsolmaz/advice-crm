// actions/crm/information-hub.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth/session";

export async function createHubArticle(input: {
  title: string;
  category: string;
  content: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  visibility: "ALL_STAFF" | "INTERNAL_ONLY";
  isPinned?: boolean;
  officialLink?: string;
  expiresAt?: string;
}) {
  const staff = await requireStaff();
  if (!input.title.trim() || !input.content.trim()) {
    return { success: false, error: "Başlık ve içerik zorunludur." };
  }

  const art = await prisma.informationHubArticle.create({
    data: {
      title: input.title.trim(),
      category: input.category || "IC_PROSEDUR",
      content: input.content,
      status: input.status || "PUBLISHED",
      visibility: input.visibility || "ALL_STAFF",
      isPinned: Boolean(input.isPinned),
      officialLink: input.officialLink?.trim() || null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      authorId: staff.id,
      updatedById: staff.id,
      versions: [
        {
          version: 1,
          updatedAt: new Date().toISOString(),
          updatedBy: staff.fullName,
          title: input.title.trim(),
        },
      ],
    },
  });

  revalidatePath("/information-hub");
  return { success: true, id: art.id };
}

export async function updateHubArticle(input: {
  id: string;
  title: string;
  category: string;
  content: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  visibility: "ALL_STAFF" | "INTERNAL_ONLY";
  officialLink?: string;
  expiresAt?: string;
}) {
  const staff = await requireStaff();
  const existing = await prisma.informationHubArticle.findUnique({
    where: { id: input.id },
  });
  if (!existing) return { success: false, error: "Kayıt bulunamadı." };

  const prevVersions = Array.isArray(existing.versions)
    ? (existing.versions as any[])
    : [];
  const nextVersions = [
    ...prevVersions,
    {
      version: prevVersions.length + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: staff.fullName,
      title: existing.title,
      previousContent: existing.content.slice(0, 500),
    },
  ].slice(-20);

  await prisma.informationHubArticle.update({
    where: { id: input.id },
    data: {
      title: input.title.trim(),
      category: input.category,
      content: input.content,
      status: input.status,
      visibility: input.visibility,
      officialLink: input.officialLink?.trim() || null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      updatedById: staff.id,
      versions: nextVersions,
    },
  });

  revalidatePath("/information-hub");
  return { success: true };
}

export async function toggleHubPin(id: string, isPinned: boolean) {
  await requireStaff();
  await prisma.informationHubArticle.update({
    where: { id },
    data: { isPinned },
  });
  revalidatePath("/information-hub");
  return { success: true };
}

export async function deleteHubArticle(id: string) {
  const staff = await requireStaff();
  if (staff.role !== "ADMIN") {
    return { success: false, error: "Silme yetkisi yalnızca yöneticidedir." };
  }
  await prisma.informationHubArticle.delete({ where: { id } });
  revalidatePath("/information-hub");
  return { success: true };
}
