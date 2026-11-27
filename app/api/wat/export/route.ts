// app/api/wat/export/route.ts
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { buildGenericExcelBuffer } from "@/lib/excel/exporter";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json({ error: "Yetkisiz erişim" }, { status: 401 });
  }

  const body = await request.json();
  const title: string = body.title || "Advice WAT Öğrenci Listesi";
  const rows: any[] = Array.isArray(body.rows) ? body.rows : [];

  const buffer = await buildGenericExcelBuffer({
    sheetName: "WAT Raporu",
    title,
    headers: [
      "Ad Soyad",
      "Sezon",
      "E-Posta",
      "Telefon",
      "Cinsiyet",
      "Yaş",
      "Üniversite",
      "Bölüm",
      "Sınıf",
      "GPA",
      "İngilizce",
      "Yüzme",
      "Sigara",
      "Öğrenci Belgesi",
      "Önceki ABD",
      "Önceki Vize Reddi",
      "Sponsor",
      "İşveren",
      "Pozisyon",
      "Eyalet",
      "İş Başlangıç",
      "İş Bitiş",
      "Randevu Şehri",
      "Mülakat Tarihi",
      "Grup Mülakatı",
      "Vize Durumu",
      "Danışman",
    ],
    rows: rows.map((r) => [
      r.fullName,
      r.termYear,
      r.email,
      r.phone,
      r.gender,
      r.age ?? "",
      r.universityName,
      r.fieldOfStudy,
      r.yearOfStudy,
      r.gpa ?? "",
      r.englishLevel,
      r.canSwim === true ? "Evet" : r.canSwim === false ? "Hayır" : "",
      r.smokes === true ? "Evet" : r.smokes === false ? "Hayır" : "",
      r.hasStudentCert ? "Var" : "Yok",
      r.visitedUsBefore === true ? "Evet" : r.visitedUsBefore === false ? "Hayır" : "",
      r.previousVisaRefusal === true ? "Evet" : r.previousVisaRefusal === false ? "Hayır" : "",
      r.sponsorName,
      r.employerName,
      r.jobTitle,
      r.employerState,
      r.jobStartDate,
      r.jobEndDate,
      r.visaCity,
      r.visaInterviewDate,
      r.isGroupInterview ? "Evet" : "Hayır",
      r.visaStatus,
      r.advisorName,
    ]),
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Advice_WAT_Rapor.xlsx"`,
    },
  });
}
