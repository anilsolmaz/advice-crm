// components/crm/summer/SummerWorkspaceClient.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  Building2,
  User,
  CreditCard,
  FileCheck,
  MapPin,
  Smartphone,
  Plus,
  Download,
  Copy,
  Send,
  Search,
  X,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import {
  SUMMER_DOCS,
  computeInstallmentState,
  formatMoney,
} from "@/lib/summer/constants";
import {
  createSchoolGroup,
  createSummerRegistration,
  confirmSummerInstallment,
  reviewSummerDocument,
  sendSummerContract,
  bulkSendSummerContracts,
} from "@/actions/crm/summer";
import {
  type SummerProgramDTO,
  type SummerAddonDTO,
  type SchoolGroupDTO,
  type SummerRegistrationDTO,
  getPaymentSummary,
  getDocStats,
  isRegistrationComplete,
  buildParentReminderMessage,
  buildTeacherSummary,
  groupCurrencyTotals,
} from "./types";
import { SummerRegistrationDetail } from "./SummerRegistrationDetail";
import { formatDate } from "@/lib/utils/date";
import { formatTurkishPhone } from "@/lib/utils/phone";
import { cn } from "@/lib/utils/cn";

type MainTab =
  | "genel"
  | "ogrenciler"
  | "gruplar"
  | "bireysel"
  | "tahsilat"
  | "evrak"
  | "programlar"
  | "portal";

export function SummerWorkspaceClient({
  programs,
  addons,
  groups,
  registrations,
  initialRegId,
  initialGroupId,
  initialTab,
}: {
  programs: SummerProgramDTO[];
  addons: SummerAddonDTO[];
  groups: SchoolGroupDTO[];
  registrations: SummerRegistrationDTO[];
  initialRegId?: string;
  initialGroupId?: string;
  initialTab?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<MainTab>((initialTab as MainTab) || "genel");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(
    initialGroupId || null,
  );
  const [selectedRegId, setSelectedRegId] = useState<string | null>(
    initialRegId || null,
  );
  const [portalRegId, setPortalRegId] = useState<string>(
    registrations[0]?.id || "",
  );

  // Filters
  const [allSearch, setAllSearch] = useState("");
  const [allType, setAllType] = useState("");
  const [allGroup, setAllGroup] = useState("");
  const [allProg, setAllProg] = useState("");
  const [allStatus, setAllStatus] = useState("");
  const [onlyGroupMissing, setOnlyGroupMissing] = useState(false);
  const [payTab, setPayTab] = useState<
    "gecikmis" | "bildirim" | "yaklasan" | "odendi" | "tumu"
  >("gecikmis");

  // Modals
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showNewReg, setShowNewReg] = useState(false);
  const [copyModal, setCopyModal] = useState<{
    title: string;
    text: string;
    waPhone?: string;
  } | null>(null);
  const [excelModal, setExcelModal] = useState<{
    groupId?: string | null;
    type?: string;
    title: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [newGroupForm, setNewGroupForm] = useState({
    institutionName: "",
    city: "İstanbul",
    institutionType: "Kolej",
    teacherName: "",
    teacherPhone: "",
    programId: programs[0]?.id || "",
    capacity: 20,
    freeRatioRule: "15 öğrenciye 1 ücretsiz refakatçi",
    flightInfo: "",
    visaDocDeadline: "2027-04-01",
  });

  const [newRegForm, setNewRegForm] = useState({
    type: "GROUP" as "GROUP" | "INDIVIDUAL",
    groupId: groups[0]?.id || "",
    programId: programs[0]?.id || "",
    studentName: "",
    studentAge: 14,
    studentGrade: "9. sınıf",
    studentSchool: "",
    guardianName: "",
    guardianPhone: "",
    guardianEmail: "",
  });

  function showToast(m: string) {
    setToast(m);
    setTimeout(() => setToast(null), 3200);
  }

  // Derived metrics
  const allInstRows = registrations.flatMap((r) =>
    r.installments.map((inst) => ({
      r,
      inst,
      state: computeInstallmentState(inst),
    })),
  );
  const lateRows = allInstRows.filter((x) => x.state === "Gecikti");
  const notifiedRows = allInstRows.filter((x) => x.state === "Bildirildi");
  const uploadedDocs = registrations.flatMap((r) =>
    r.docs
      .filter((d) => d.status === "PENDING" && d.id)
      .map((d) => ({ r, d })),
  );
  const unsignedRegs = registrations.filter(
    (r) => r.contract.status !== "SIGNED",
  );
  const completeCount = registrations.filter(isRegistrationComplete).length;

  const paidByCurrency = groupCurrencyTotals(
    registrations.map((r) => ({
      currency: r.currency,
      amount: getPaymentSummary(r).paid,
    })),
  );
  const totalByCurrency = groupCurrencyTotals(
    registrations.map((r) => ({
      currency: r.currency,
      amount: r.totalAmount,
    })),
  );
  const lateByCurrency = groupCurrencyTotals(
    registrations.map((r) => ({
      currency: r.currency,
      amount: getPaymentSummary(r).lateAmt,
    })),
  );

  // Drill-down: Registration Detail View
  const activeReg = selectedRegId
    ? registrations.find((r) => r.id === selectedRegId) || null
    : null;

  if (activeReg) {
    const siblings = registrations.filter(
      (x) => x.groupId === activeReg.groupId,
    );
    const progAddons = addons.filter((a) =>
      a.programIds.includes(activeReg.programId),
    );
    return (
      <SummerRegistrationDetail
        reg={activeReg}
        siblings={siblings}
        availableAddons={progAddons}
        onBack={() => setSelectedRegId(null)}
        onSelectReg={(id) => setSelectedRegId(id)}
        onOpenPortalPreview={(id) => {
          setPortalRegId(id);
          setSelectedRegId(null);
          setTab("portal");
        }}
      />
    );
  }

  // Drill-down: Group Detail View (with 7-Doc Matrix, Teacher Summary, 3-Template Excel)
  const activeGroup = selectedGroupId
    ? groups.find((g) => g.id === selectedGroupId) || null
    : null;

  const navItems: { key: MainTab; label: string; icon: any; badge?: number }[] = [
    { key: "genel", label: "Genel Bakış", icon: LayoutDashboard },
    { key: "ogrenciler", label: "Tüm Öğrenciler", icon: Users },
    { key: "gruplar", label: "Gruplar (Okullar)", icon: Building2 },
    { key: "bireysel", label: "Bireysel Kayıtlar", icon: User },
    {
      key: "tahsilat",
      label: "Taksit & Tahsilat",
      icon: CreditCard,
      badge: lateRows.length || undefined,
    },
    {
      key: "evrak",
      label: "Evrak & Sözleşme",
      icon: FileCheck,
      badge: uploadedDocs.length + notifiedRows.length || undefined,
    },
    { key: "programlar", label: "Programlar & Geziler", icon: MapPin },
    { key: "portal", label: "Veli Portalı (Önizleme)", icon: Smartphone },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="flex flex-wrap items-center gap-1">
          {navItems.map((n) => {
            const Icon = n.icon;
            const active = !activeGroup && tab === n.key;
            return (
              <button
                key={n.key}
                type="button"
                onClick={() => {
                  setSelectedGroupId(null);
                  setTab(n.key);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors",
                  active
                    ? "bg-brand-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{n.label}</span>
                {n.badge && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-extrabold",
                      active
                        ? "bg-amber-400 text-slate-950"
                        : "bg-rose-100 text-rose-700",
                    )}
                  >
                    {n.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowNewGroup(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" /> Okul Grubu
          </button>
          <button
            type="button"
            onClick={() => setShowNewReg(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-brand-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
          >
            <Plus className="h-3.5 w-3.5 text-sky-300" /> Yeni Kayıt
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* GROUP DRILL-DOWN: GRUP DOSYASI + 7-EVRAK MATRİSİ                     */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {activeGroup ? (
        (() => {
          const prog = programs.find((p) => p.id === activeGroup.programId);
          const groupRegsAll = registrations.filter(
            (r) => r.groupId === activeGroup.id,
          );
          const groupRegs = onlyGroupMissing
            ? groupRegsAll.filter((r) => !isRegistrationComplete(r))
            : groupRegsAll;
          const paidSum = groupRegsAll.reduce(
            (s, r) => s + getPaymentSummary(r).paid,
            0,
          );
          const totSum = groupRegsAll.reduce((s, r) => s + r.totalAmount, 0);
          const cur = prog?.currency || "GBP";

          return (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setSelectedGroupId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-900"
              >
                <ArrowLeft className="h-4 w-4" /> Gruplara dön
              </button>

              {/* Hero */}
              <div className="rounded-2xl bg-brand-900 p-5 text-white flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-extrabold">
                    {activeGroup.institutionName}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {activeGroup.city} · {prog?.name} ({prog?.dateRangeText}) ·
                    Öğretmen: {activeGroup.teacherName} ({activeGroup.teacherPhone})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExcelModal({
                        groupId: activeGroup.id,
                        title: activeGroup.institutionName,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" /> Excel Listesi (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCopyModal({
                        title: `Öğretmene Özet — ${activeGroup.teacherName} (Tutar Gizli)`,
                        text: buildTeacherSummary(activeGroup, groupRegsAll),
                        waPhone: activeGroup.teacherPhone,
                      })
                    }
                    className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
                  >
                    Öğretmene Özet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const msgs = groupRegsAll
                        .map(buildParentReminderMessage)
                        .filter(Boolean)
                        .join("\n\n---\n\n");
                      setCopyModal({
                        title: `Toplu Veli Hatırlatma (${activeGroup.institutionName})`,
                        text: msgs || "Eksiği olan veli bulunmuyor.",
                      });
                    }}
                    className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
                  >
                    Toplu Hatırlatma
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewRegForm({
                        ...newRegForm,
                        type: "GROUP",
                        groupId: activeGroup.id,
                        studentSchool: activeGroup.institutionName,
                      });
                      setShowNewReg(true);
                    }}
                    className="rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
                  >
                    + Öğrenci Ekle
                  </button>
                </div>
              </div>

              {/* 4 Meters */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <MeterCard
                  label="Kayıt / Kontenjan"
                  value={`${groupRegsAll.length} / ${activeGroup.capacity}`}
                  pct={(groupRegsAll.length / Math.max(1, activeGroup.capacity)) * 100}
                  color="bg-brand-600"
                />
                <MeterCard
                  label="Sözleşme İmzalı"
                  value={`${groupRegsAll.filter((r) => r.contract.status === "SIGNED").length} / ${groupRegsAll.length}`}
                  pct={
                    (groupRegsAll.filter((r) => r.contract.status === "SIGNED").length /
                      Math.max(1, groupRegsAll.length)) *
                    100
                  }
                  color="bg-brand-600"
                />
                <MeterCard
                  label="Evrak Tamam (7/7)"
                  value={`${groupRegsAll.filter((r) => getDocStats(r).approvedCount === SUMMER_DOCS.length).length} / ${groupRegsAll.length}`}
                  pct={
                    (groupRegsAll.filter((r) => getDocStats(r).approvedCount === SUMMER_DOCS.length)
                      .length /
                      Math.max(1, groupRegsAll.length)) *
                    100
                  }
                  color="bg-amber-500"
                />
                <MeterCard
                  label="Tahsilat"
                  value={`${formatMoney(paidSum, cur)} / ${formatMoney(totSum, cur)}`}
                  pct={(paidSum / Math.max(1, totSum)) * 100}
                  color="bg-emerald-600"
                />
              </div>

              {/* 7-Document Matrix Table */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                  <div className="flex items-center gap-3 text-xs">
                    <h3 className="font-bold text-slate-900">
                      Öğrenci × Evrak Matrisi
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      <strong className="text-emerald-600">✓</strong> onaylı ·{" "}
                      <strong className="text-amber-600">◐</strong> yüklendi ·{" "}
                      <strong className="text-rose-600">✗</strong> reddedildi ·{" "}
                      <strong className="text-slate-400">○</strong> bekleniyor
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={onlyGroupMissing}
                        onChange={(e) => setOnlyGroupMissing(e.target.checked)}
                      />
                      Sadece eksiği olanlar
                    </label>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await bulkSendSummerContracts(activeGroup.id);
                          showToast(`${res.sentCount} imzasız veliye sözleşme gönderildi.`);
                          router.refresh();
                        })
                      }
                      className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-bold text-white hover:bg-brand-800"
                    >
                      İmzasızlara Sözleşme Gönder
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Öğrenci / Veli</th>
                        <th className="px-2 py-2.5">Sözleşme</th>
                        <th className="px-2 py-2.5">Ödeme</th>
                        <th className="px-2 py-2.5 text-center">Form</th>
                        <th className="px-2 py-2.5">Vize</th>
                        <th className="px-2 py-2.5">UKVI</th>
                        {SUMMER_DOCS.map((sd) => (
                          <th
                            key={sd.type}
                            title={sd.label}
                            className="px-1.5 py-2.5 text-center"
                          >
                            {sd.short}
                          </th>
                        ))}
                        <th className="px-2 py-2.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {groupRegs.map((r) => {
                        const p = getPaymentSummary(r);
                        const d = getDocStats(r);
                        const msg = buildParentReminderMessage(r);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedRegId(r.id)}
                                className="font-bold text-slate-900 hover:text-brand-600 hover:underline text-left"
                              >
                                {r.studentName}
                              </button>
                              <p className="text-[10px] text-slate-500">
                                {r.studentAge ? `${r.studentAge} yaş · ` : ""}Veli:{" "}
                                {r.guardianName}
                              </p>
                            </td>
                            <td className="px-2 py-2.5">
                              <ContractPill status={r.contract.status} />
                            </td>
                            <td className="px-2 py-2.5 whitespace-nowrap">
                              <span className="font-bold text-slate-900">
                                {formatMoney(p.paid, r.currency)}
                              </span>
                              <span className="text-slate-400">
                                {" "}
                                / {formatMoney(r.totalAmount, r.currency)}
                              </span>
                              {p.late.length > 0 && (
                                <span className="block text-[10px] font-bold text-rose-600">
                                  {p.late.length} gecikmiş
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2.5 text-center font-bold">
                              {r.form ? (
                                <span className="text-emerald-600">✓</span>
                              ) : (
                                <span className="text-slate-300">○</span>
                              )}
                            </td>
                            <td className="px-2 py-2.5">
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 whitespace-nowrap">
                                {r.ukviStatus}
                              </span>
                            </td>
                            <td className="px-2 py-2.5 font-mono font-bold text-slate-700">
                              {d.ukviUploaded}/{d.ukviTotal}
                            </td>
                            {r.docs.map((doc) => (
                              <td
                                key={doc.type}
                                title={`${doc.label}: ${doc.status}`}
                                className="px-1.5 py-2.5 text-center font-bold"
                              >
                                {doc.status === "APPROVED" ? (
                                  <span className="text-emerald-600">✓</span>
                                ) : doc.status === "PENDING" ? (
                                  <span className="text-amber-500">◐</span>
                                ) : doc.status === "REVISION_REQUESTED" ? (
                                  <span className="text-rose-600">✗</span>
                                ) : (
                                  <span className="text-slate-300">○</span>
                                )}
                              </td>
                            ))}
                            <td className="px-2 py-2.5 text-right">
                              {msg && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCopyModal({
                                      title: `Veli Hatırlatma — ${r.guardianName}`,
                                      text: msg,
                                      waPhone: r.guardianPhone,
                                    })
                                  }
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                                >
                                  Hatırlat
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        <>
          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 1: GENEL BAKIŞ                                              */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "genel" && (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-extrabold text-brand-900">
                  {lateRows.length} gecikmiş taksit, {unsignedRegs.length} imzasız
                  sözleşme, {notifiedRows.length + uploadedDocs.length} onay bekleyen iş
                </h1>
                <p className="text-xs text-slate-500">
                  Yaz Okulları &amp; Geziler · {registrations.length} öğrenci ·{" "}
                  {groups.length} okul grubu
                </p>
              </div>

              {/* KPI Cards (Currency stacked vertically per user preference) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-[11px] font-bold uppercase text-slate-400">
                    Kayıtlı Öğrenci
                  </span>
                  <p className="mt-1 text-2xl font-black text-slate-900">
                    {registrations.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {registrations.filter((r) => r.type === "GROUP").length} grup ·{" "}
                    {registrations.filter((r) => r.type === "INDIVIDUAL").length}{" "}
                    bireysel
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-[11px] font-bold uppercase text-slate-400">
                    Tahsil Edilen
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {paidByCurrency.length > 0 ? (
                      paidByCurrency.map((x) => (
                        <p
                          key={x.currency}
                          className="text-base font-black text-emerald-700 leading-tight"
                        >
                          {formatMoney(x.amount, x.currency)}
                        </p>
                      ))
                    ) : (
                      <p className="text-base font-bold text-slate-400">—</p>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 space-y-0.5">
                    {totalByCurrency.map((x) => (
                      <div key={x.currency}>
                        Toplam: {formatMoney(x.amount, x.currency)}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-[11px] font-bold uppercase text-slate-400">
                    Gecikmiş Taksit
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {lateByCurrency.length > 0 ? (
                      lateByCurrency.map((x) => (
                        <p
                          key={x.currency}
                          className="text-base font-black text-rose-600 leading-tight"
                        >
                          {formatMoney(x.amount, x.currency)}
                        </p>
                      ))
                    ) : (
                      <p className="text-base font-bold text-emerald-600">0</p>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {lateRows.length} gecikmiş taksit
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <span className="text-[11px] font-bold uppercase text-slate-400">
                    Dosyası Tamam Olan
                  </span>
                  <p className="mt-1 text-2xl font-black text-brand-700">
                    {completeCount} / {registrations.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    sözleşme + 7/7 evrak + ödeme güncel
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left: Onay Bekleyenler + Gecikmiş Taksitler */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">
                        Onay Bekleyenler
                      </h2>
                      <span className="text-[11px] text-slate-400">
                        Veli bildirimleri &amp; yüklenen evraklar
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 text-xs">
                      {notifiedRows.map(({ r, inst }) => (
                        <div
                          key={inst.id}
                          className="py-2.5 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {r.guardianName} ödeme bildirdi
                            </p>
                            <p className="text-[11px] text-slate-500">
                              <button
                                type="button"
                                onClick={() => setSelectedRegId(r.id)}
                                className="text-brand-600 hover:underline font-semibold"
                              >
                                {r.studentName}
                              </button>{" "}
                              · {inst.sequence}. taksit ·{" "}
                              {formatMoney(inst.amount, inst.currency)}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await confirmSummerInstallment(inst.id);
                                showToast("Dekont onaylandı.");
                                router.refresh();
                              })
                            }
                            className="rounded-lg bg-violet-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-violet-700"
                          >
                            Dekontu Onayla
                          </button>
                        </div>
                      ))}

                      {uploadedDocs.slice(0, 8).map(({ r, d }) => (
                        <div
                          key={d.id}
                          className="py-2.5 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {d.label} yüklendi
                            </p>
                            <p className="text-[11px] text-slate-500">
                              <button
                                type="button"
                                onClick={() => setSelectedRegId(r.id)}
                                className="text-brand-600 hover:underline font-semibold"
                              >
                                {r.studentName}
                              </button>{" "}
                              · {r.guardianName}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  await reviewSummerDocument(d.id!, "APPROVED");
                                  router.refresh();
                                })
                              }
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              Onayla
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  await reviewSummerDocument(
                                    d.id!,
                                    "REVISION_REQUESTED",
                                    "Görüntü okunaksız",
                                  );
                                  router.refresh();
                                })
                              }
                              className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                            >
                              Reddet
                            </button>
                          </div>
                        </div>
                      ))}

                      {notifiedRows.length === 0 && uploadedDocs.length === 0 && (
                        <p className="py-4 text-center text-slate-400">
                          Onay bekleyen iş yok.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">
                        Gecikmiş Taksitler
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab("tahsilat")}
                        className="text-xs font-bold text-brand-600 hover:underline"
                      >
                        Tüm taksitler →
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100 text-xs">
                      {lateRows.slice(0, 6).map(({ r, inst }) => (
                        <div
                          key={inst.id}
                          className="py-2.5 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {r.guardianName} ·{" "}
                              {formatMoney(inst.amount, inst.currency)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              <button
                                type="button"
                                onClick={() => setSelectedRegId(r.id)}
                                className="text-brand-600 hover:underline font-semibold"
                              >
                                {r.studentName}
                              </button>{" "}
                              · {r.groupName || "Bireysel"} · {inst.sequence}. taksit
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setCopyModal({
                                title: `Hatırlatma — ${r.guardianName}`,
                                text: buildParentReminderMessage(r),
                                waPhone: r.guardianPhone,
                              })
                            }
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                          >
                            Hatırlat
                          </button>
                        </div>
                      ))}
                      {lateRows.length === 0 && (
                        <p className="py-4 text-center text-slate-400">
                          Gecikmiş taksit yok.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Okul Grupları & Vize Son Tarihleri */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">
                        Okul Grupları
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab("gruplar")}
                        className="text-xs font-bold text-brand-600 hover:underline"
                      >
                        Tümü →
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100 text-xs">
                      {groups.map((g) => {
                        const rs = registrations.filter((r) => r.groupId === g.id);
                        const p = programs.find((x) => x.id === g.programId);
                        return (
                          <div key={g.id} className="py-2.5">
                            <button
                              type="button"
                              onClick={() => setSelectedGroupId(g.id)}
                              className="font-bold text-slate-900 hover:text-brand-600 hover:underline"
                            >
                              {g.institutionName}
                            </button>
                            <p className="text-[11px] text-slate-500">
                              {p?.name} · {rs.length}/{g.capacity} öğrenci
                            </p>
                            <div className="mt-1 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
                              <span>
                                Sözleşme:{" "}
                                {rs.filter((r) => r.contract.status === "SIGNED").length}/
                                {rs.length}
                              </span>
                              <span>
                                Evrak:{" "}
                                {
                                  rs.filter(
                                    (r) =>
                                      getDocStats(r).approvedCount ===
                                      SUMMER_DOCS.length,
                                  ).length
                                }
                                /{rs.length}
                              </span>
                              <span className="text-rose-600">
                                {rs.filter((r) => getPaymentSummary(r).late.length > 0).length}{" "}
                                gecikme
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5 text-xs">
                    <h2 className="text-sm font-bold text-slate-900">
                      Vize Evrakı Son Tarihleri
                    </h2>
                    {groups.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                      >
                        <span className="font-semibold text-slate-800">
                          {g.institutionName}
                        </span>
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          {g.visaDocDeadline ? formatDate(g.visaDocDeadline) : "Belirlenmedi"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 2: TÜM ÖĞRENCİLER                                           */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "ogrenciler" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={allSearch}
                    onChange={(e) => setAllSearch(e.target.value)}
                    placeholder="Öğrenci, veli, telefon, okul, pasaport veya GWF ara…"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3"
                  />
                </div>
                <select
                  value={allType}
                  onChange={(e) => setAllType(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                >
                  <option value="">Grup + Bireysel</option>
                  <option value="GROUP">Sadece Grup</option>
                  <option value="INDIVIDUAL">Sadece Bireysel</option>
                </select>
                <select
                  value={allGroup}
                  onChange={(e) => setAllGroup(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                >
                  <option value="">Tüm Gruplar</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.institutionName}
                    </option>
                  ))}
                </select>
                <select
                  value={allProg}
                  onChange={(e) => setAllProg(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                >
                  <option value="">Tüm Programlar</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={allStatus}
                  onChange={(e) => setAllStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold"
                >
                  <option value="">Tüm Durumlar</option>
                  <option value="gecikme">Gecikmiş ödemesi olan</option>
                  <option value="imzasiz">Sözleşmesi imzasız</option>
                  <option value="form">Formu doldurulmamış</option>
                  <option value="evrak">Evrakı eksik</option>
                  <option value="tamam">Dosyası tamam</option>
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Öğrenci</th>
                      <th className="px-3 py-2.5">Grup / Program</th>
                      <th className="px-3 py-2.5">Veli</th>
                      <th className="px-3 py-2.5">Durum</th>
                      <th className="px-3 py-2.5">Vize / GWF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {registrations
                      .filter((r) => {
                        const q = allSearch.toLowerCase();
                        if (
                          q &&
                          ![
                            r.studentName,
                            r.guardianName,
                            r.guardianPhone,
                            r.studentSchool,
                            r.passportPlain,
                            r.tcPlain,
                            r.ukviGwf || "",
                          ]
                            .join(" ")
                            .toLowerCase()
                            .includes(q)
                        ) {
                          return false;
                        }
                        if (allType && r.type !== allType) return false;
                        if (allGroup && r.groupId !== allGroup) return false;
                        if (allProg && r.programId !== allProg) return false;
                        if (allStatus === "gecikme" && !getPaymentSummary(r).late.length) return false;
                        if (allStatus === "imzasiz" && r.contract.status === "SIGNED") return false;
                        if (allStatus === "form" && r.form) return false;
                        if (allStatus === "evrak" && !getDocStats(r).missingDocs.length) return false;
                        if (allStatus === "tamam" && !isRegistrationComplete(r)) return false;
                        return true;
                      })
                      .map((r) => {
                        const p = getPaymentSummary(r);
                        const d = getDocStats(r);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedRegId(r.id)}
                                className="font-bold text-slate-900 hover:text-brand-600 hover:underline"
                              >
                                {r.studentName}
                              </button>
                              <p className="text-[11px] text-slate-500">
                                {r.studentAge ? `${r.studentAge} yaş · ` : ""}
                                {r.studentSchool}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              {r.groupId ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedGroupId(r.groupId)}
                                  className="font-bold text-brand-700 hover:underline"
                                >
                                  {r.groupName}
                                </button>
                              ) : (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                  Bireysel
                                </span>
                              )}
                              <p className="text-[11px] text-slate-500">
                                {r.programName}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold text-slate-800">
                                {r.guardianName}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono">
                                {r.guardianPhone}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex flex-wrap gap-1">
                                {isRegistrationComplete(r) ? (
                                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    Dosya tamam
                                  </span>
                                ) : (
                                  <>
                                    {p.late.length > 0 && (
                                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                        Gecikmiş ödeme
                                      </span>
                                    )}
                                    {r.contract.status !== "SIGNED" && (
                                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                        İmzasız
                                      </span>
                                    )}
                                    {!r.form && (
                                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                        Form yok
                                      </span>
                                    )}
                                    {d.missingDocs.length > 0 && (
                                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                        {d.missingDocs.length} evrak eksik
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                                {r.ukviStatus}
                              </span>
                              {r.ukviGwf && (
                                <p className="font-mono text-[10px] text-slate-500 mt-0.5">
                                  {r.ukviGwf}
                                </p>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 3: GRUPLAR (OKULLAR)                                        */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "gruplar" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map((g) => {
                const rs = registrations.filter((r) => r.groupId === g.id);
                const p = programs.find((x) => x.id === g.programId);
                const paid = rs.reduce((s, r) => s + getPaymentSummary(r).paid, 0);
                const tot = rs.reduce((s, r) => s + r.totalAmount, 0);
                const cur = p?.currency || "GBP";

                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGroupId(g.id)}
                    className="text-left rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-brand-700 hover:shadow-md transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {g.institutionName}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          {g.city} · {g.institutionType} · Öğretmen: {g.teacherName}
                        </p>
                      </div>
                      <span className="rounded-full bg-brand-50 border border-brand-200 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                        {p?.kind === "CULTURE_TRIP" ? "Kültür Gezisi" : "Yaz Okulu"}
                      </span>
                    </div>

                    <div className="text-xs">
                      <p className="font-bold text-slate-800">{p?.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {p?.dateRangeText} · {p?.place}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">Kayıt</span>
                        <strong className="text-slate-900">
                          {rs.length}/{g.capacity}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Sözleşme</span>
                        <strong className="text-slate-900">
                          {rs.filter((r) => r.contract.status === "SIGNED").length}/
                          {rs.length}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Evrak Tamam</span>
                        <strong className="text-amber-700">
                          {
                            rs.filter(
                              (r) =>
                                getDocStats(r).approvedCount === SUMMER_DOCS.length,
                            ).length
                          }
                          /{rs.length}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Tahsilat</span>
                        <strong className="text-emerald-700">
                          {formatMoney(paid, cur)} / {formatMoney(tot, cur)}
                        </strong>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 4: BİREYSEL KAYITLAR                                        */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "bireysel" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Bireysel Kayıtlar
                  </h2>
                  <p className="text-xs text-slate-500">
                    Okul grubu dışında, ailesiyle doğrudan çalışılan öğrenciler.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setExcelModal({
                      type: "INDIVIDUAL",
                      title: "Bireysel Kayıtlar",
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> Excel İndir (.xlsx)
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Öğrenci</th>
                      <th className="px-3 py-2.5">Program</th>
                      <th className="px-3 py-2.5">Veli</th>
                      <th className="px-3 py-2.5">Sözleşme</th>
                      <th className="px-3 py-2.5">Ödeme</th>
                      <th className="px-3 py-2.5">Evrak</th>
                      <th className="px-3 py-2.5">Vize</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {registrations
                      .filter((r) => r.type === "INDIVIDUAL")
                      .map((r) => {
                        const p = getPaymentSummary(r);
                        const d = getDocStats(r);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedRegId(r.id)}
                                className="font-bold text-slate-900 hover:text-brand-600 hover:underline"
                              >
                                {r.studentName}
                              </button>
                              <p className="text-[11px] text-slate-500">
                                {r.studentSchool}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-800">
                              {r.programName}
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold">{r.guardianName}</p>
                              <p className="text-[11px] text-slate-500">
                                {r.guardianPhone}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              <ContractPill status={r.contract.status} />
                            </td>
                            <td className="px-3 py-2.5 font-bold">
                              {formatMoney(p.paid, r.currency)} /{" "}
                              {formatMoney(r.totalAmount, r.currency)}
                            </td>
                            <td className="px-3 py-2.5 font-mono font-bold">
                              {d.approvedCount}/{d.totalDocs}
                            </td>
                            <td className="px-3 py-2.5">{r.ukviStatus}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 5: TAKSİT & TAHSİLAT                                        */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "tahsilat" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3 text-xs">
                {[
                  { k: "gecikmis" as const, l: `Gecikmiş (${lateRows.length})` },
                  {
                    k: "bildirim" as const,
                    l: `Dekont Bildirildi (${notifiedRows.length})`,
                  },
                  {
                    k: "yaklasan" as const,
                    l: `Yaklaşan 60 Gün (${
                      allInstRows.filter(
                        (x) =>
                          x.state === "Bekliyor" &&
                          (new Date(x.inst.dueDate).getTime() - Date.now()) /
                            86400000 <=
                            60,
                      ).length
                    })`,
                  },
                  {
                    k: "odendi" as const,
                    l: `Ödendi (${allInstRows.filter((x) => x.state === "Ödendi").length})`,
                  },
                  { k: "tumu" as const, l: `Tümü (${allInstRows.length})` },
                ].map((t) => (
                  <button
                    key={t.k}
                    type="button"
                    onClick={() => setPayTab(t.k)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 font-bold transition-colors",
                      payTab === t.k
                        ? "bg-brand-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                    )}
                  >
                    {t.l}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Vade</th>
                      <th className="px-3 py-2.5">Veli</th>
                      <th className="px-3 py-2.5">Öğrenci</th>
                      <th className="px-3 py-2.5">Grup</th>
                      <th className="px-3 py-2.5">Tutar</th>
                      <th className="px-3 py-2.5">Durum</th>
                      <th className="px-3 py-2.5 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allInstRows
                      .filter((x) => {
                        if (payTab === "gecikmis") return x.state === "Gecikti";
                        if (payTab === "bildirim") return x.state === "Bildirildi";
                        if (payTab === "yaklasan") {
                          return (
                            x.state === "Bekliyor" &&
                            (new Date(x.inst.dueDate).getTime() - Date.now()) /
                              86400000 <=
                              60
                          );
                        }
                        if (payTab === "odendi") return x.state === "Ödendi";
                        return true;
                      })
                      .map(({ r, inst, state }) => (
                        <tr key={inst.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-mono">
                            {formatDate(inst.dueDate)}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-slate-900">
                              {r.guardianName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {r.guardianPhone}
                            </p>
                          </td>
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => setSelectedRegId(r.id)}
                              className="font-bold text-brand-700 hover:underline"
                            >
                              {r.studentName}
                            </button>
                          </td>
                          <td className="px-3 py-2.5">
                            {r.groupName || "Bireysel"}
                          </td>
                          <td className="px-3 py-2.5 font-bold">
                            {formatMoney(inst.amount, inst.currency)}
                          </td>
                          <td className="px-3 py-2.5">{state}</td>
                          <td className="px-3 py-2.5 text-right">
                            {!inst.isPaid ? (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  startTransition(async () => {
                                    await confirmSummerInstallment(inst.id);
                                    showToast("Ödeme onaylandı.");
                                    router.refresh();
                                  })
                                }
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                {state === "Bildirildi" ? "Onayla" : "Ödeme Al"}
                              </button>
                            ) : (
                              <span className="text-slate-400">
                                {inst.paidAt ? formatDate(inst.paidAt) : "Ödendi"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 6: EVRAK & SÖZLEŞME                                         */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "evrak" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Kontrol Bekleyen Evraklar ({uploadedDocs.length})
                </h2>
                <div className="divide-y divide-slate-100 text-xs">
                  {uploadedDocs.map(({ r, d }) => (
                    <div
                      key={d.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{d.label}</p>
                        <p className="text-[11px] text-slate-500">
                          <button
                            type="button"
                            onClick={() => setSelectedRegId(r.id)}
                            className="text-brand-600 hover:underline font-semibold"
                          >
                            {r.studentName}
                          </button>{" "}
                          · {r.groupName || "Bireysel"}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () => {
                              await reviewSummerDocument(d.id!, "APPROVED");
                              router.refresh();
                            })
                          }
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Onayla
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () => {
                              await reviewSummerDocument(
                                d.id!,
                                "REVISION_REQUESTED",
                                "Okunaksız",
                              );
                              router.refresh();
                            })
                          }
                          className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                        >
                          Reddet
                        </button>
                      </div>
                    </div>
                  ))}
                  {uploadedDocs.length === 0 && (
                    <p className="py-4 text-center text-slate-400">
                      Bekleyen evrak yok.
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      İmza Bekleyen Sözleşmeler ({unsignedRegs.length})
                    </h2>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await bulkSendSummerContracts(null);
                          showToast(`${res.sentCount} veliye sözleşme gönderildi.`);
                          router.refresh();
                        })
                      }
                      className="rounded-lg bg-brand-900 px-3 py-1 text-[11px] font-bold text-white"
                    >
                      Tüm İmzasızlara Gönder
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {unsignedRegs.map((r) => (
                      <div
                        key={r.id}
                        className="py-2 flex items-center justify-between gap-2"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setSelectedRegId(r.id)}
                            className="font-bold text-slate-900 hover:underline"
                          >
                            {r.studentName}
                          </button>
                          <p className="text-[11px] text-slate-500">
                            {r.guardianName} · {r.groupName || "Bireysel"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <ContractPill status={r.contract.status} />
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await sendSummerContract(r.id);
                                showToast("Sözleşme gönderildi.");
                                router.refresh();
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700"
                          >
                            <Send className="h-3 w-3" /> Gönder
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 7: PROGRAMLAR & GEZİLER                                     */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "programlar" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {programs.map((p) => {
                  const rs = registrations.filter((r) => r.programId === p.id);
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900">
                            {p.name}
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {p.place} · {p.ageRange} yaş · {p.dateRangeText}
                          </p>
                        </div>
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                          {p.kind === "CULTURE_TRIP" ? "Kültür Gezisi" : "Yaz Okulu"}
                        </span>
                      </div>
                      {p.includedItems && (
                        <p className="text-slate-600">{p.includedItems}</p>
                      )}
                      <div className="flex justify-between pt-2 border-t border-slate-100">
                        <span className="text-slate-500">Bireysel / Grup Fiyatı</span>
                        <strong className="text-slate-900">
                          {formatMoney(p.individualPrice, p.currency)} /{" "}
                          {formatMoney(p.groupPrice, p.currency)}
                        </strong>
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>
                          Doluluk: <strong>{rs.length}/{p.capacity}</strong>
                        </span>
                        <span>
                          Grup: {rs.filter((r) => r.type === "GROUP").length} · Bireysel:{" "}
                          {rs.filter((r) => r.type === "INDIVIDUAL").length}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Ek Kültür Gezisi Paketleri
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Paket</th>
                        <th className="px-3 py-2">İçerik</th>
                        <th className="px-3 py-2">Fiyat</th>
                        <th className="px-3 py-2">Satılan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {addons.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2.5 font-bold text-slate-900">
                            {a.name}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {a.includedItems || "—"}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-bold">
                            {formatMoney(a.price, a.currency)}
                          </td>
                          <td className="px-3 py-2.5 font-bold">
                            {
                              registrations.filter((r) =>
                                r.selectedAddonIds.includes(a.id),
                              ).length
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* TAB 8: VELİ PORTALI ÖNİZLEME                                    */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {tab === "portal" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Veli Portalı (Canlı Mobil Önizleme &amp; Paylaşım Linki)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Velinin telefonda gördüğü gerçek ekran. Yapılan imza, form ve ödeme bildirimleri anında bu panele düşer.
                  </p>
                </div>
                <select
                  value={portalRegId}
                  onChange={(e) => setPortalRegId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800"
                >
                  {registrations.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.guardianName} — {r.studentName}
                    </option>
                  ))}
                </select>
              </div>

              {(() => {
                const pr =
                  registrations.find((r) => r.id === portalRegId) ||
                  registrations[0];
                if (!pr || !pr.portalToken) {
                  return (
                    <p className="text-xs text-slate-400">
                      Önizlenecek veli kaydı bulunamadı.
                    </p>
                  );
                }
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-5 space-y-3 text-xs">
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                        <p className="font-bold text-slate-900">
                          Veliye Özel Giriş Bağlantısı
                        </p>
                        <p className="font-mono text-[11px] break-all text-brand-700 bg-white border border-slate-200 rounded-lg p-2">
                          /veli-portali/{pr.portalToken}
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const url = `${window.location.origin}/veli-portali/${pr.portalToken}`;
                              navigator.clipboard?.writeText(url);
                              showToast("Veli portalı bağlantısı kopyalandı.");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-900 px-3 py-1.5 font-bold text-white"
                          >
                            <Copy className="h-3.5 w-3.5" /> Linki Kopyala
                          </button>
                          <Link
                            href={`/veli-portali/${pr.portalToken}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-700"
                          >
                            Yeni Sekmede Aç <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedRegId(pr.id)}
                        className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700 hover:bg-slate-50"
                      >
                        Bu Kaydı Ekip Panelinde Aç →
                      </button>
                    </div>

                    <div className="lg:col-span-7 flex justify-center">
                      <iframe
                        src={`/veli-portali/${pr.portalToken}`}
                        className="h-[680px] w-[390px] rounded-[32px] border-8 border-slate-900 shadow-2xl bg-slate-100"
                        title="Veli Portalı Mobil Önizleme"
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </>
      )}

      {/* ── MODAL: 3-TEMPLATE REAL EXCEL EXPORT ───────────────────────────── */}
      {excelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Excel İndir (.xlsx) — {excelModal.title}
              </h3>
              <button type="button" onClick={() => setExcelModal(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-slate-500">
              İndirmek istediğiniz resmi şablonu seçin (sunucu tarafında gerçek .xlsx üretilir):
            </p>
            <div className="space-y-2">
              {[
                {
                  tpl: "group",
                  label: "1. Grup Listesi",
                  desc: "Öğrenci, veli, sözleşme, ödeme, 7'li evrak, form, vize, GWF, beden, sağlık",
                },
                {
                  tpl: "visa",
                  label: "2. UK Standard Visitor Vize Bilgileri",
                  desc: "Pasaport, TC, veli detayları, UK geçmişi, GWF ve 4'lü UKVI evrak durumu",
                },
                {
                  tpl: "full",
                  label: "3. Tam Liste (2 Sekmeli Çalışma Kitabı)",
                  desc: "Grup Listesi + Vize Bilgileri tek Excel dosyasında",
                },
              ].map((opt) => {
                const qs = new URLSearchParams({ template: opt.tpl });
                if (excelModal.groupId) qs.set("groupId", excelModal.groupId);
                if (excelModal.type) qs.set("type", excelModal.type);
                return (
                  <a
                    key={opt.tpl}
                    href={`/api/summer/export?${qs.toString()}`}
                    onClick={() => setExcelModal(null)}
                    className="block rounded-xl border border-slate-200 p-3 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors"
                  >
                    <p className="font-bold text-slate-900">{opt.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: COPY / WHATSAPP SUMMARY ────────────────────────────────── */}
      {copyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {copyModal.title}
              </h3>
              <button type="button" onClick={() => setCopyModal(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              readOnly
              rows={10}
              value={copyModal.text}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans"
            />
            <div className="flex justify-end gap-2">
              {copyModal.waPhone && (
                <a
                  href={`https://wa.me/90${copyModal.waPhone.replace(/\D/g, "").replace(/^0/, "")}?text=${encodeURIComponent(copyModal.text)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white"
                >
                  WhatsApp&apos;ta Aç
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(copyModal.text);
                  showToast("Panoya kopyalandı.");
                  setCopyModal(null);
                }}
                className="rounded-xl bg-brand-900 px-4 py-2 font-bold text-white"
              >
                Kopyala
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: NEW SCHOOL GROUP ───────────────────────────────────────── */}
      {showNewGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await createSchoolGroup(newGroupForm);
                if (res.success) {
                  setShowNewGroup(false);
                  showToast("Yeni okul grubu oluşturuldu.");
                  router.refresh();
                } else {
                  alert(res.error);
                }
              });
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Yeni Okul Grubu Oluştur
              </h3>
              <button type="button" onClick={() => setShowNewGroup(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Kurum / Okul Adı *"
                value={newGroupForm.institutionName}
                onChange={(e) =>
                  setNewGroupForm({ ...newGroupForm, institutionName: e.target.value })
                }
                className="col-span-2 rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="Şehir"
                value={newGroupForm.city}
                onChange={(e) =>
                  setNewGroupForm({ ...newGroupForm, city: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <select
                value={newGroupForm.institutionType}
                onChange={(e) =>
                  setNewGroupForm({ ...newGroupForm, institutionType: e.target.value })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <option value="Kolej">Kolej</option>
                <option value="Lise">Lise</option>
                <option value="Ortaokul">Ortaokul</option>
              </select>
              <input
                required
                placeholder="Refakatçi Öğretmen *"
                value={newGroupForm.teacherName}
                onChange={(e) =>
                  setNewGroupForm({ ...newGroupForm, teacherName: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="Öğretmen Tel"
                value={newGroupForm.teacherPhone}
                onChange={(e) =>
                  setNewGroupForm({
                    ...newGroupForm,
                    teacherPhone: formatTurkishPhone(e.target.value),
                  })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <select
                value={newGroupForm.programId}
                onChange={(e) =>
                  setNewGroupForm({ ...newGroupForm, programId: e.target.value })
                }
                className="col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.dateRangeText})
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Kontenjan"
                value={newGroupForm.capacity}
                onChange={(e) =>
                  setNewGroupForm({ ...newGroupForm, capacity: Number(e.target.value) })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                type="date"
                value={newGroupForm.visaDocDeadline}
                onChange={(e) =>
                  setNewGroupForm({ ...newGroupForm, visaDocDeadline: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewGroup(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-brand-900 px-4 py-2 font-bold text-white"
              >
                Grubu Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: NEW SUMMER REGISTRATION ────────────────────────────────── */}
      {showNewReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await createSummerRegistration(newRegForm);
                if (res.success) {
                  setShowNewReg(false);
                  showToast("Yeni yaz okulu öğrenci kaydı oluşturuldu.");
                  router.refresh();
                } else {
                  alert(res.error);
                }
              });
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Yeni Yaz Okulu Öğrenci Kaydı
              </h3>
              <button type="button" onClick={() => setShowNewReg(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={newRegForm.type}
                onChange={(e) =>
                  setNewRegForm({ ...newRegForm, type: e.target.value as any })
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold"
              >
                <option value="GROUP">Okul Grubu Kaydı</option>
                <option value="INDIVIDUAL">Bireysel Kayıt</option>
              </select>

              {newRegForm.type === "GROUP" ? (
                <select
                  value={newRegForm.groupId}
                  onChange={(e) =>
                    setNewRegForm({ ...newRegForm, groupId: e.target.value })
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.institutionName}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={newRegForm.programId}
                  onChange={(e) =>
                    setNewRegForm({ ...newRegForm, programId: e.target.value })
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(p.individualPrice, p.currency)})
                    </option>
                  ))}
                </select>
              )}

              <input
                required
                placeholder="Öğrenci Ad Soyad *"
                value={newRegForm.studentName}
                onChange={(e) =>
                  setNewRegForm({ ...newRegForm, studentName: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                type="number"
                placeholder="Yaş"
                value={newRegForm.studentAge}
                onChange={(e) =>
                  setNewRegForm({ ...newRegForm, studentAge: Number(e.target.value) })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                required
                placeholder="Veli Ad Soyad *"
                value={newRegForm.guardianName}
                onChange={(e) =>
                  setNewRegForm({ ...newRegForm, guardianName: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                required
                placeholder="Veli Telefon *"
                value={newRegForm.guardianPhone}
                onChange={(e) =>
                  setNewRegForm({
                    ...newRegForm,
                    guardianPhone: formatTurkishPhone(e.target.value),
                  })
                }
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                type="email"
                placeholder="Veli E-Posta"
                value={newRegForm.guardianEmail}
                onChange={(e) =>
                  setNewRegForm({ ...newRegForm, guardianEmail: e.target.value })
                }
                className="col-span-2 rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewReg(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-brand-900 px-4 py-2 font-bold text-white"
              >
                Kaydı Oluştur
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ContractPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap",
        status === "SIGNED"
          ? "bg-emerald-100 text-emerald-800"
          : status === "PENDING_SIGNATURE"
          ? "bg-amber-100 text-amber-800"
          : "bg-rose-100 text-rose-800",
      )}
    >
      {status === "SIGNED"
        ? "İmzalandı"
        : status === "PENDING_SIGNATURE"
        ? "İmza bekliyor"
        : "Gönderilmedi"}
    </span>
  );
}

function MeterCard({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: string;
  pct: number;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
        <span>{label}</span>
        <span>{Math.round(Math.min(100, pct))}%</span>
      </div>
      <p className="text-base font-black text-slate-900">{value}</p>
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={cn("h-full rounded-full", color)}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}
