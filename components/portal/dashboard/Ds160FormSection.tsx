"use client";

import { useState, useTransition } from "react";
import {
  FileCheck,
  Send,
  CheckCircle2,
  Lock,
  Save,
  Info,
  User,
  Plane,
  Users,
  GraduationCap,
} from "lucide-react";
import { saveStudentDs160Form, type Ds160FormPayload } from "@/actions/portal/ds160";
import { toEnglishUpper } from "@/lib/utils/text";

export interface Ds160PrefillData {
  surname?: string | null;
  givenNames?: string | null;
  maritalStatus?: string | null;
  homeAddress?: string | null;
  homePhone?: string | null;
  passportNumber?: string | null;
  passportIssuingAuthority?: string | null;
  fatherFullName?: string | null;
  motherFullName?: string | null;
  currentUniversity?: string | null;
  currentMajor?: string | null;
  usContactName?: string | null;
  usContactCityState?: string | null;
  intendedArrivalDate?: string | null;
}

interface Props {
  studentId: string;
  initialStatus?: string | null;
  initialConfirmationNo?: string | null;
  initialSevisId?: string | null;
  initialData?: Record<string, any> | null;
  prefill?: Ds160PrefillData;
}

export function Ds160FormSection({
  studentId,
  initialStatus,
  initialConfirmationNo,
  initialSevisId,
  initialData,
  prefill,
}: Props) {
  const [form, setForm] = useState<Ds160FormPayload>({
    surname: initialData?.surname || prefill?.surname || "",
    givenNames: initialData?.givenNames || prefill?.givenNames || "",
    maritalStatus: initialData?.maritalStatus || prefill?.maritalStatus || "SINGLE",
    homeAddress: initialData?.homeAddress || prefill?.homeAddress || "",
    homePhone: initialData?.homePhone || prefill?.homePhone || "",
    passportNumber: initialData?.passportNumber || prefill?.passportNumber || "",
    passportIssuingAuthority:
      initialData?.passportIssuingAuthority || prefill?.passportIssuingAuthority || "",
    lostPassportBefore: initialData?.lostPassportBefore || "NO",

    consulateLocation: initialData?.consulateLocation || "ISTANBUL",
    intendedArrivalDate:
      initialData?.intendedArrivalDate || prefill?.intendedArrivalDate || "",
    intendedLengthOfStay: initialData?.intendedLengthOfStay || "90 DAYS",
    usContactName: initialData?.usContactName || prefill?.usContactName || "",
    usContactAddress: initialData?.usContactAddress || "",
    usContactCityState:
      initialData?.usContactCityState ||
      initialData?.usAddressCity ||
      prefill?.usContactCityState ||
      "",
    usContactPhone: initialData?.usContactPhone || "",
    usContactEmail: initialData?.usContactEmail || "",
    previouslyVisitedUs: initialData?.previouslyVisitedUs || "NO",
    previousUsTravelDetails: initialData?.previousUsTravelDetails || "",
    previousVisaRefused: initialData?.previousVisaRefused || "NO",
    previousVisaRefusalDetails: initialData?.previousVisaRefusalDetails || "",

    fatherFullName: initialData?.fatherFullName || prefill?.fatherFullName || "",
    fatherBirthDate: initialData?.fatherBirthDate || "",
    motherFullName: initialData?.motherFullName || prefill?.motherFullName || "",
    motherBirthDate: initialData?.motherBirthDate || "",
    hasUsRelatives: initialData?.hasUsRelatives || "NO",
    usRelativesDetails: initialData?.usRelativesDetails || "",

    currentUniversity:
      initialData?.currentUniversity || prefill?.currentUniversity || "",
    currentMajor: initialData?.currentMajor || prefill?.currentMajor || "",
    socialMediaHandles: initialData?.socialMediaHandles || "",
    additionalNotes: initialData?.additionalNotes || "",
  });

  const [savedMode, setSavedMode] = useState<"DRAFT" | "SUBMITTED" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function setUpperField(key: keyof Ds160FormPayload, val: string) {
    setForm((prev) => ({ ...prev, [key]: toEnglishUpper(val) }));
  }

  function handleSave(status: "DRAFT" | "SUBMITTED") {
    setErrorMsg(null);
    setSavedMode(null);
    startTransition(async () => {
      const res = await saveStudentDs160Form(studentId, {
        ...form,
        status,
      });
      if (res.success) {
        setSavedMode(status);
      } else {
        setErrorMsg(res.error || "Kayıt sırasında hata oluştu.");
      }
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleSave("SUBMITTED");
  }

  const resolvedStatus = savedMode || initialStatus || "NOT_STARTED";
  const isSubmitted =
    resolvedStatus === "COMPLETED" ||
    resolvedStatus === "SUBMITTED" ||
    resolvedStatus === "APPROVED";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-bold text-brand-900 flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-brand-700" />
            ABD Vizesi DS-160 Bilgi Toplama Formu
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Resmî CEAC vize başvurunuz danışmanınız tarafından bu bilgilerle hazırlanır.
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            isSubmitted
              ? "bg-emerald-100 text-emerald-800"
              : resolvedStatus === "DRAFT"
              ? "bg-brand-100 text-brand-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {isSubmitted
            ? "✓ Danışmana İletildi"
            : resolvedStatus === "DRAFT"
            ? "Taslak Kaydedildi"
            : "Doldurulması Bekleniyor"}
        </span>
      </div>

      {/* Advisor-Locked Official Codes (Read-Only for Student) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
          <Lock className="h-3.5 w-3.5 text-brand-700" />
          <span>Resmî Takip Numaraları (Yalnızca ADVICE Danışmanınız Tarafından Girilir)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <span className="block text-[10px] font-bold uppercase text-slate-400">
              DS-160 Barkod / Onay Numarası
            </span>
            <span className="mt-0.5 block font-mono font-bold text-slate-900">
              {initialConfirmationNo || "Danışmanınız tarafından girilecektir"}
            </span>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <span className="block text-[10px] font-bold uppercase text-slate-400">
              SEVIS Numarası (N00...)
            </span>
            <span className="mt-0.5 block font-mono font-bold text-slate-900">
              {initialSevisId || initialData?.sevisId || "Danışmanınız tarafından girilecektir"}
            </span>
          </div>
        </div>
      </div>

      {/* English Uppercase Info Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs text-brand-900">
        <Info className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Önemli:</strong> Tüm alanlar ABD vize sistemine (CEAC) uyum için otomatik olarak{" "}
          <strong>İNGİLİZCE KARAKTER VE BÜYÜK HARF</strong> formatına dönüştürülür. Pasaportunuzda yazdığı şekliyle eksiksiz doldurunuz.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 text-xs">
        {/* Section 1: Personal & Passport */}
        <div className="space-y-3">
          <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-900 border-b border-slate-100 pb-2">
            <User className="h-4 w-4 text-brand-700" />
            1. Kişisel &amp; Pasaport Bilgileri
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Soyad (Surname - Pasaporttaki) *
              </label>
              <input
                type="text"
                value={form.surname || ""}
                onChange={(e) => setUpperField("surname", e.target.value)}
                placeholder="YILMAZ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Ad (Given Names - Pasaporttaki) *
              </label>
              <input
                type="text"
                value={form.givenNames || ""}
                onChange={(e) => setUpperField("givenNames", e.target.value)}
                placeholder="AHMET CAN"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Medeni Durum</label>
              <select
                value={form.maritalStatus || "SINGLE"}
                onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="SINGLE">SINGLE (Bekar)</option>
                <option value="MARRIED">MARRIED (Evli)</option>
                <option value="DIVORCED">DIVORCED (Boşanmış)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Pasaport Numarası</label>
              <input
                type="text"
                value={form.passportNumber || ""}
                onChange={(e) => setUpperField("passportNumber", e.target.value)}
                placeholder="U12345678"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Pasaportu Veren Makam</label>
              <input
                type="text"
                value={form.passportIssuingAuthority || ""}
                onChange={(e) => setUpperField("passportIssuingAuthority", e.target.value)}
                placeholder="ISTANBUL VALILIGI"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Daha Önce Pasaport Kaybettiniz mi?
              </label>
              <select
                value={form.lostPassportBefore || "NO"}
                onChange={(e) => setForm({ ...form, lostPassportBefore: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="NO">NO (Hayır)</option>
                <option value="YES">YES (Evet)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Telefon Numarası</label>
              <input
                type="tel"
                value={form.homePhone || ""}
                onChange={(e) => setForm({ ...form, homePhone: e.target.value })}
                placeholder="+90 532 000 00 00"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-700">
                İkamet Adresi (İngilizce Karakter)
              </label>
              <input
                type="text"
                value={form.homeAddress || ""}
                onChange={(e) => setUpperField("homeAddress", e.target.value)}
                placeholder="CAFERAGA MAH. MODA CAD. NO:12 KADIKOY ISTANBUL"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Travel & US Contact */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-900 border-b border-slate-100 pb-2">
            <Plane className="h-4 w-4 text-brand-700" />
            2. Seyahat &amp; ABD İletişim / İşveren Bilgileri
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Tercih Edilen Konsolosluk
              </label>
              <select
                value={form.consulateLocation || "ISTANBUL"}
                onChange={(e) => setForm({ ...form, consulateLocation: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="ISTANBUL">ISTANBUL BASKONSOLOSLUGU</option>
                <option value="ANKARA">ANKARA BUYUKELCILIGI</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Planlanan ABD Varış Tarihi
              </label>
              <input
                type="date"
                value={form.intendedArrivalDate || ""}
                onChange={(e) => setForm({ ...form, intendedArrivalDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                ABD Kalış Süresi
              </label>
              <input
                type="text"
                value={form.intendedLengthOfStay || ""}
                onChange={(e) => setUpperField("intendedLengthOfStay", e.target.value)}
                placeholder="90 DAYS"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                ABD İşveren / İletişim Kişisi
              </label>
              <input
                type="text"
                value={form.usContactName || ""}
                onChange={(e) => setUpperField("usContactName", e.target.value)}
                placeholder="CEDAR POINT / SPONSOR"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                ABD Konaklama / İş Şehir &amp; Eyalet
              </label>
              <input
                type="text"
                value={form.usContactCityState || ""}
                onChange={(e) => setUpperField("usContactCityState", e.target.value)}
                placeholder="SANDUSKY, OH"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">ABD İletişim Adresi</label>
              <input
                type="text"
                value={form.usContactAddress || ""}
                onChange={(e) => setUpperField("usContactAddress", e.target.value)}
                placeholder="1 CEDAR POINT DR"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">ABD İletişim Telefonu</label>
              <input
                type="text"
                value={form.usContactPhone || ""}
                onChange={(e) => setForm({ ...form, usContactPhone: e.target.value })}
                placeholder="+1 419 000 0000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">ABD İletişim E-posta</label>
              <input
                type="email"
                value={form.usContactEmail || ""}
                onChange={(e) => setForm({ ...form, usContactEmail: e.target.value })}
                placeholder="hr@employer.com"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Daha Önce ABD&apos;ye Gittiniz mi?
              </label>
              <select
                value={form.previouslyVisitedUs || "NO"}
                onChange={(e) => setForm({ ...form, previouslyVisitedUs: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="NO">NO (Hayır)</option>
                <option value="YES">YES (Evet)</option>
              </select>
            </div>

            {form.previouslyVisitedUs === "YES" && (
              <div className="sm:col-span-3">
                <label className="mb-1 block font-bold text-slate-700">
                  Önceki ABD Seyahati Tarih &amp; Detayları
                </label>
                <input
                  type="text"
                  value={form.previousUsTravelDetails || ""}
                  onChange={(e) => setUpperField("previousUsTravelDetails", e.target.value)}
                  placeholder="J1 2024: 15 JUN 2024 - 15 SEP 2024"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Daha Önce ABD Vize Reddi Aldınız mı?
              </label>
              <select
                value={form.previousVisaRefused || "NO"}
                onChange={(e) => setForm({ ...form, previousVisaRefused: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="NO">NO (Hayır)</option>
                <option value="YES">YES (Evet)</option>
              </select>
            </div>

            {form.previousVisaRefused === "YES" && (
              <div className="sm:col-span-2">
                <label className="mb-1 block font-bold text-slate-700">
                  Vize Reddi Açıklaması (Yıl &amp; Vize Türü)
                </label>
                <input
                  type="text"
                  value={form.previousVisaRefusalDetails || ""}
                  onChange={(e) => setUpperField("previousVisaRefusalDetails", e.target.value)}
                  placeholder="2023 B1/B2 214B"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Family Information */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-900 border-b border-slate-100 pb-2">
            <Users className="h-4 w-4 text-brand-700" />
            3. Aile Bilgileri
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Baba Ad Soyad *</label>
              <input
                type="text"
                value={form.fatherFullName || ""}
                onChange={(e) => setUpperField("fatherFullName", e.target.value)}
                placeholder="MEHMET YILMAZ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Baba Doğum Tarihi *</label>
              <input
                type="date"
                value={form.fatherBirthDate || ""}
                onChange={(e) => setForm({ ...form, fatherBirthDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Anne Ad Soyad *</label>
              <input
                type="text"
                value={form.motherFullName || ""}
                onChange={(e) => setUpperField("motherFullName", e.target.value)}
                placeholder="AYSE YILMAZ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Anne Doğum Tarihi *</label>
              <input
                type="date"
                value={form.motherBirthDate || ""}
                onChange={(e) => setForm({ ...form, motherBirthDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                ABD&apos;de Yaşayan Akrabanız Var mı?
              </label>
              <select
                value={form.hasUsRelatives || "NO"}
                onChange={(e) => setForm({ ...form, hasUsRelatives: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="NO">NO (Hayır)</option>
                <option value="YES">YES (Evet)</option>
              </select>
            </div>

            {form.hasUsRelatives === "YES" && (
              <div className="sm:col-span-3">
                <label className="mb-1 block font-bold text-slate-700">
                  ABD&apos;deki Akraba Ad Soyad / Yakınlık / Statü
                </label>
                <input
                  type="text"
                  value={form.usRelativesDetails || ""}
                  onChange={(e) => setUpperField("usRelativesDetails", e.target.value)}
                  placeholder="ALI YILMAZ - UNCLE - US CITIZEN"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
              </div>
            )}
          </div>
        </div>

        {/* Section 4: Education & Social Media */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-900 border-b border-slate-100 pb-2">
            <GraduationCap className="h-4 w-4 text-brand-700" />
            4. Eğitim, Sosyal Medya &amp; Ek Notlar
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Üniversite Adı</label>
              <input
                type="text"
                value={form.currentUniversity || ""}
                onChange={(e) => setUpperField("currentUniversity", e.target.value)}
                placeholder="ISTANBUL TECHNICAL UNIVERSITY"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Bölüm / Fakülte</label>
              <input
                type="text"
                value={form.currentMajor || ""}
                onChange={(e) => setUpperField("currentMajor", e.target.value)}
                placeholder="COMPUTER ENGINEERING"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-700">
                Sosyal Medya Hesapları (Son 5 Yıl - DS-160 Zorunlu)
              </label>
              <input
                type="text"
                value={form.socialMediaHandles || ""}
                onChange={(e) => setForm({ ...form, socialMediaHandles: e.target.value })}
                placeholder="Instagram: @kullaniciadi, LinkedIn: /in/kullaniciadi, X: @kullaniciadi"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-700">
                Danışmana Ek Notlar (Varsa)
              </label>
              <textarea
                rows={2}
                value={form.additionalNotes || ""}
                onChange={(e) => setUpperField("additionalNotes", e.target.value)}
                placeholder="EKLEMEK ISTEDIGINIZ OZEL BIR BILGI VARSA YAZINIZ..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 uppercase"
              />
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          {savedMode && (
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              {savedMode === "DRAFT"
                ? "DS-160 taslağınız kaydedildi!"
                : "DS-160 bilgileriniz başarıyla kaydedildi ve danışmanınıza iletildi!"}
            </span>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleSave("DRAFT")}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Save className="h-4 w-4 text-slate-500" />
              Taslak Kaydet
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-2 rounded-xl bg-brand-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4 text-sky-400" />
              {isPending ? "Gönderiliyor…" : "DS-160 Formunu Kaydet & Danışmana Gönder"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
