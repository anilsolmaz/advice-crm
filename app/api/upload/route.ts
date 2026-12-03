// app/api/upload/route.ts
// Local production file upload handler for documents and student assets
import { NextResponse, type NextRequest } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "doc",
  "docx",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Oturum açmanız gerekiyor." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const studentId = formData.get("studentId") as string | null;
    const rawType =
      (formData.get("type") as string | null) ||
      (formData.get("docType") as string | null) ||
      "OTHER";

    if (!file || !studentId) {
      return NextResponse.json(
        { success: false, error: "Dosya veya öğrenci kimliği eksik." },
        { status: 400 }
      );
    }

    // Prevent path traversal and enforce valid UUID
    if (!UUID_REGEX.test(studentId)) {
      return NextResponse.json(
        { success: false, error: "Geçersiz öğrenci kimliği." },
        { status: 400 }
      );
    }

    if (user.role === "STUDENT") {
      // Prevent IDOR: verify student owns the target studentId
      const ownedStudent = await prisma.student.findFirst({
        where: { id: studentId, userId: user.id },
        select: { id: true },
      });
      if (!ownedStudent) {
        return NextResponse.json(
          { success: false, error: "Bu öğrenci dosyasına yükleme yetkiniz yok." },
          { status: 403 }
        );
      }
    } else {
      const targetStudent = await prisma.student.findUnique({
        where: { id: studentId },
        select: { id: true },
      });
      if (!targetStudent) {
        return NextResponse.json(
          { success: false, error: "Öğrenci bulunamadı." },
          { status: 404 }
        );
      }
    }

    // Restrict uploaded file extensions (blocks HTML/JS/SVG stored XSS)
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          success: false,
          error: "Yalnızca PDF, JPG, PNG, WEBP veya Word (.doc/.docx) dosyaları yüklenebilir.",
        },
        { status: 400 }
      );
    }

    // Limit to 10MB
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: "Dosya boyutu 10 MB sınırını aşıyor." },
        { status: 400 }
      );
    }

    const safeType = rawType.replace(/[^A-Z0-9_]/gi, "").slice(0, 40) || "OTHER";
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const cleanName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const subPath = `uploads/documents/${studentId}/${safeType}`;
    const uploadDir = join(process.cwd(), "public", subPath);

    await mkdir(uploadDir, { recursive: true });

    const fullFilePath = join(uploadDir, cleanName);
    await writeFile(fullFilePath, buffer);

    const fileUrl = `/${subPath}/${cleanName}`;

    return NextResponse.json({
      success: true,
      fileUrl,
      fileName: file.name,
      fileSizeBytes: file.size,
      mimeType: file.type,
    });
  } catch (err: any) {
    console.error("Local file upload error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Dosya kaydedilirken sunucu hatası oluştu." },
      { status: 500 }
    );
  }
}
