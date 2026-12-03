// app/api/leads/export/route.ts
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { buildGenericExcelBuffer } from "@/lib/excel/exporter";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const body = await request.json();
  const title: string = body.title || "Advice Aday (Lead) Listesi";
  const rows: any[] = Array.isArray(body.rows) ? body.rows : [];

  const buffer = await buildGenericExcelBuffer({
    sheetName: "Adaylar",
    title,
    headers: [
      "Ad Soyad",
      "E-Posta",
      "Telefon",
      "Program",
      "Durum",
      "Kaynak",
      "Şehir",
      "Danışman",
      "Sponsor",
      "Vize Durumu",
      "Arama Sayısı",
      "Son Görüşme Sonucu",
      "Takip Tarihi",
      "Kayıt Tarihi",
      "Notlar",
    ],
    rows: rows.map((r) => [
      r.fullName ?? "",
      r.email ?? "",
      r.phone ?? "",
      r.programLabel ?? r.program ?? "",
      r.statusLabel ?? r.status ?? "",
      r.sourceLabel ?? r.source ?? "",
      r.city ?? "",
      r.advisorName ?? "",
      r.sponsor ?? "",
      r.visaStatus ?? "",
      r.callCount ?? 0,
      r.lastCallOutcome ?? "",
      r.followUpAt ?? "",
      r.createdAt ?? "",
      r.notes ?? "",
    ]),
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Advice_Adaylar.xlsx"`,
    },
  });
}
