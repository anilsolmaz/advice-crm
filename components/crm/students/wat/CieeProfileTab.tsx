// components/crm/students/wat/CieeProfileTab.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  AlertCircle,
  Edit3,
  Mail,
  Upload,
  User,
  Phone,
  GraduationCap,
  Plane,
  Save,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/date";
import { formatTurkishPhone } from "@/lib/utils/phone";
import {
  updateWatCieeSection,
  updateStudentAvatar,
} from "@/actions/crm/students";
import { sendMissingProfileEmail } from "@/actions/crm/templates";

interface Props {
  student: any;
}

type SectionKey = "personal" | "contact" | "education" | "program";

function toDateInput(d: any) {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export function CieeProfileTab({ student }: Props) {
  const router = useRouter();
  const profile = student.profile || {};
  const wat = student.watDetail || {};
  const user = student.user || {};

  const [editing, setEditing] = useState<SectionKey | null>(null);
  const [isPending, startTransition] = useTransition();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Check completion of each CIEE section
  const personalComplete = Boolean(
    profile.nationalId &&
      profile.dateOfBirth &&
      profile.placeOfBirth &&
      profile.gender &&
      profile.passportNumber &&
      profile.passportExpiry,
  );
  const contactComplete = Boolean(
    user.phone &&
      profile.city &&
      profile.addressLine1 &&
      profile.emergencyContactName &&
      profile.emergencyContactPhone,
  );
  const educationComplete = Boolean(
    profile.universityName && profile.fieldOfStudy && profile.universityGpa,
  );
  const programComplete = Boolean(
    wat.englishLevel &&
      wat.canSwim !== null &&
      wat.canSwim !== undefined &&
      wat.jobStartDate &&
      wat.jobEndDate,
  );

  // Editable form states
  const [personalForm, setPersonalForm] = useState({
    fullName: user.fullName || "",
    nationalId: profile.nationalId || "",
    dateOfBirth: toDateInput(profile.dateOfBirth),
    placeOfBirth: profile.placeOfBirth || "",
    gender: profile.gender || "",
    nationality: profile.nationality || "TR",
    passportNumber: profile.passportNumber || "",
    passportIssueDate: toDateInput(profile.passportIssueDate),
    passportExpiry: toDateInput(profile.passportExpiry),
    passportCountry: profile.passportCountry || "TURKEY",
    passportAuthority: (profile.preferences as any)?.passportAuthority || "",
    smokes: wat.smokes === true ? "YES" : wat.smokes === false ? "NO" : "",
    hasDriversLicense:
      wat.hasDriversLicense === true
        ? "YES"
        : wat.hasDriversLicense === false
        ? "NO"
        : "",
  });

  const [contactForm, setContactForm] = useState({
    phone: user.phone || "",
    addressLine1: profile.addressLine1 || "",
    district: profile.district || "",
    city: profile.city || "",
    postalCode: profile.postalCode || "",
    emergencyContactName: profile.emergencyContactName || "",
    emergencyContactRelationship: profile.emergencyContactRelationship || "",
    emergencyContactPhone: profile.emergencyContactPhone || "",
  });

  const [eduForm, setEduForm] = useState({
    universityName: profile.universityName || "",
    fieldOfStudy: profile.fieldOfStudy || "",
    academicLevel: profile.academicLevel || "UNDERGRADUATE",
    universityGpa: profile.universityGpa ? String(profile.universityGpa) : "",
    yearOfStudy: (profile.preferences as any)?.yearOfStudy || "",
    expectedGraduation: (profile.preferences as any)?.expectedGraduation || "",
    holidayStart: (profile.preferences as any)?.holidayStart || "",
    holidayEnd: (profile.preferences as any)?.holidayEnd || "",
  });

  const [programForm, setProgramForm] = useState({
    englishLevel: wat.englishLevel || "",
    canSwim: wat.canSwim === true ? "YES" : wat.canSwim === false ? "NO" : "",
    jobStartDate: toDateInput(wat.jobStartDate),
    jobEndDate: toDateInput(wat.jobEndDate),
    visitedUsBefore:
      wat.visitedUsBefore === true
        ? "YES"
        : wat.visitedUsBefore === false
        ? "NO"
        : "",
    previousVisaRefusal:
      wat.previousVisaRefusal === true
        ? "YES"
        : wat.previousVisaRefusal === false
        ? "NO"
        : "",
    previousUsEmployer: wat.previousUsEmployer || "",
  });

  function showMsg(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function handleSendMissingEmail() {
    const customNote = window.prompt(
      "Eksik profil alanları otomatik tespit edilip öğrenciye e-posta gönderilecek. Eklemek istediğiniz özel bir not varsa yazın (opsiyonel):",
      "",
    );
    if (customNote === null) return;
    startTransition(async () => {
      const res = await sendMissingProfileEmail(student.id, customNote);
      if (res.success) {
        showMsg(
          `Eksik bilgi e-postası gönderildi (${res.missingCount ?? 0} eksik alan listelendi).`,
        );
      } else {
        showMsg(res.error || "Gönderilemedi.");
      }
    });
  }

  async function handlePhotoUpload(file: File) {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("studentId", student.id);
      fd.append("docType", "PHOTO");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.success && json.fileUrl) {
        await updateStudentAvatar(student.id, json.fileUrl);
        showMsg("Öğrenci fotoğrafı güncellendi.");
        router.refresh();
      }
    } finally {
      setUploadingPhoto(false);
    }
  }

  function saveSection(key: SectionKey) {
    startTransition(async () => {
      let payload: any = {};
      if (key === "personal") {
        payload = {
          user: { fullName: personalForm.fullName },
          profile: {
            nationalId: personalForm.nationalId,
            dateOfBirth: personalForm.dateOfBirth || undefined,
            placeOfBirth: personalForm.placeOfBirth,
            gender: personalForm.gender || null,
            nationality: personalForm.nationality || "TR",
            passportNumber: personalForm.passportNumber || null,
            passportIssueDate: personalForm.passportIssueDate || null,
            passportExpiry: personalForm.passportExpiry || null,
            passportCountry: personalForm.passportCountry || null,
            preferences: {
              ...(profile.preferences || {}),
              passportAuthority: personalForm.passportAuthority || null,
            },
          },
          wat: {
            smokes:
              personalForm.smokes === "YES"
                ? true
                : personalForm.smokes === "NO"
                ? false
                : null,
            hasDriversLicense:
              personalForm.hasDriversLicense === "YES"
                ? true
                : personalForm.hasDriversLicense === "NO"
                ? false
                : null,
          },
        };
      } else if (key === "contact") {
        payload = {
          user: { phone: contactForm.phone },
          profile: {
            addressLine1: contactForm.addressLine1 || null,
            district: contactForm.district || null,
            city: contactForm.city || null,
            postalCode: contactForm.postalCode || null,
            emergencyContactName: contactForm.emergencyContactName || null,
            emergencyContactRelationship:
              contactForm.emergencyContactRelationship || null,
            emergencyContactPhone: contactForm.emergencyContactPhone || null,
          },
        };
      } else if (key === "education") {
        payload = {
          profile: {
            universityName: eduForm.universityName || null,
            fieldOfStudy: eduForm.fieldOfStudy || null,
            academicLevel: eduForm.academicLevel || "UNDERGRADUATE",
            universityGpa: eduForm.universityGpa,
            preferences: {
              ...(profile.preferences || {}),
              yearOfStudy: eduForm.yearOfStudy,
              expectedGraduation: eduForm.expectedGraduation,
              holidayStart: eduForm.holidayStart,
              holidayEnd: eduForm.holidayEnd,
            },
          },
        };
      } else if (key === "program") {
        payload = {
          wat: {
            englishLevel: programForm.englishLevel || null,
            canSwim:
              programForm.canSwim === "YES"
                ? true
                : programForm.canSwim === "NO"
                ? false
                : null,
            jobStartDate: programForm.jobStartDate || null,
            jobEndDate: programForm.jobEndDate || null,
            visitedUsBefore:
              programForm.visitedUsBefore === "YES"
                ? true
                : programForm.visitedUsBefore === "NO"
                ? false
                : null,
            previousVisaRefusal:
              programForm.previousVisaRefusal === "YES"
                ? true
                : programForm.previousVisaRefusal === "NO"
                ? false
                : null,
            previousUsEmployer: programForm.previousUsEmployer || null,
          },
        };
      }

      const res = await updateWatCieeSection(student.id, payload);
      if (res.success) {
        setEditing(null);
        showMsg("Bölüm bilgileri kaydedildi ve CV / Raporlamaya yansıdı.");
        router.refresh();
      }
    });
  }

  const completedCount = [
    personalComplete,
    contactComplete,
    educationComplete,
    programComplete,
  ].filter(Boolean).length;

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="relative">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-12 w-12 rounded-xl object-cover border border-slate-200"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 border border-slate-200">
                <User className="h-6 w-6" />
              </div>
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-brand-900">
              Profil &amp; Kimlik Bilgileri (CIEE Formatı)
            </h3>
            <p className="text-xs text-slate-500">
              Tamamlanan bölüm:{" "}
              <strong className="text-slate-800">{completedCount} / 4</strong> ·
              Öğrenci portalından girilen bilgiler anlık olarak burada görünür.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors">
            <Upload className="h-3.5 w-3.5 text-brand-600" />
            {uploadingPhoto ? "Yükleniyor…" : "Fotoğraf Yükle"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingPhoto}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePhotoUpload(f);
              }}
            />
          </label>

          <button
            type="button"
            disabled={isPending}
            onClick={handleSendMissingEmail}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors shadow-xs"
          >
            <Mail className="h-3.5 w-3.5" />
            Eksik Bilgileri Doldur / Düzelt Maili Gönder
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          {toast}
        </div>
      )}

      {/* 1. KİŞİSEL BİLGİLER */}
      <CieeCard
        title="1. KİŞİSEL BİLGİLER & PASAPORT"
        icon={User}
        complete={personalComplete}
        isEditing={editing === "personal"}
        onToggleEdit={() =>
          setEditing(editing === "personal" ? null : "personal")
        }
        onSave={() => saveSection("personal")}
        isPending={isPending}
        viewContent={
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <Field label="Ad Soyad" value={user.fullName} />
            <Field label="TC Kimlik No" value={profile.nationalId} />
            <Field
              label="Doğum Tarihi"
              value={profile.dateOfBirth ? formatDate(profile.dateOfBirth) : null}
            />
            <Field label="Doğum Yeri" value={profile.placeOfBirth} />
            <Field label="Cinsiyet" value={profile.gender} />
            <Field label="Pasaport No" value={profile.passportNumber} />
            <Field label="Pasaportu Veren Makam" value={(profile.preferences as any)?.passportAuthority} />
            <Field
              label="Pasaport Bitiş"
              value={
                profile.passportExpiry ? formatDate(profile.passportExpiry) : null
              }
            />
            <Field
              label="Sigara / Ehliyet"
              value={`${wat.smokes === true ? "Sigara: Evet" : wat.smokes === false ? "Sigara: Hayır" : "—"} · ${wat.hasDriversLicense === true ? "Ehliyet: Var" : wat.hasDriversLicense === false ? "Ehliyet: Yok" : "—"}`}
            />
          </div>
        }
        editContent={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <Input
              label="Ad Soyad"
              value={personalForm.fullName}
              onChange={(v) => setPersonalForm({ ...personalForm, fullName: v })}
            />
            <Input
              label="TC Kimlik No"
              value={personalForm.nationalId}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, nationalId: v })
              }
            />
            <Input
              label="Doğum Tarihi"
              type="date"
              value={personalForm.dateOfBirth}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, dateOfBirth: v })
              }
            />
            <Input
              label="Doğum Yeri"
              value={personalForm.placeOfBirth}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, placeOfBirth: v })
              }
            />
            <Select
              label="Cinsiyet"
              value={personalForm.gender}
              onChange={(v) => setPersonalForm({ ...personalForm, gender: v })}
              options={[
                ["", "Seçiniz"],
                ["Kadın", "Kadın"],
                ["Erkek", "Erkek"],
              ]}
            />
            <Input
              label="Pasaport No"
              value={personalForm.passportNumber}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, passportNumber: v })
              }
            />
            <Input
              label="Pasaportu Veren Makam"
              value={personalForm.passportAuthority}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, passportAuthority: v })
              }
            />
            <Input
              label="Pasaport Veriliş"
              type="date"
              value={personalForm.passportIssueDate}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, passportIssueDate: v })
              }
            />
            <Input
              label="Pasaport Bitiş"
              type="date"
              value={personalForm.passportExpiry}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, passportExpiry: v })
              }
            />
            <Select
              label="Sigara Kullanımı"
              value={personalForm.smokes}
              onChange={(v) => setPersonalForm({ ...personalForm, smokes: v })}
              options={[
                ["", "Belirtilmedi"],
                ["NO", "Hayır"],
                ["YES", "Evet"],
              ]}
            />
            <Select
              label="Sürücü Ehliyeti"
              value={personalForm.hasDriversLicense}
              onChange={(v) =>
                setPersonalForm({ ...personalForm, hasDriversLicense: v })
              }
              options={[
                ["", "Belirtilmedi"],
                ["YES", "Var"],
                ["NO", "Yok"],
              ]}
            />
          </div>
        }
      />

      {/* 2. İLETİŞİM BİLGİLERİ */}
      <CieeCard
        title="2. İLETİŞİM & ACİL DURUM BİLGİLERİ"
        icon={Phone}
        complete={contactComplete}
        isEditing={editing === "contact"}
        onToggleEdit={() =>
          setEditing(editing === "contact" ? null : "contact")
        }
        onSave={() => saveSection("contact")}
        isPending={isPending}
        viewContent={
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <Field label="E-Posta" value={user.email} />
            <Field label="Telefon" value={user.phone} />
            <Field label="Şehir / İlçe" value={[profile.district, profile.city].filter(Boolean).join(" / ")} />
            <Field label="Adres" value={profile.addressLine1} />
            <Field label="Acil Durum Kişisi" value={profile.emergencyContactName} />
            <Field label="Yakınlık" value={profile.emergencyContactRelationship} />
            <Field label="Acil Telefon" value={profile.emergencyContactPhone} />
          </div>
        }
        editContent={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <Input
              label="Telefon"
              value={contactForm.phone}
              onChange={(v) =>
                setContactForm({ ...contactForm, phone: formatTurkishPhone(v) })
              }
            />
            <Input
              label="Şehir"
              value={contactForm.city}
              onChange={(v) => setContactForm({ ...contactForm, city: v })}
            />
            <Input
              label="İlçe"
              value={contactForm.district}
              onChange={(v) => setContactForm({ ...contactForm, district: v })}
            />
            <div className="sm:col-span-2">
              <Input
                label="Açık Adres"
                value={contactForm.addressLine1}
                onChange={(v) =>
                  setContactForm({ ...contactForm, addressLine1: v })
                }
              />
            </div>
            <Input
              label="Posta Kodu"
              value={contactForm.postalCode}
              onChange={(v) =>
                setContactForm({ ...contactForm, postalCode: v })
              }
            />
            <Input
              label="Acil Durum Kişisi"
              value={contactForm.emergencyContactName}
              onChange={(v) =>
                setContactForm({ ...contactForm, emergencyContactName: v })
              }
            />
            <Input
              label="Yakınlık Derecesi"
              value={contactForm.emergencyContactRelationship}
              onChange={(v) =>
                setContactForm({
                  ...contactForm,
                  emergencyContactRelationship: v,
                })
              }
            />
            <Input
              label="Acil Durum Telefonu"
              value={contactForm.emergencyContactPhone}
              onChange={(v) =>
                setContactForm({
                  ...contactForm,
                  emergencyContactPhone: formatTurkishPhone(v),
                })
              }
            />
          </div>
        }
      />

      {/* 3. EĞİTİM BİLGİLERİ */}
      <CieeCard
        title="3. EĞİTİM BİLGİLERİ"
        icon={GraduationCap}
        complete={educationComplete}
        isEditing={editing === "education"}
        onToggleEdit={() =>
          setEditing(editing === "education" ? null : "education")
        }
        onSave={() => saveSection("education")}
        isPending={isPending}
        viewContent={
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <Field label="Üniversite" value={profile.universityName} />
            <Field label="Fakülte / Bölüm" value={profile.fieldOfStudy} />
            <Field
              label="Sınıf"
              value={(profile.preferences as any)?.yearOfStudy}
            />
            <Field
              label="Not Ortalaması (GPA)"
              value={profile.universityGpa ? String(profile.universityGpa) : null}
            />
            <Field
              label="Tahmini Mezuniyet"
              value={(profile.preferences as any)?.expectedGraduation}
            />
            <Field
              label="Üniversite Tatil Başlangıç"
              value={(profile.preferences as any)?.holidayStart}
            />
            <Field
              label="Üniversite Tatil Bitiş"
              value={(profile.preferences as any)?.holidayEnd}
            />
          </div>
        }
        editContent={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <Input
              label="Üniversite"
              value={eduForm.universityName}
              onChange={(v) => setEduForm({ ...eduForm, universityName: v })}
            />
            <Input
              label="Fakülte / Bölüm"
              value={eduForm.fieldOfStudy}
              onChange={(v) => setEduForm({ ...eduForm, fieldOfStudy: v })}
            />
            <Select
              label="Sınıf"
              value={eduForm.yearOfStudy}
              onChange={(v) => setEduForm({ ...eduForm, yearOfStudy: v })}
              options={[
                ["", "Seçiniz"],
                ["Hazırlık", "Hazırlık"],
                ["1. Sınıf", "1. Sınıf"],
                ["2. Sınıf", "2. Sınıf"],
                ["3. Sınıf", "3. Sınıf"],
                ["4. Sınıf", "4. Sınıf"],
                ["Yüksek Lisans", "Yüksek Lisans"],
              ]}
            />
            <Input
              label="Not Ortalaması (GPA / 4.00)"
              type="number"
              step="0.01"
              value={eduForm.universityGpa}
              onChange={(v) => setEduForm({ ...eduForm, universityGpa: v })}
            />
            <Input
              label="Tahmini Mezuniyet (Yıl/Ay)"
              value={eduForm.expectedGraduation}
              onChange={(v) =>
                setEduForm({ ...eduForm, expectedGraduation: v })
              }
            />
            <Input
              label="Üniversite Tatil Başlangıç"
              type="date"
              value={eduForm.holidayStart}
              onChange={(v) => setEduForm({ ...eduForm, holidayStart: v })}
            />
            <Input
              label="Üniversite Tatil Bitiş"
              type="date"
              value={eduForm.holidayEnd}
              onChange={(v) => setEduForm({ ...eduForm, holidayEnd: v })}
            />
          </div>
        }
      />

      {/* 4. PROGRAM BİLGİLERİ (WAT) */}
      <CieeCard
        title="4. PROGRAM BİLGİLERİ (WORK & TRAVEL)"
        icon={Plane}
        complete={programComplete}
        isEditing={editing === "program"}
        onToggleEdit={() =>
          setEditing(editing === "program" ? null : "program")
        }
        onSave={() => saveSection("program")}
        isPending={isPending}
        viewContent={
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <Field label="İngilizce Seviyesi" value={wat.englishLevel} />
            <Field
              label="Yüzme Biliyor mu?"
              value={
                wat.canSwim === true
                  ? "Evet"
                  : wat.canSwim === false
                  ? "Hayır"
                  : null
              }
            />
            <Field
              label="ABD İş Başlangıç"
              value={wat.jobStartDate ? formatDate(wat.jobStartDate) : null}
            />
            <Field
              label="ABD İş Bitiş"
              value={wat.jobEndDate ? formatDate(wat.jobEndDate) : null}
            />
            <Field
              label="Daha Önce ABD'de Bulundu mu?"
              value={
                wat.visitedUsBefore === true
                  ? "Evet"
                  : wat.visitedUsBefore === false
                  ? "Hayır"
                  : null
              }
            />
            <Field
              label="Daha Önce Vize Reddi Aldı mı?"
              value={
                wat.previousVisaRefusal === true
                  ? "Evet"
                  : wat.previousVisaRefusal === false
                  ? "Hayır"
                  : null
              }
            />
            <div className="col-span-2">
              <Field
                label="Önceki ABD Program / İşveren Bilgisi"
                value={wat.previousUsEmployer}
              />
            </div>
          </div>
        }
        editContent={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <Select
              label="İngilizce Seviyesi"
              value={programForm.englishLevel}
              onChange={(v) =>
                setProgramForm({ ...programForm, englishLevel: v })
              }
              options={[
                ["", "Seçiniz"],
                ["A2", "A2 - Elementary"],
                ["B1", "B1 - Intermediate"],
                ["B2", "B2 - Upper-Intermediate"],
                ["C1", "C1 - Advanced"],
                ["C2", "C2 - Fluent / Native"],
              ]}
            />
            <Select
              label="Yüzme Biliyor mu?"
              value={programForm.canSwim}
              onChange={(v) => setProgramForm({ ...programForm, canSwim: v })}
              options={[
                ["", "Seçiniz"],
                ["YES", "Evet"],
                ["NO", "Hayır"],
              ]}
            />
            <Input
              label="ABD İş Başlangıç Tarihi"
              type="date"
              value={programForm.jobStartDate}
              onChange={(v) =>
                setProgramForm({ ...programForm, jobStartDate: v })
              }
            />
            <Input
              label="ABD İş Bitiş Tarihi"
              type="date"
              value={programForm.jobEndDate}
              onChange={(v) =>
                setProgramForm({ ...programForm, jobEndDate: v })
              }
            />
            <Select
              label="Daha Önce ABD'de Bulundu mu?"
              value={programForm.visitedUsBefore}
              onChange={(v) =>
                setProgramForm({ ...programForm, visitedUsBefore: v })
              }
              options={[
                ["", "Seçiniz"],
                ["NO", "Hayır"],
                ["YES", "Evet"],
              ]}
            />
            <Select
              label="Daha Önce Vize Reddi Aldı mı?"
              value={programForm.previousVisaRefusal}
              onChange={(v) =>
                setProgramForm({ ...programForm, previousVisaRefusal: v })
              }
              options={[
                ["", "Seçiniz"],
                ["NO", "Hayır"],
                ["YES", "Evet"],
              ]}
            />
            <div className="sm:col-span-3">
              <Input
                label="Daha Önce ABD'de Çalıştıysa: Program & İşveren Bilgisi"
                value={programForm.previousUsEmployer}
                placeholder="Örn: 2025 WAT — CIEE — Wilderness Resort, WI"
                onChange={(v) =>
                  setProgramForm({ ...programForm, previousUsEmployer: v })
                }
              />
            </div>
          </div>
        }
      />
    </div>
  );
}

function CieeCard({
  title,
  icon: Icon,
  complete,
  isEditing,
  onToggleEdit,
  onSave,
  isPending,
  viewContent,
  editContent,
}: {
  title: string;
  icon: React.ElementType;
  complete: boolean;
  isEditing: boolean;
  onToggleEdit: () => void;
  onSave: () => void;
  isPending: boolean;
  viewContent: React.ReactNode;
  editContent: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div
        className={cn(
          "flex items-center justify-between px-5 py-3.5 border-b",
          complete ? "bg-emerald-50/40 border-emerald-100" : "bg-amber-50/40 border-amber-100",
        )}
      >
        <div className="flex items-center gap-3">
          {complete ? (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-xs">
              <AlertCircle className="h-4 w-4" />
            </div>
          )}
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-slate-500" />
            <h4 className="text-xs font-extrabold tracking-wide text-slate-800 uppercase">
              {title}
            </h4>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                complete
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800",
              )}
            >
              {complete ? "Tamamlandı" : "Eksik Alan Var"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleEdit}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors",
            isEditing
              ? "bg-slate-200 text-slate-700 hover:bg-slate-300"
              : "bg-brand-700 text-white hover:bg-brand-800",
          )}
        >
          {isEditing ? (
            <>
              <X className="h-3.5 w-3.5" /> Vazgeç
            </>
          ) : (
            <>
              <Edit3 className="h-3.5 w-3.5" /> Düzenle
            </>
          )}
        </button>
      </div>

      <div className="p-5">
        {isEditing ? (
          <div className="space-y-4">
            {editContent}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onToggleEdit}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={onSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-sky-400" />
                {isPending ? "Kaydediliyor…" : "Kaydet"}
              </button>
            </div>
          </div>
        ) : (
          viewContent
        )}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className="mt-0.5 block font-semibold text-slate-800">
        {value ? value : <span className="text-amber-600 italic font-normal">Eksik</span>}
      </span>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
  step,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  step?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-bold text-slate-600">
        {label}
      </label>
      <input
        type={type}
        step={step}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-700 focus:outline-none"
      />
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-bold text-slate-600">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-700 focus:outline-none"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}
