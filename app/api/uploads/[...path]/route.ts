// app/api/uploads/[...path]/route.ts
// Authenticated file serving handler for uploaded documents and student assets.
// Prevents public unauthorized access, IDOR across student accounts, and SELinux static-alias 403s.
import { NextResponse, type NextRequest } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { getCurrentUser, canStaffAccessStudent } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Oturum açmanız gerekiyor." },
        { status: 401 },
      );
    }

    const segments = params.path || [];
    if (
      segments.length === 0 ||
      segments.some(
        (seg) =>
          !seg ||
          seg === "." ||
          seg === ".." ||
          seg.includes("..") ||
          seg.includes("/") ||
          seg.includes("\\") ||
          seg.includes("\0"),
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Geçersiz dosya yolu." },
        { status: 400 },
      );
    }

    const baseDir = path.resolve(process.cwd(), "public", "uploads");
    const resolved = path.resolve(baseDir, ...segments);
    if (!resolved.startsWith(baseDir + path.sep)) {
      return NextResponse.json(
        { success: false, error: "Erişim reddedildi." },
        { status: 403 },
      );
    }

    // IDOR check for student role accessing /uploads/documents/<studentId>/...
    if (segments[0] === "documents" && segments[1]) {
      const targetStudentId = segments[1];
      if (!UUID_REGEX.test(targetStudentId)) {
        return NextResponse.json(
          { success: false, error: "Geçersiz öğrenci kimliği." },
          { status: 400 },
        );
      }

      if (user.role === "STUDENT") {
        const owned = await prisma.student.findFirst({
          where: { id: targetStudentId, userId: user.id },
          select: { id: true },
        });
        if (!owned) {
          return NextResponse.json(
            { success: false, error: "Bu belgeyi görüntüleme yetkiniz yok." },
            { status: 403 },
          );
        }
      } else {
        const targetStudent = await prisma.student.findUnique({
          where: { id: targetStudentId },
          select: { program: true, advisorId: true },
        });
        if (!targetStudent || !canStaffAccessStudent(user, targetStudent)) {
          return NextResponse.json(
            { success: false, error: "Bu belgeyi görüntüleme yetkiniz yok." },
            { status: 403 },
          );
        }
      }
    }

    let fileBuffer: Buffer;
    try {
      fileBuffer = await readFile(resolved);
    } catch (err: any) {
      if (err?.code === "ENOENT") {
        return NextResponse.json(
          { success: false, error: "Dosya bulunamadı." },
          { status: 404 },
        );
      }
      throw err;
    }

    const rawFileName = segments[segments.length - 1] || "document";
    const safeFileName = rawFileName.replace(/["\r\n]/g, "_");
    const ext = (rawFileName.split(".").pop() || "").toLowerCase();
    const mimeType = MIME_TYPES[ext] || "application/octet-stream";
    const isDownload = request.nextUrl.searchParams.get("download") === "1";

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${safeFileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err: any) {
    console.error("Authenticated upload serve error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Dosya okunamadı." },
      { status: 500 },
    );
  }
}
