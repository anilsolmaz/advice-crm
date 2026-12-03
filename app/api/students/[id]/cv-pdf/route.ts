// app/api/students/[id]/cv-pdf/route.ts
import React from "react";
import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { join, resolve } from "path";
import type { DocumentProps } from "@react-pdf/renderer";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, canStaffAccessStudent } from "@/lib/auth/session";
import { isStaff, isStudent } from "@/lib/auth/roles";
import { buildCvDataFromStudent } from "@/lib/cv/buildCvData";
import { ExecutiveCvPdf, type CvPhotoAsset } from "@/lib/cv/ExecutiveCvPdf";
import { toEnglishUpper } from "@/lib/utils/text";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadLocalPhoto(avatarUrl: string | null): Promise<CvPhotoAsset | null> {
  if (!avatarUrl || !avatarUrl.startsWith("/uploads/")) return null;
  try {
    const publicDir = resolve(process.cwd(), "public");
    const targetPath = resolve(join(publicDir, avatarUrl.slice(1)));
    if (!targetPath.startsWith(publicDir)) return null;

    const buffer = await readFile(targetPath);
    if (buffer.length < 8) return null;

    // JPEG magic bytes: FF D8
    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
      return { data: buffer, format: "jpg" };
    }
    // PNG magic bytes: 89 50 4E 47
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { data: buffer, format: "png" };
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const student = await prisma.student.findUnique({
    where: { id: params.id },
    include: {
      user: true,
      profile: true,
      watDetail: true,
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
  }

  const allowed =
    (isStaff(user.role) && canStaffAccessStudent(user, student)) ||
    (isStudent(user.role) && student.userId === user.id);
  if (!allowed) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const cvData = buildCvDataFromStudent(student);
  const photo = await loadLocalPhoto(student.user.avatarUrl);

  const pdfBuffer = await renderToBuffer(
    ExecutiveCvPdf({ data: cvData, photo }) as React.ReactElement<DocumentProps>,
  );

  const safeName =
    toEnglishUpper(student.user.fullName)
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "STUDENT";
  const fileName = `${safeName}_CV_${student.termYear}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
