// components/crm/language/LanguageWorkspaceClient.tsx
"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Languages,
  Building2,
  CheckSquare,
  Square,
  Plus,
  Mail,
  Wallet,
  Calendar,
  FileCheck,
  X,
  ExternalLink,
  Search,
  Globe2,
  Clock,
} from "lucide-react";
import {
  updateLanguageInlineStatus,
  saveLanguageEnrollment,
  recordLanguageDirectPayment,
  sendLanguageEnrollmentForm,
  createLanguagePartnerSchool,
  createLanguageTask,
  toggleLanguageTask,
} from "@/actions/crm/language";
import type { Currency } from "@prisma/client";

export interface LanguageStudentRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  advisorName: string;
  partnerSchoolId: string | null;
  schoolName: string | null;
  targetCountry: string | null;
  targetCity: string | null;
  courseType: string | null;
  weeksDuration: number | null;
  startDate: string | null;
  endDate: string | null;
  accommodationType: string | null;
  accommodationProvider: string | null;
  accommodationCheckIn: string | null;
  accommodationCheckOut: string | null;
  stage: string;
  visaStatus: string;
  preRegFee: number | null;
  schoolFee: number | null;
  accommodationFee: number | null;
  feeCurrency: Currency;
  commissionModel: "GROSS_NET" | "COMMISSION_INVOICE";
  grossInvoiceAmount: number | null;
  netInvoiceAmount: number | null;
  grossInvoiceDone: boolean;
  netInvoiceDone: boolean;
  letterOfAcceptanceDone: boolean;
  enrollmentFormSentAt: string | null;
  notes: string | null;
  paidByCurrency: Record<string, number>;
}

export interface LanguagePartnerSchoolItem {
  id: string;
  name: string;
  country: string;
  city: string | null;
  commissionRate: number | null;
  weeklyPrice: number | null;
  currency: Currency;
  programsOffered: string[];
  invoiceInfo: string | null;
  contactEmail: string | null;
  website: string | null;
  notes: string | null;
}

interface Props {
  students: LanguageStudentRow[];
  partnerSchools: LanguagePartnerSchoolItem[];
  tasks: {
    id: string;
    title: string;
    status: string;
    priority: string;
    dueDate: string | null;
    studentName: string | null;
    assignedToName: string;
  }[];
  recentActivities: {
    id: string;
    title: string;
    description: string | null;
    actorName: string;
    studentName: string | null;
    createdAt: string;
  }[];
  initialTab?: string;
}

const STAGES = [
  { key: "NEW_INQUIRY", label: "Yeni talep", color: "bg-slate-100 text-slate-700" },
  { key: "CONTACTED", label: "Görüşüldü", color: "bg-sky-50 text-sky-700" },
  { key: "QUOTED", label: "Teklif verildi", color: "bg-indigo-50 text-indigo-700" },
  { key: "ENROLLED", label: "Kayıt", color: "bg-amber-50 text-amber-800" },
  { key: "VISA", label: "Vize", color: "bg-purple-50 text-purple-700" },
  { key: "STUDYING", label: "Eğitimde", color: "bg-teal-50 text-teal-800" },
  { key: "COMPLETED", label: "Tamamlandı", color: "bg-emerald-50 text-emerald-700" },
];

const VISA_STATUSES = [
  { key: "NOT_STARTED", label: "Başlanmadı", cls: "bg-slate-100 text-slate-600" },
  { key: "PREPARING", label: "Evrak Hazırlanıyor", cls: "bg-amber-50 text-amber-800" },
  { key: "APPLIED", label: "Başvuruldu", cls: "bg-indigo-50 text-indigo-800" },
  { key: "APPROVED", label: "Onaylandı", cls: "bg-emerald-50 text-emerald-700" },
  { key: "REJECTED", label: "Reddedildi", cls: "bg-rose-50 text-rose-700" },
];

const CURRENCY_SYMBOLS: Record<string, string> = {
  GBP: "£",
  EUR: "€",
  USD: "$",
  TRY: "₺",
};

const COUNTRY_VISA_CHECKLISTS: Record<string, string[]> = {
  İngiltere: ["Pasaport", "School Visa Letter (LOA)", "Banka Hesap Dökümü (28 gün)", "Sponsor Dilekçesi", "UKVI Online Form"],
  İrlanda: ["Pasaport", "LOA & Ödeme Makbuzu", "Sağlık Sigortası (PEL)", "Banka Dökümü (€10.000+)", "Niyet Mektubu"],
  Malta: ["Pasaport", "Schengen / Ulusal D Vize Formu", "Okul Kabul & Konaklama Belgesi", "Seyahat Sağlık Sigortası", "Uçak Rezervasyonu"],
  ABD: ["Pasaport", "I-20 Belgesi", "SEVIS I-901 Ödeme Makbuzu", "DS-160 Onay Sayfası", "Sponsor Finansal Döküm"],
  Kanada: ["Pasaport", "LOA (Letter of Acceptance)", "IMM 1294 / TRV Formu", "Niyet Mektubu (SOP)", "Banka & Gelir Belgeleri"],
};

function computeEndDate(startIso: string | null, weeks: number | null) {
  if (!startIso || !weeks || weeks <= 0) return "";
  const d = new Date(startIso);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

function fmtMoney(amount: number, currency: string) {
  return `${CURRENCY_SYMBOLS[currency] || ""}${amount.toLocaleString("tr-TR", {
    maximumFractionDigits: 2,
  })}`;
}

export function LanguageWorkspaceClient({
  students,
  partnerSchools,
  tasks,
  recentActivities,
  initialTab,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"overview" | "schools" | "tasks">(
    initialTab === "schools"
      ? "schools"
      : initialTab === "tasks"
        ? "tasks"
        : "overview",
  );
  const [stageFilter, setStageFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Selected student drawer for editing enrollment / direct payment / visa form
  const [editingStudent, setEditingStudent] = useState<LanguageStudentRow | null>(null);
  const [editForm, setEditForm] = useState({
    partnerSchoolId: "",
    schoolName: "",
    targetCountry: "İngiltere",
    targetCity: "",
    courseType: "Genel İngilizce (20 Ders)",
    weeksDuration: 12,
    startDate: "",
    accommodationType: "Aile Yanı (Tek Kişilik)",
    accommodationProvider: "",
    accommodationCheckIn: "",
    accommodationCheckOut: "",
    stage: "ENROLLED",
    visaStatus: "NOT_STARTED",
    preRegFee: "",
    schoolFee: "",
    accommodationFee: "",
    feeCurrency: "GBP" as Currency,
    commissionModel: "GROSS_NET" as "GROSS_NET" | "COMMISSION_INVOICE",
    grossInvoiceAmount: "",
    netInvoiceAmount: "",
    grossInvoiceDone: false,
    netInvoiceDone: false,
    letterOfAcceptanceDone: false,
    notes: "",
  });

  // Direct payment form inside drawer
  const [payForm, setPayForm] = useState({
    itemCategory: "SCHOOL" as "PRE_REG" | "SCHOOL" | "ACCOMMODATION",
    amount: "",
    currency: "GBP" as Currency,
    paymentMethod: "BANK_TRANSFER",
    notes: "",
  });

  // Add partner school modal
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [schoolForm, setSchoolForm] = useState({
    name: "",
    country: "İngiltere",
    city: "",
    commissionRate: "25",
    weeklyPrice: "280",
    currency: "GBP" as Currency,
    coursesText: "Genel İngilizce, Yoğun İngilizce, IELTS Hazırlık",
    invoiceInfo: "",
    contactEmail: "",
    website: "",
    notes: "",
  });

  // Add task form
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskStudentId, setNewTaskStudentId] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("");

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function openStudentDrawer(s: LanguageStudentRow) {
    setEditingStudent(s);
    setEditForm({
      partnerSchoolId: s.partnerSchoolId || "",
      schoolName: s.schoolName || "",
      targetCountry: s.targetCountry || "İngiltere",
      targetCity: s.targetCity || "",
      courseType: s.courseType || "Genel İngilizce (20 Ders)",
      weeksDuration: s.weeksDuration || 12,
      startDate: s.startDate || "",
      accommodationType: s.accommodationType || "Aile Yanı",
      accommodationProvider: s.accommodationProvider || "",
      accommodationCheckIn: s.accommodationCheckIn || "",
      accommodationCheckOut: s.accommodationCheckOut || "",
      stage: s.stage || "ENROLLED",
      visaStatus: s.visaStatus || "NOT_STARTED",
      preRegFee: s.preRegFee != null ? String(s.preRegFee) : "",
      schoolFee: s.schoolFee != null ? String(s.schoolFee) : "",
      accommodationFee: s.accommodationFee != null ? String(s.accommodationFee) : "",
      feeCurrency: s.feeCurrency || "GBP",
      commissionModel: s.commissionModel || "GROSS_NET",
      grossInvoiceAmount: s.grossInvoiceAmount != null ? String(s.grossInvoiceAmount) : "",
      netInvoiceAmount: s.netInvoiceAmount != null ? String(s.netInvoiceAmount) : "",
      grossInvoiceDone: s.grossInvoiceDone,
      netInvoiceDone: s.netInvoiceDone,
      letterOfAcceptanceDone: s.letterOfAcceptanceDone,
      notes: s.notes || "",
    });
    setPayForm({
      itemCategory: "SCHOOL",
      amount: "",
      currency: s.feeCurrency || "GBP",
      paymentMethod: "BANK_TRANSFER",
      notes: "",
    });
  }

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const st of STAGES) map[st.key] = 0;
    for (const s of students) {
      map[s.stage] = (map[s.stage] || 0) + 1;
    }
    return map;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (stageFilter && s.stage !== stageFilter) return false;
      if (!q) return true;
      return [s.fullName, s.schoolName || "", s.targetCountry || "", s.advisorName]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [students, stageFilter, search]);

  const totalWeeksSold = useMemo(
    () => students.reduce((acc, s) => acc + (s.weeksDuration || 0), 0),
    [students],
  );

  function handleInlineChange(studentId: string, field: "stage" | "visaStatus", value: string) {
    startTransition(async () => {
      await updateLanguageInlineStatus({
        studentId,
        ...(field === "stage" ? { stage: value } : { visaStatus: value }),
      });
      notify(field === "visaStatus" ? "Vize durumu güncellendi." : "Aşama güncellendi.");
      router.refresh();
    });
  }

  function handleSaveEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;
    startTransition(async () => {
      const res = await saveLanguageEnrollment({
        studentId: editingStudent.id,
        partnerSchoolId: editForm.partnerSchoolId || null,
        schoolName: editForm.schoolName,
        targetCountry: editForm.targetCountry,
        targetCity: editForm.targetCity,
        courseType: editForm.courseType,
        weeksDuration: editForm.weeksDuration ? Number(editForm.weeksDuration) : null,
        startDate: editForm.startDate || null,
        accommodationType: editForm.accommodationType || null,
        accommodationProvider: editForm.accommodationProvider || null,
        accommodationCheckIn: editForm.accommodationCheckIn || null,
        accommodationCheckOut: editForm.accommodationCheckOut || null,
        stage: editForm.stage,
        visaStatus: editForm.visaStatus,
        preRegFee: editForm.preRegFee ? Number(editForm.preRegFee) : null,
        schoolFee: editForm.schoolFee ? Number(editForm.schoolFee) : null,
        accommodationFee: editForm.accommodationFee ? Number(editForm.accommodationFee) : null,
        feeCurrency: editForm.feeCurrency,
        commissionModel: editForm.commissionModel,
        grossInvoiceAmount: editForm.grossInvoiceAmount
          ? Number(editForm.grossInvoiceAmount)
          : null,
        netInvoiceAmount: editForm.netInvoiceAmount ? Number(editForm.netInvoiceAmount) : null,
        grossInvoiceDone: editForm.grossInvoiceDone,
        netInvoiceDone: editForm.netInvoiceDone,
        letterOfAcceptanceDone: editForm.letterOfAcceptanceDone,
        notes: editForm.notes,
      });
      if (res.success) {
        notify("Dil okulu kayıt ve mali özet güncellendi.");
        setEditingStudent(null);
        router.refresh();
      }
    });
  }

  function handleDirectPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent || !payForm.amount) return;
    startTransition(async () => {
      const res = await recordLanguageDirectPayment({
        studentId: editingStudent.id,
        itemCategory: payForm.itemCategory,
        amount: Number(payForm.amount),
        currency: payForm.currency,
        paymentMethod: payForm.paymentMethod,
        weeksSold: editForm.weeksDuration || null,
        partnerSchoolId: editForm.partnerSchoolId || null,
        notes: payForm.notes,
      });
      if (res.success) {
        setPayForm((p) => ({ ...p, amount: "", notes: "" }));
        notify("Doğrudan ödeme kaydedildi ve muhasebeye işlendi.");
        router.refresh();
      } else {
        notify(res.error || "Ödeme kaydedilemedi.");
      }
    });
  }

  function handleSendEnrollmentForm(studentId: string) {
    startTransition(async () => {
      const res = await sendLanguageEnrollmentForm(studentId);
      if (res.success) {
        notify("Enrollment Formu e-posta ile gönderildi.");
        router.refresh();
      }
    });
  }

  function handleCreateSchool(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createLanguagePartnerSchool({
        name: schoolForm.name,
        country: schoolForm.country,
        city: schoolForm.city,
        commissionRate: schoolForm.commissionRate ? Number(schoolForm.commissionRate) : null,
        weeklyPrice: schoolForm.weeklyPrice ? Number(schoolForm.weeklyPrice) : null,
        currency: schoolForm.currency,
        programsOffered: schoolForm.coursesText.split(",").map((s) => s.trim()),
        invoiceInfo: schoolForm.invoiceInfo,
        contactEmail: schoolForm.contactEmail,
        website: schoolForm.website,
        notes: schoolForm.notes,
      });
      if (res.success) {
        setSchoolModalOpen(false);
        setSchoolForm((p) => ({ ...p, name: "", city: "", invoiceInfo: "", notes: "" }));
        notify("Partner okul eklendi.");
        router.refresh();
      }
    });
  }

  function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    startTransition(async () => {
      await createLanguageTask({
        title: newTaskTitle,
        studentId: newTaskStudentId || null,
        dueDate: newTaskDue || undefined,
      });
      setNewTaskTitle("");
      setNewTaskDue("");
      notify("Görev eklendi.");
      router.refresh();
    });
  }

  const autoEndDate = computeEndDate(editForm.startDate, editForm.weeksDuration);
  const feeTotal =
    (Number(editForm.preRegFee) || 0) +
    (Number(editForm.schoolFee) || 0) +
    (Number(editForm.accommodationFee) || 0);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#0f172a] px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-600">
            DİL OKULLARI OPERASYON MERKEZİ
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Dil Okulları &amp; Partner Okullarımız
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            WAT kalıntılarından arındırılmış dil okulu süreç yönetimi, tablo içi vize takibi, 3 kalemli mali özet ve partner okul tarifeleri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {[
              { id: "overview", label: "Süreç & Kayıtlar", icon: Languages },
              { id: "schools", label: "Partner Okullarımız", icon: Building2 },
              { id: "tasks", label: `Görevler (${tasks.filter((t) => t.status !== "DONE").length})`, icon: CheckSquare },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    tab === item.id
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === "schools" && (
            <button
              type="button"
              onClick={() => setSchoolModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Partner Okul
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: OVERVIEW & REGISTRATION MANAGEMENT TABLE */}
      {tab === "overview" && (
        <>
          {/* 7-Stage Pipeline Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {STAGES.map((st) => {
              const active = stageFilter === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStageFilter(active ? "" : st.key)}
                  className={`rounded-2xl border p-3 text-left transition-all ${
                    active
                      ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-400"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase text-slate-400 truncate">
                    {st.label}
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">
                    {stageCounts[st.key] || 0}
                  </p>
                </button>
              );
            })}
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Aktif Dil Okulu Dosyası</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{students.length}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Toplam Satılan Hafta</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {totalWeeksSold} hafta
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Partner Okul Sayısı</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {partnerSchools.length}
              </p>
            </div>
          </div>

          {/* Registration Management Table + Recent Activity */}
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
            <div className="xl:col-span-3 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">
                  Kayıt Yönetim Tablosu (Vize Durumu Tablodan Güncellenir)
                </h2>
                <div className="relative w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Öğrenci, okul, ülke ara..."
                    className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-y border-slate-100 text-[10px] font-extrabold uppercase text-slate-400">
                      <th className="py-2.5 pr-3">Öğrenci</th>
                      <th className="py-2.5 pr-3">Okul &amp; Ülke</th>
                      <th className="py-2.5 pr-3">Süre &amp; Tarih</th>
                      <th className="py-2.5 pr-3">Süreç Aşaması</th>
                      <th className="py-2.5 pr-3">Vize Durumu</th>
                      <th className="py-2.5 pr-3">3 Kalem Mali Özet</th>
                      <th className="py-2.5 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                          Dil okulu öğrencisi bulunamadı.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((s) => {
                        const total3 =
                          (s.preRegFee || 0) + (s.schoolFee || 0) + (s.accommodationFee || 0);
                        return (
                          <tr key={s.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-3">
                              <button
                                type="button"
                                onClick={() => openStudentDrawer(s)}
                                className="font-bold text-slate-900 hover:text-emerald-700 hover:underline text-left"
                              >
                                {s.fullName}
                              </button>
                              <p className="text-[11px] text-slate-400">{s.advisorName}</p>
                            </td>
                            <td className="py-3 pr-3">
                              <p className="font-bold text-slate-800">
                                {s.schoolName || "Okul seçilmedi"}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {s.targetCountry || "—"}
                                {s.targetCity ? ` / ${s.targetCity}` : ""}
                              </p>
                            </td>
                            <td className="py-3 pr-3 whitespace-nowrap">
                              <p className="font-bold text-slate-800">
                                {s.weeksDuration ? `${s.weeksDuration} hafta` : "—"}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {s.startDate || "—"} → {s.endDate || "—"}
                              </p>
                            </td>
                            <td className="py-3 pr-3">
                              <select
                                disabled={isPending}
                                value={s.stage}
                                onChange={(e) => handleInlineChange(s.id, "stage", e.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
                              >
                                {STAGES.map((st) => (
                                  <option key={st.key} value={st.key}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 pr-3">
                              <select
                                disabled={isPending}
                                value={s.visaStatus}
                                onChange={(e) =>
                                  handleInlineChange(s.id, "visaStatus", e.target.value)
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
                              >
                                {VISA_STATUSES.map((v) => (
                                  <option key={v.key} value={v.key}>
                                    {v.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 pr-3 whitespace-nowrap">
                              <p className="font-extrabold text-slate-900">
                                {total3 > 0 ? fmtMoney(total3, s.feeCurrency) : "—"}
                              </p>
                              {Object.entries(s.paidByCurrency).map(([cur, amt]) => (
                                <p key={cur} className="text-[10px] font-semibold text-emerald-700">
                                  Ödenen: {fmtMoney(amt, cur)}
                                </p>
                              ))}
                            </td>
                            <td className="py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openStudentDrawer(s)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                              >
                                Yönet
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Activities */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 h-fit">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-emerald-600" />
                Son Hareketler
              </h2>
              {recentActivities.length === 0 ? (
                <p className="text-xs text-slate-400">Henüz hareket kaydı yok.</p>
              ) : (
                <div className="space-y-2.5">
                  {recentActivities.map((act) => (
                    <div
                      key={act.id}
                      className="border-l-2 border-emerald-200 pl-2.5 py-0.5 text-xs"
                    >
                      <p className="font-bold text-slate-800">{act.title}</p>
                      {act.studentName && (
                        <p className="text-[11px] text-slate-500">{act.studentName}</p>
                      )}
                      <p className="text-[10px] text-slate-400">
                        {act.actorName} ·{" "}
                        {new Date(act.createdAt).toLocaleDateString("tr-TR")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: PARTNER OKULLARIMIZ (Kontenjan YOK; komisyon, kurs tipleri, haftalık ücret, fatura bilgisi) */}
      {tab === "schools" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {partnerSchools.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-400">
              Henüz dil okulu partneri eklenmemiş. Sağ üstten &ldquo;Yeni Partner Okul&rdquo; ile ekleyebilirsiniz.
            </div>
          ) : (
            partnerSchools.map((school) => (
              <div
                key={school.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{school.name}</h3>
                    <p className="text-xs text-slate-500">
                      {school.country}
                      {school.city ? ` · ${school.city}` : ""}
                    </p>
                  </div>
                  {school.commissionRate != null && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                      %{school.commissionRate} Komisyon
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {school.weeklyPrice != null && (
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                      Haftalık: {fmtMoney(school.weeklyPrice, school.currency)}
                    </span>
                  )}
                  {school.programsOffered.map((prog) => (
                    <span
                      key={prog}
                      className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                    >
                      {prog}
                    </span>
                  ))}
                </div>

                {school.invoiceInfo && (
                  <p className="rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-600">
                    <strong>Fatura Bilgisi:</strong> {school.invoiceInfo}
                  </p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                  <span>{school.contactEmail || "E-posta tanımlı değil"}</span>
                  {school.website && (
                    <a
                      href={school.website}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-emerald-700 hover:underline"
                    >
                      Web ↗
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: TASKS */}
      {tab === "tasks" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <h2 className="text-sm font-extrabold text-slate-900">Dil Okulu Görevleri</h2>
            {tasks.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">Açık görev bulunmuyor.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {tasks.map((t) => {
                  const done = t.status === "DONE";
                  return (
                    <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () => {
                              await toggleLanguageTask(t.id, !done);
                              router.refresh();
                            })
                          }
                          className={done ? "text-emerald-600" : "text-slate-400"}
                        >
                          {done ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                        <div>
                          <p
                            className={`text-xs font-bold ${
                              done ? "line-through text-slate-400" : "text-slate-900"
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {t.studentName || "Genel"} · {t.assignedToName}
                          </p>
                        </div>
                      </div>
                      {t.dueDate && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                          {t.dueDate}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleCreateTask}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-extrabold text-slate-900">Yeni Görev</h3>
            <input
              required
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Örn: EC Malta LOA belgesini kontrol et"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <select
              value={newTaskStudentId}
              onChange={(e) => setNewTaskStudentId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="">Genel Görev</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Görevi Ekle
            </button>
          </form>
        </div>
      )}

      {/* STUDENT ENROLLMENT, 3-ITEM FINANCE & VISA DRAWER */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
          onClick={() => setEditingStudent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600">
                  DİL OKULU DOSYASI
                </p>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {editingStudent.fullName}
                </h2>
                <p className="text-xs text-slate-500">{editingStudent.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleSendEnrollmentForm(editingStudent.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Enrollment Formu Gönder
                </button>
                <Link
                  href={`/students/${editingStudent.id}`}
                  className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                  title="Tam Profil"
                >
                  <ExternalLink className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveEnrollment} className="space-y-4">
              {/* Program & Automatic End Date */}
              <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                  Okul, Süre &amp; Otomatik Bitiş Tarihi
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Partner Okul
                    </label>
                    <select
                      value={editForm.partnerSchoolId}
                      onChange={(e) => {
                        const found = partnerSchools.find((p) => p.id === e.target.value);
                        setEditForm((prev) => ({
                          ...prev,
                          partnerSchoolId: e.target.value,
                          schoolName: found?.name || prev.schoolName,
                          targetCountry: found?.country || prev.targetCountry,
                          targetCity: found?.city || prev.targetCity,
                          feeCurrency: found?.currency || prev.feeCurrency,
                        }));
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      <option value="">Manuel Okul Adı</option>
                      {partnerSchools.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.country})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Okul Adı
                    </label>
                    <input
                      value={editForm.schoolName}
                      onChange={(e) => setEditForm((p) => ({ ...p, schoolName: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Hafta Sayısı
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={104}
                      value={editForm.weeksDuration}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, weeksDuration: Number(e.target.value) }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Başlangıç Tarihi
                    </label>
                    <input
                      type="date"
                      value={editForm.startDate}
                      onChange={(e) => setEditForm((p) => ({ ...p, startDate: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Otomatik Bitiş Tarihi
                    </label>
                    <input
                      readOnly
                      value={autoEndDate || "Hesaplanıyor"}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-emerald-700"
                    />
                  </div>
                </div>

                {/* Accommodation */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Konaklama Tipi
                    </label>
                    <select
                      value={editForm.accommodationType}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, accommodationType: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      <option value="Aile Yanı">Aile Yanı</option>
                      <option value="Öğrenci Yurdu">Öğrenci Yurdu</option>
                      <option value="Paylaşımlı Ev">Paylaşımlı Ev</option>
                      <option value="Kendi İmkanı">Kendi İmkanı</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Konaklama Sağlayıcı
                    </label>
                    <input
                      value={editForm.accommodationProvider}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, accommodationProvider: e.target.value }))
                      }
                      placeholder="Okul / Casita / AmberStudent..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Konaklama Giriş
                    </label>
                    <input
                      type="date"
                      value={editForm.accommodationCheckIn}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, accommodationCheckIn: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Konaklama Çıkış
                    </label>
                    <input
                      type="date"
                      value={editForm.accommodationCheckOut}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, accommodationCheckOut: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* 3-Item Financial Summary + Two Commission Models */}
              <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                    3 Kalem Mali Özet &amp; Komisyon Modeli
                  </h3>
                  <span className="text-xs font-extrabold text-emerald-700">
                    Toplam: {fmtMoney(feeTotal, editForm.feeCurrency)}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Ön Kayıt
                    </label>
                    <input
                      type="number"
                      value={editForm.preRegFee}
                      onChange={(e) => setEditForm((p) => ({ ...p, preRegFee: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Okul</label>
                    <input
                      type="number"
                      value={editForm.schoolFee}
                      onChange={(e) => setEditForm((p) => ({ ...p, schoolFee: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Konaklama
                    </label>
                    <input
                      type="number"
                      value={editForm.accommodationFee}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, accommodationFee: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Döviz</label>
                    <select
                      value={editForm.feeCurrency}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, feeCurrency: e.target.value as Currency }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                    >
                      <option value="GBP">GBP (£)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="USD">USD ($)</option>
                      <option value="TRY">TRY (₺)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Komisyon Modeli
                    </label>
                    <select
                      value={editForm.commissionModel}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          commissionModel: e.target.value as "GROSS_NET" | "COMMISSION_INVOICE",
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                    >
                      <option value="GROSS_NET">Gross / Net Fatura (Kesinti)</option>
                      <option value="COMMISSION_INVOICE">Komisyon Faturası Kesimi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Gross Tutar
                    </label>
                    <input
                      type="number"
                      value={editForm.grossInvoiceAmount}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, grossInvoiceAmount: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Net Tutar
                    </label>
                    <input
                      type="number"
                      value={editForm.netInvoiceAmount}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, netInvoiceAmount: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editForm.grossInvoiceDone}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, grossInvoiceDone: e.target.checked }))
                      }
                    />
                    Gross Fatura Geldi
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editForm.netInvoiceDone}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, netInvoiceDone: e.target.checked }))
                      }
                    />
                    Net Fatura Ödendi
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editForm.letterOfAcceptanceDone}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, letterOfAcceptanceDone: e.target.checked }))
                      }
                    />
                    LOA (Kabul Mektubu) Alındı
                  </label>
                </div>
              </div>

              {/* Country-based Visa Checklist */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Globe2 className="h-3.5 w-3.5 text-indigo-600" />
                  Ülke Bazlı Vize Evrak Listesi ({editForm.targetCountry || "İngiltere"})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    COUNTRY_VISA_CHECKLISTS[editForm.targetCountry] ||
                    COUNTRY_VISA_CHECKLISTS["İngiltere"]
                  ).map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      <FileCheck className="h-3 w-3 text-emerald-600" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Kayıt &amp; Mali Özeti Kaydet
                </button>
              </div>
            </form>

            {/* Direct Payment Form (No Installments!) */}
            <form
              onSubmit={handleDirectPayment}
              className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
            >
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Doğrudan Ödeme Girişi (Taksitsiz — Muhasebeye Otomatik İşler)
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={payForm.itemCategory}
                  onChange={(e) =>
                    setPayForm((p) => ({
                      ...p,
                      itemCategory: e.target.value as "PRE_REG" | "SCHOOL" | "ACCOMMODATION",
                    }))
                  }
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="PRE_REG">Ön Kayıt</option>
                  <option value="SCHOOL">Okul</option>
                  <option value="ACCOMMODATION">Konaklama</option>
                </select>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={payForm.amount}
                  onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="Tutar"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <select
                  value={payForm.currency}
                  onChange={(e) =>
                    setPayForm((p) => ({ ...p, currency: e.target.value as Currency }))
                  }
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="GBP">GBP (£)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="USD">USD ($)</option>
                  <option value="TRY">TRY (₺)</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={payForm.notes}
                  onChange={(e) => setPayForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Dekont / açıklama notu (opsiyonel)"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Ödemeyi İşle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD PARTNER SCHOOL MODAL */}
      {schoolModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSchoolModalOpen(false)}
        >
          <form
            onSubmit={handleCreateSchool}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Yeni Partner Dil Okulu Ekle
              </h3>
              <button
                type="button"
                onClick={() => setSchoolModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={schoolForm.name}
                onChange={(e) => setSchoolForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Okul Adı (Örn: EC English London) *"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                required
                value={schoolForm.country}
                onChange={(e) => setSchoolForm((p) => ({ ...p, country: e.target.value }))}
                placeholder="Ülke *"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-4 gap-2">
              <input
                value={schoolForm.city}
                onChange={(e) => setSchoolForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="Şehir"
                className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
              <input
                type="number"
                value={schoolForm.commissionRate}
                onChange={(e) => setSchoolForm((p) => ({ ...p, commissionRate: e.target.value }))}
                placeholder="Komisyon %"
                className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
              <input
                type="number"
                value={schoolForm.weeklyPrice}
                onChange={(e) => setSchoolForm((p) => ({ ...p, weeklyPrice: e.target.value }))}
                placeholder="Haftalık Ücret"
                className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
              <select
                value={schoolForm.currency}
                onChange={(e) =>
                  setSchoolForm((p) => ({ ...p, currency: e.target.value as Currency }))
                }
                className="rounded-xl border border-slate-200 px-2 py-2 text-xs"
              >
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="TRY">TRY</option>
              </select>
            </div>
            <input
              value={schoolForm.coursesText}
              onChange={(e) => setSchoolForm((p) => ({ ...p, coursesText: e.target.value }))}
              placeholder="Kurs tipleri (virgülle ayırın)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              value={schoolForm.invoiceInfo}
              onChange={(e) => setSchoolForm((p) => ({ ...p, invoiceInfo: e.target.value }))}
              placeholder="Fatura Bilgileri (Unvan, IBAN / SWIFT, vergi no)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={schoolForm.contactEmail}
                onChange={(e) => setSchoolForm((p) => ({ ...p, contactEmail: e.target.value }))}
                placeholder="İletişim E-postası"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                value={schoolForm.website}
                onChange={(e) => setSchoolForm((p) => ({ ...p, website: e.target.value }))}
                placeholder="Web sitesi (https://...)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSchoolModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Okulu Kaydet
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
