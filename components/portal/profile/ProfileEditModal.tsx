// components/portal/profile/ProfileEditModal.tsx
"use client";

import { useState, useTransition } from "react";
import { X, AlertCircle, CheckCircle2, ShieldAlert, Info } from "lucide-react";
import type { CRMStudentProfile } from "@/types/crm";
import { submitProfileChangeForApproval } from "@/actions/portal/approvals";
import { formatTurkishPhone } from "@/lib/utils/phone";
import { toEnglishUpper } from "@/lib/utils/text";

interface Props {
  studentId: string;
  profile: CRMStudentProfile | null;
  onClose: () => void;
}

function toDateInput(d?: Date | string | null): string {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export function ProfileEditModal({ studentId, profile, onClose }: Props) {
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const fd = new FormData(e.currentTarget);

    const upperOrNull = (key: string) => {
      const val = ((fd.get(key) as string) || "").trim();
      return val ? toEnglishUpper(val) : null;
    };

    const newData: Record<string, unknown> = {
      passportNumber: upperOrNull("passportNumber"),
      passportCountry: upperOrNull("passportCountry"),
      passportAuthority: upperOrNull("passportAuthority"),
      passportIssueDate: (fd.get("passportIssueDate") as string) || null,
      passportExpiry: (fd.get("passportExpiry") as string) || null,
      addressLine1: upperOrNull("addressLine1"),
      universityName: upperOrNull("universityName"),
      fieldOfStudy: upperOrNull("fieldOfStudy"),
      universityGpa: ((fd.get("universityGpa") as string) || "").trim() || null,
      emergencyContactName: upperOrNull("emergencyContactName"),
      emergencyContactRelationship: upperOrNull("emergencyContactRelationship"),
      emergencyContactPhone: ((fd.get("emergencyContactPhone") as string) || "").trim() || null,
    };

    const oldData: Record<string, unknown> = {
      passportNumber: profile?.passportNumber ?? null,
      passportCountry: profile?.passportCountry ?? null,
      passportAuthority: profile?.passportAuthority ?? null,
      passportIssueDate: toDateInput(profile?.passportIssueDate) || null,
      passportExpiry: toDateInput(profile?.passportExpiry) || null,
      addressLine1: profile?.addressLine1 ?? null,
      universityName: profile?.universityName ?? null,
      fieldOfStudy: profile?.fieldOfStudy ?? null,
      universityGpa: profile?.universityGpa ?? null,
      emergencyContactName: profile?.emergencyContactName ?? null,
      emergencyContactRelationship: profile?.emergencyContactRelationship ?? null,
      emergencyContactPhone: profile?.emergencyContactPhone ?? null,
    };

    startTransition(async () => {
      const res = await submitProfileChangeForApproval(
        studentId,
        "STUDENT_PROFILE",
        oldData,
        newData,
      );

      if (!res.success) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg("Değişiklik talebiniz danışmanınızın onayına başarıyla iletildi!");
        setTimeout(() => {
          onClose();
        }, 1600);
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="flex h-full max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 p-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Profil Bilgilerini Güncelle</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bilgileriniz otomatik olarak BÜYÜK HARF ve İngilizce karakter formatında kaydedilir.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Security / Approval Warning Banner */}
        <div className="bg-amber-50 border-b border-amber-100 px-6 py-3 flex items-start gap-3 text-amber-800 text-xs">
          <ShieldAlert className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <p className="leading-relaxed">
            <strong>Önemli Bilgilendirme:</strong> Yaptığınız değişiklikler danışmanınızın bilgisine ve onayına iletilir. Tüm metin alanları vize ve sponsor formları için otomatik olarak <strong>İNGİLİZCE BÜYÜK HARF</strong> formatına çevrilir.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Pasaport Bilgileri */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pasaport Bilgileri (Pasaportunuzda Yazdığı Gibi)
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-brand-700 font-medium">
                  <Info className="h-3.5 w-3.5" /> Pasaportla birebir eşleşmelidir
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputGroup
                  label="Pasaport Numarası"
                  name="passportNumber"
                  defaultValue={profile?.passportNumber ?? ""}
                  placeholder="U12345678"
                  englishUpper
                />
                <InputGroup
                  label="Pasaportu Veren Ülke"
                  name="passportCountry"
                  defaultValue={profile?.passportCountry ?? "TURKEY"}
                  placeholder="TURKEY"
                  englishUpper
                />
                <InputGroup
                  label="Pasaportu Veren Makam (Issuing Authority)"
                  name="passportAuthority"
                  defaultValue={profile?.passportAuthority ?? ""}
                  placeholder="ISTANBUL VALILIGI / NUFUS MD."
                  englishUpper
                />
                <div className="grid grid-cols-2 gap-3">
                  <InputGroup
                    label="Veriliş Tarihi"
                    name="passportIssueDate"
                    type="date"
                    defaultValue={toDateInput(profile?.passportIssueDate)}
                  />
                  <InputGroup
                    label="Geçerlilik Tarihi"
                    name="passportExpiry"
                    type="date"
                    defaultValue={toDateInput(profile?.passportExpiry)}
                  />
                </div>
              </div>
            </div>

            {/* Adres Bilgisi */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Adres Bilgisi
              </h3>
              <InputGroup
                label="Açık Adres"
                name="addressLine1"
                defaultValue={profile?.addressLine1 ?? ""}
                placeholder="CAFERAGA MAH. MODA CAD. NO:12 KADIKOY ISTANBUL"
                englishUpper
              />
            </div>

            {/* Üniversite & Eğitim */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Eğitim Bilgileri
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputGroup
                  label="Üniversite Adı"
                  name="universityName"
                  defaultValue={profile?.universityName ?? ""}
                  englishUpper
                />
                <InputGroup
                  label="Bölüm"
                  name="fieldOfStudy"
                  defaultValue={profile?.fieldOfStudy ?? ""}
                  englishUpper
                />
                <InputGroup
                  label="Üniversite GPA (Not Ortalaması)"
                  name="universityGpa"
                  defaultValue={profile?.universityGpa ?? ""}
                  placeholder="3.25"
                />
              </div>
            </div>

            {/* Acil Durum İletişim */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Acil Durum İletişim
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputGroup
                  label="İletişim Kişisi Ad Soyad"
                  name="emergencyContactName"
                  defaultValue={profile?.emergencyContactName ?? ""}
                  englishUpper
                />
                <InputGroup
                  label="Yakınlık Derecesi (Anne, Baba vb.)"
                  name="emergencyContactRelationship"
                  defaultValue={profile?.emergencyContactRelationship ?? ""}
                  placeholder="MOTHER / FATHER"
                  englishUpper
                />
                <div className="sm:col-span-2">
                  <InputGroup
                    label="Acil İletişim Telefonu"
                    name="emergencyContactPhone"
                    defaultValue={profile?.emergencyContactPhone ?? ""}
                    placeholder="0532 xxx xx xx"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4 bg-slate-50">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50 transition-colors"
            >
              {isPending ? "Talebiniz Gönderiliyor…" : "Danışman Onayına Gönder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function InputGroup({
  label,
  name,
  type,
  defaultValue,
  placeholder,
  englishUpper,
}: {
  label: string;
  name: string;
  type?: "text" | "date" | "tel";
  defaultValue?: string;
  placeholder?: string;
  englishUpper?: boolean;
}) {
  const isPhone = type === "tel" || name.toLowerCase().includes("phone");
  const resolvedType = type || (isPhone ? "tel" : "text");

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
      <input
        type={resolvedType}
        name={name}
        defaultValue={defaultValue}
        placeholder={isPhone ? placeholder || "(5XX) XXX XX XX" : placeholder}
        onChange={
          isPhone
            ? (e) => {
                e.target.value = formatTurkishPhone(e.target.value);
              }
            : englishUpper
            ? (e) => {
                e.target.value = toEnglishUpper(e.target.value);
              }
            : undefined
        }
        className={`w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 ${
          englishUpper ? "uppercase" : ""
        }`}
      />
    </div>
  );
}
