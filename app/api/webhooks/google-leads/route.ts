// app/api/webhooks/google-leads/route.ts
import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Program, LeadSource } from "@prisma/client";

function resolveProgram(programString?: string): Program {
  if (!programString) return "WORK_AND_TRAVEL";
  const normalized = programString.toLowerCase();

  if (normalized.includes("wat") || normalized.includes("work")) return "WORK_AND_TRAVEL";
  if (normalized.includes("akademi") || normalized.includes("academy") || normalized.includes("universite")) return "ACADEMY";
  if (normalized.includes("dil") || normalized.includes("language")) return "LANGUAGE_SCHOOL";
  if (normalized.includes("yaz") || normalized.includes("summer")) return "SUMMER_CAMP";
  if (normalized.includes("vize") || normalized.includes("visa")) return "VISA_CONSULTING";
  return "WORK_AND_TRAVEL";
}

function safeEqual(aRaw: string | undefined, bRaw: string): boolean {
  if (!aRaw) return false;
  const a = Buffer.from(aRaw, "utf8");
  const b = Buffer.from(bRaw, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  try {
    const googleWebhookKey = process.env.GOOGLE_LEADS_WEBHOOK_KEY;
    if (!googleWebhookKey) {
      return NextResponse.json(
        { error: "Google webhook anahtarı yapılandırılmamış." },
        { status: 503 },
      );
    }

    const authHeader =
      request.headers.get("x-webhook-key") || request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const queryKey = searchParams.get("key");

    const providedKey = queryKey || authHeader?.replace(/^Bearer\s+/i, "");

    if (!safeEqual(providedKey, googleWebhookKey)) {
      return NextResponse.json(
        { error: "Yetkisiz istek (Unauthorized token)" },
        { status: 401 },
      );
    }

    const payload = await request.json();

    const fullName =
      payload.user_column_data?.find((c: any) => c.column_id === "FULL_NAME")
        ?.string_value ||
      payload.fullName ||
      payload.name;
    const emailRaw =
      payload.user_column_data?.find((c: any) => c.column_id === "EMAIL")
        ?.string_value || payload.email;
    const phone =
      payload.user_column_data?.find((c: any) => c.column_id === "PHONE_NUMBER")
        ?.string_value ||
      payload.phone ||
      payload.phoneNumber;
    const programRaw = payload.program || payload.campaign_name || payload.adgroup_name;
    const program = resolveProgram(programRaw);

    if (!fullName || !emailRaw || !phone) {
      return NextResponse.json(
        { error: "Eksik bilgi: fullName, email ve phone zorunludur." },
        { status: 400 },
      );
    }

    const email = String(emailRaw).trim().toLowerCase();

    const existingLead = await prisma.lead.findFirst({
      where: { email },
    });

    let leadId = "";
    if (existingLead) {
      const updateNote = `Google Ads Lead Form güncellendi. Kampanya: ${payload.campaign_name || "Google Arama"}`;
      const mergedNotes = existingLead.notes
        ? `${existingLead.notes}\n\n${updateNote}`
        : updateNote;
      const updated = await prisma.lead.update({
        where: { id: existingLead.id },
        data: {
          fullName: existingLead.fullName || fullName,
          phone: existingLead.phone || phone,
          notes: mergedNotes,
        },
      });
      leadId = updated.id;
    } else {
      const created = await prisma.lead.create({
        data: {
          fullName,
          email,
          phone,
          program,
          source: "WEBSITE" as LeadSource,
          status: "INTERESTED",
          notes: `Google Ads Webhook ile alındı. Kampanya ID: ${payload.campaign_id || "Direct"}`,
        },
      });
      leadId = created.id;
    }

    return NextResponse.json({
      success: true,
      message: "Lead başarıyla kaydedildi.",
      leadId,
    });
  } catch (error: any) {
    console.error("Google Webhook Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "İşleme hatası" },
      { status: 500 },
    );
  }
}
