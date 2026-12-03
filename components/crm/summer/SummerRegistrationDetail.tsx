// components/crm/summer/SummerRegistrationDetail.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Smartphone,
  Send,
  Upload,
  Sparkles,
  X,
  Save,
} from "lucide-react";
import {
  SUMMER_FORM_SECTIONS,
  UKVI_STATUSES,
  computeInstallmentState,
  formatMoney,
} from "@/lib/summer/constants";
import {
  confirmSummerInstallment,
  reviewSummerDocument,
  toggleDocumentUkvi,
  uploadSummerDocumentByTeam,
  updateSummerUkvi,
  saveSummerApplicationForm,
  sendSummerContract,
  updateSummerRegistrationAddons,
  logSensitivePiiCopy,
} from "@/actions/crm/summer";
import {
  type SummerRegistrationDTO,
  type SummerAddonDTO,
  getPaymentSummary,
  getDocStats,
  isRegistrationComplete,
  buildParentReminderMessage,
} from "./types";
import { formatDate, formatDateTime } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

export function SummerRegistrationDetail({
  reg,
  siblings,
  availableAddons,
  onBack,
  onSelectReg,
  onOpenPortalPreview,
}: {
  reg: SummerRegistrationDTO;
  siblings: SummerRegistrationDTO[];
  availableAddons: SummerAddonDTO[];
  onBack: () => void;
  onSelectReg: (id: string) => void;
  onOpenPortalPreview: (id: string) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [copied, setCopied] = useState<string | null>(null);
  const [infoExpanded, setInfoExpanded] = useState(true);
  const [showUkviOrder, setShowUkviOrder] = useState(false);
  const [showFormEditor, setShowFormEditor] = useState(false);
  const [showRemindModal, setShowRemindModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [ukviForm, setUkviForm] = useState({
    ukviLink: reg.ukviLink || "",
    ukviGwf: reg.ukviGwf || "",
    ukviStatus: reg.ukviStatus || "Başlanmadı",
    ukviAppointmentDate: reg.ukviAppointmentDate || "",
    ukviNote: reg.ukviNote || "",
  });

  const [formDraft, setFormDraft] = useState<Record<string, string>>(
    reg.form || {
      ad: reg.studentName.split(" ")[0] || "",
      soyad: reg.studentName.split(" ").slice(1).join(" ") || "",
      okul: reg.studentSchool || "",
      v1tel: reg.guardianPhone || "",
      v1mail: reg.guardianEmail || "",
    },
  );

  const [selectedAddons, setSelectedAddons] = useState<string[]>(
    reg.selectedAddonIds,
  );

  const pay = getPaymentSummary(reg);
  const docStats = getDocStats(reg);
  const complete = isRegistrationComplete(reg);
  const reminderMsg = buildParentReminderMessage(reg);

  const idx = siblings.findIndex((s) => s.id === reg.id);
  const prevSib = idx > 0 ? siblings[idx - 1] : null;
  const nextSib = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  function handleCopy(label: string, value: string, isSensitive = false) {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
    if (isSensitive) {
      logSensitivePiiCopy(reg.studentId, label).catch(() => {});
    }
  }

  async function handleTeamDocUpload(docType: any, file: File) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("studentId", reg.studentId);
    fd.append("docType", docType);
    const up = await fetch("/api/upload", { method: "POST", body: fd });
    const json = await up.json();
    if (json.success && json.fileUrl) {
      await uploadSummerDocumentByTeam({
        studentId: reg.studentId,
        docType,
        fileName: file.name,
        fileUrl: json.fileUrl,
      });
      notify("Evrak yüklendi ve onaylandı.");
      router.refresh();
    }
  }

  const portalUrl =
    reg.portalToken && typeof window !== "undefined"
      ? `${window.location.origin}/veli-portali/${reg.portalToken}`
      : reg.portalToken
      ? `/veli-portali/${reg.portalToken}`
      : null;

  return (
    <div className="space-y-4">
      {/* Top Prev/Next Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {reg.groupName ? `${reg.groupName} grubuna dön` : "Listeye dön"}
        </button>

        {siblings.length > 1 && (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400 font-mono mr-1">
              {idx + 1} / {siblings.length}
            </span>
            {prevSib && (
              <button
                type="button"
                onClick={() => onSelectReg(prevSib.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> {prevSib.studentName}
              </button>
            )}
            {nextSib && (
              <button
                type="button"
                onClick={() => onSelectReg(nextSib.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
              >
                {nextSib.studentName} <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800">
          ✓ {toast}
        </div>
      )}

      {/* Hero Header + Click-to-Copy Quick PII Pills */}
      <div className="rounded-2xl bg-brand-900 p-5 text-white shadow-md space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 border border-sky-400/30 text-base font-black text-sky-300">
              {reg.studentName
                .split(" ")
                .map((x) => x[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">
                {reg.studentName}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {reg.studentAge ? `${reg.studentAge} yaş · ` : ""}
                {reg.studentGrade ? `${reg.studentGrade} · ` : ""}
                {reg.groupName ? `Grup: ${reg.groupName}` : `${reg.studentSchool} · Bireysel`} ·{" "}
                <strong className="text-white">{reg.programName}</strong> ({reg.programDates})
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Veli: <strong className="text-slate-200">{reg.guardianName}</strong> ·{" "}
                {reg.guardianPhone}
                {reg.guardianEmail ? ` · ${reg.guardianEmail}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {reminderMsg && (
              <button
                type="button"
                onClick={() => setShowRemindModal(true)}
                className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
              >
                Veliye Hatırlatma
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenPortalPreview(reg.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Veli Gözünden Gör
            </button>
            {portalUrl && (
              <Link
                href={`/veli-portali/${reg.portalToken}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/20"
              >
                Portal Linki <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>

        {/* Click-to-Copy Quick Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
          {[
            { label: "Pasaport", val: reg.passportPlain, sensitive: true },
            { label: "Pasaport Bitiş", val: reg.passportExpiry || "", sensitive: false },
            { label: "TC Kimlik", val: reg.tcPlain, sensitive: true },
            { label: "Doğum Tarihi", val: reg.dateOfBirth || "", sensitive: false },
            { label: "Veli Tel", val: reg.guardianPhone, sensitive: false },
            { label: "GWF", val: reg.ukviGwf || "", sensitive: false },
          ]
            .filter((x) => !!x.val)
            .map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => handleCopy(pill.label, pill.val, pill.sensitive)}
                title="Kopyalamak için tıklayın"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 text-left transition-colors"
              >
                <span className="text-[10px] text-slate-400 uppercase font-bold">
                  {pill.label}
                </span>
                <span className="text-xs font-mono font-bold text-white">
                  {pill.val}
                </span>
                {copied === pill.label ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3 text-slate-400" />
                )}
              </button>
            ))}
          {!reg.form && (
            <span className="text-xs font-semibold text-amber-300">
              Başvuru formu henüz doldurulmadı
            </span>
          )}
        </div>
      </div>

      {/* Status Alert Strips */}
      {pay.late.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
          {pay.late.length} taksit gecikmiş: {formatMoney(pay.lateAmt, reg.currency)}
        </div>
      )}
      {docStats.missingDocs.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900">
          <FileText className="h-4 w-4 text-amber-600 shrink-0" />
          Eksik evraklar: {docStats.missingDocs.map((d) => d.label).join(", ")}
        </div>
      )}
      {complete && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          Dosya tamam: sözleşme imzalı, 7/7 evrak onaylı, ödemeler güncel.
        </div>
      )}

      {/* Öğrenci Bilgileri (Form Card) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Öğrenci &amp; Başvuru Formu Bilgileri
            </h3>
            <p className="text-[11px] text-slate-500">
              Değerlere tıklayınca kopyalanır ·{" "}
              {reg.formSubmittedAt
                ? `Son güncelleme: ${formatDateTime(reg.formSubmittedAt)}`
                : "Veli henüz formu doldurmadı"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {reg.form && (
              <button
                type="button"
                onClick={() => setShowUkviOrder(true)}
                className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
              >
                UKVI Sırasıyla Gör
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFormEditor(true)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              {reg.form ? "Formu Düzenle" : "Ekip Olarak Doldur"}
            </button>
            <button
              type="button"
              onClick={() => setInfoExpanded((v) => !v)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600"
            >
              {infoExpanded ? "Daralt" : "Genişlet"}
            </button>
          </div>
        </div>

        {infoExpanded && reg.form && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            {SUMMER_FORM_SECTIONS.map((sec) => (
              <div
                key={sec.title}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-1.5"
              >
                <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  {sec.title}
                </h4>
                <div className="space-y-1 text-xs">
                  {sec.fields.map((f) => {
                    const val = reg.form?.[f.key];
                    if (!val) return null;
                    return (
                      <div key={f.key} className="flex items-start justify-between gap-2">
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {f.label}:
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              f.label,
                              val,
                              f.key === "tc" || f.key === "pno",
                            )
                          }
                          className="text-right font-semibold text-slate-900 hover:text-brand-600 truncate max-w-[160px]"
                          title={`${val} (kopyalamak için tıkla)`}
                        >
                          {val}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT COLUMN (7 cols): Taksitler, Ek Geziler, Evraklar */}
        <div className="lg:col-span-7 space-y-4">
          {/* Taksit Planı */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Taksit Planı</h3>
              <span className="text-xs font-bold text-slate-600">
                {formatMoney(pay.paid, reg.currency)} /{" "}
                {formatMoney(reg.totalAmount, reg.currency)} ödendi
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-2">Taksit</th>
                    <th className="py-2 pr-2">Vade</th>
                    <th className="py-2 pr-2">Tutar</th>
                    <th className="py-2 pr-2">Durum</th>
                    <th className="py-2 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reg.installments.map((inst) => {
                    const st = computeInstallmentState(inst);
                    return (
                      <tr key={inst.id}>
                        <td className="py-2.5 pr-2 font-semibold text-slate-700">
                          {inst.sequence}. taksit
                        </td>
                        <td className="py-2.5 pr-2 font-mono text-slate-600">
                          {formatDate(inst.dueDate)}
                        </td>
                        <td className="py-2.5 pr-2 font-bold text-slate-900">
                          {formatMoney(inst.amount, inst.currency)}
                        </td>
                        <td className="py-2.5 pr-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-bold",
                              st === "Ödendi"
                                ? "bg-emerald-100 text-emerald-800"
                                : st === "Bildirildi"
                                ? "bg-violet-100 text-violet-800"
                                : st === "Gecikti"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-slate-100 text-slate-600",
                            )}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {st === "Bildirildi" ? (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  await confirmSummerInstallment(inst.id, "Havale/EFT");
                                  notify("Dekont onaylandı, taksit kapatıldı.");
                                  router.refresh();
                                })
                              }
                              className="rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-violet-700"
                            >
                              Dekontu Onayla
                            </button>
                          ) : !inst.isPaid ? (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  await confirmSummerInstallment(inst.id, "Havale/EFT");
                                  notify("Ödeme alındı olarak işlendi.");
                                  router.refresh();
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                            >
                              Ödeme Al
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {inst.paidAt ? formatDate(inst.paidAt) : "Ödendi"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ek Kültür Gezileri (Individual editable; group locked from group) */}
          {availableAddons.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Ek Kültür Gezileri
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {reg.type === "GROUP"
                      ? "Grup kayıtlarında dahil ek geziler okul grubundan gelir."
                      : "Ek gezi değiştiğinde fark ödenmemiş son taksite otomatik yansır."}
                  </p>
                </div>
                {reg.type === "INDIVIDUAL" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await updateSummerRegistrationAddons(
                          reg.id,
                          selectedAddons,
                        );
                        if (res.success) {
                          notify("Ek geziler ve son taksit güncellendi.");
                          router.refresh();
                        } else {
                          alert(res.error);
                        }
                      });
                    }}
                    className="rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                  >
                    Gezileri Güncelle
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {availableAddons.map((a) => {
                  const checked = selectedAddons.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl border p-2.5",
                        checked
                          ? "border-brand-300 bg-brand-50/60"
                          : "border-slate-200 bg-slate-50/40",
                        reg.type === "GROUP" ? "opacity-75" : "cursor-pointer",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          disabled={reg.type === "GROUP"}
                          checked={checked}
                          onChange={(e) => {
                            setSelectedAddons((prev) =>
                              e.target.checked
                                ? [...prev, a.id]
                                : prev.filter((x) => x !== a.id),
                            );
                          }}
                        />
                        <span className="font-bold text-slate-800">{a.name}</span>
                      </div>
                      <span className="font-mono font-bold text-slate-700">
                        +{formatMoney(a.price, a.currency)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7 Evraklar + UKVI Upload Flag */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Evraklar</h3>
              <span className="text-xs font-semibold text-slate-500">
                {docStats.approvedCount}/{docStats.totalDocs} onaylı · UKVI&apos;ye
                yüklenen {docStats.ukviUploaded}/{docStats.ukviTotal}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {reg.docs.map((d) => (
                <div
                  key={d.type}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">{d.label}</p>
                    <p className="text-[11px] text-slate-500">
                      {d.fileName ? `📎 ${d.fileName}` : "Dosya yok"}
                      {d.rejectionReason ? ` · Red: ${d.rejectionReason}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold",
                        d.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : d.status === "PENDING"
                          ? "bg-amber-100 text-amber-800"
                          : d.status === "REVISION_REQUESTED"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-500",
                      )}
                    >
                      {d.status === "APPROVED"
                        ? "Onaylandı"
                        : d.status === "PENDING"
                        ? "Yüklendi"
                        : d.status === "REVISION_REQUESTED"
                        ? "Reddedildi"
                        : "Bekleniyor"}
                    </span>

                    {d.id && d.status === "PENDING" && (
                      <>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await reviewSummerDocument(d.id!, "APPROVED");
                              router.refresh();
                            })
                          }
                          className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"
                        >
                          Onayla
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            const reason = window.prompt(
                              "Red gerekçesi:",
                              "Görüntü okunaksız, yeniden yükleyin",
                            );
                            if (!reason) return;
                            startTransition(async () => {
                              await reviewSummerDocument(
                                d.id!,
                                "REVISION_REQUESTED",
                                reason,
                              );
                              router.refresh();
                            });
                          }}
                          className="rounded-lg bg-rose-50 border border-rose-200 px-2 py-1 text-[10px] font-bold text-rose-700"
                        >
                          Reddet
                        </button>
                      </>
                    )}

                    {d.status !== "APPROVED" && (
                      <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-50">
                        <Upload className="h-3 w-3" /> Yükle
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleTeamDocUpload(d.type, f);
                          }}
                        />
                      </label>
                    )}

                    {d.isUkvi && d.id && (
                      <label
                        title={
                          d.status !== "APPROVED"
                            ? "Önce evrakı onaylayın"
                            : "UKVI vize sistemine yüklendi"
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold",
                          d.uploadedToUkvi
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 text-slate-500",
                          d.status !== "APPROVED" ? "opacity-50" : "cursor-pointer",
                        )}
                      >
                        <input
                          type="checkbox"
                          disabled={d.status !== "APPROVED" || isPending}
                          checked={d.uploadedToUkvi}
                          onChange={(e) => {
                            startTransition(async () => {
                              const res = await toggleDocumentUkvi(
                                d.id!,
                                e.target.checked,
                              );
                              if (!res.success) alert(res.error);
                              router.refresh();
                            });
                          }}
                        />
                        {d.uploadedToUkvi ? "UKVI ✓" : "UKVI"}
                      </label>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): UKVI Card, Contract Card, Activity Timeline */}
        <div className="lg:col-span-5 space-y-4">
          {/* UKVI Card */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                await updateSummerUkvi(reg.id, ukviForm);
                notify("UKVI bilgileri kaydedildi.");
                router.refresh();
              });
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                UKVI / Vize Başvurusu
              </h3>
              <span className="rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[10px] font-bold text-brand-700">
                {reg.ukviStatus}
              </span>
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                <span>Vize sistemine yüklenen evrak</span>
                <span>
                  {docStats.ukviUploaded}/{docStats.ukviTotal}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-500"
                  style={{
                    width: `${(docStats.ukviUploaded / Math.max(1, docStats.ukviTotal)) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-600">
                UKVI Başvuru Bağlantısı
              </label>
              <input
                type="url"
                value={ukviForm.ukviLink}
                onChange={(e) =>
                  setUkviForm({ ...ukviForm, ukviLink: e.target.value })
                }
                placeholder="https://visas-immigration.service.gov.uk/..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block font-bold text-slate-600">
                  GWF Referans No
                </label>
                <input
                  value={ukviForm.ukviGwf}
                  onChange={(e) =>
                    setUkviForm({ ...ukviForm, ukviGwf: e.target.value })
                  }
                  placeholder="GWF0..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-600">
                  Durum
                </label>
                <select
                  value={ukviForm.ukviStatus}
                  onChange={(e) =>
                    setUkviForm({ ...ukviForm, ukviStatus: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                >
                  {UKVI_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block font-bold text-slate-600">
                  Biyometri Randevusu
                </label>
                <input
                  type="date"
                  value={ukviForm.ukviAppointmentDate}
                  onChange={(e) =>
                    setUkviForm({
                      ...ukviForm,
                      ukviAppointmentDate: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-600">
                  Not (Şifre yazmayın!)
                </label>
                <input
                  value={ukviForm.ukviNote}
                  onChange={(e) =>
                    setUkviForm({ ...ukviForm, ukviNote: e.target.value })
                  }
                  placeholder="Hesap e-postası vb."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 font-bold text-white hover:bg-brand-800"
              >
                <Save className="h-3.5 w-3.5 text-sky-400" />
                UKVI Kaydet
              </button>
              {ukviForm.ukviLink && (
                <a
                  href={ukviForm.ukviLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-brand-600 hover:underline"
                >
                  UKVI&apos;de Aç ↗
                </a>
              )}
            </div>
          </form>

          {/* Veli Sözleşmesi */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Veli Sözleşmesi
              </h3>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                  reg.contract.status === "SIGNED"
                    ? "bg-emerald-100 text-emerald-800"
                    : reg.contract.status === "PENDING_SIGNATURE"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-rose-100 text-rose-800",
                )}
              >
                {reg.contract.status === "SIGNED"
                  ? "İmzalandı"
                  : reg.contract.status === "PENDING_SIGNATURE"
                  ? "İmza Bekliyor"
                  : "Gönderilmedi"}
              </span>
            </div>

            {/* 3-Step Stepper */}
            <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 py-1.5 text-emerald-800">
                1. Hazırlandı
              </div>
              <div
                className={cn(
                  "rounded-lg border py-1.5",
                  reg.contract.status !== "NOT_SENT"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-slate-50 border-slate-200 text-slate-400",
                )}
              >
                2. Gönderildi
              </div>
              <div
                className={cn(
                  "rounded-lg border py-1.5",
                  reg.contract.status === "SIGNED"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : reg.contract.status === "PENDING_SIGNATURE"
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-slate-50 border-slate-200 text-slate-400",
                )}
              >
                3. İmzalandı
              </div>
            </div>

            {reg.contract.status === "SIGNED" ? (
              <p className="text-slate-600">
                İmzalayan: <strong>{reg.contract.signedByName}</strong>
                {reg.contract.signedAt && ` · ${formatDateTime(reg.contract.signedAt)}`}
              </p>
            ) : (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await sendSummerContract(reg.id);
                    notify("Sözleşme imza bağlantısı gönderildi.");
                    router.refresh();
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 font-bold text-white hover:bg-brand-800"
              >
                <Send className="h-3.5 w-3.5" />
                {reg.contract.status === "PENDING_SIGNATURE"
                  ? "Yeniden Gönder"
                  : "İmzaya Gönder"}
              </button>
            )}
          </div>

          {/* İşlem Geçmişi */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">İşlem Geçmişi</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1 text-xs">
              {reg.logs.map((l) => (
                <div
                  key={l.id}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  <p className="font-semibold text-slate-800">{l.text}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {l.by} · {formatDateTime(l.ts)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modal: UKVI Order View */}
      {showUkviOrder && reg.form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between bg-brand-900 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-sky-400" />
                UKVI Sırasıyla Vize Bilgi Kartı — {reg.studentName}
              </div>
              <button type="button" onClick={() => setShowUkviOrder(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {SUMMER_FORM_SECTIONS.map((sec) => (
                <div key={sec.title} className="space-y-1.5">
                  <h4 className="font-extrabold uppercase text-[10px] text-brand-700 border-b border-slate-100 pb-1">
                    {sec.title}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {sec.fields.map((f) => (
                      <div
                        key={f.key}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5"
                      >
                        <span className="text-slate-500">{f.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              f.label,
                              reg.form?.[f.key] || "",
                              f.key === "tc" || f.key === "pno",
                            )
                          }
                          className="font-bold text-slate-900 hover:text-brand-600"
                        >
                          {reg.form?.[f.key] || "—"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Team Form Editor */}
      {showFormEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between bg-brand-900 px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">
                Başvuru &amp; Vize Formu — {reg.studentName}
              </h3>
              <button type="button" onClick={() => setShowFormEditor(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  await saveSummerApplicationForm({
                    registrationId: reg.id,
                    data: formDraft,
                  });
                  setShowFormEditor(false);
                  notify("Başvuru & vize formu kaydedildi.");
                  router.refresh();
                });
              }}
              className="flex-1 overflow-y-auto p-5 space-y-5 text-xs"
            >
              {SUMMER_FORM_SECTIONS.map((sec) => (
                <div key={sec.title} className="space-y-2.5">
                  <h4 className="font-extrabold uppercase text-[11px] text-brand-700 border-b border-slate-200 pb-1">
                    {sec.title}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {sec.fields.map((f) => (
                      <div
                        key={f.key}
                        className={f.type === "textarea" ? "sm:col-span-3" : ""}
                      >
                        <label className="mb-1 block font-semibold text-slate-700">
                          {f.label}
                        </label>
                        {f.type === "select" ? (
                          <select
                            value={formDraft[f.key] || ""}
                            onChange={(e) =>
                              setFormDraft({
                                ...formDraft,
                                [f.key]: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                          >
                            <option value="">Seçiniz</option>
                            {f.options?.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        ) : f.type === "textarea" ? (
                          <textarea
                            rows={2}
                            value={formDraft[f.key] || ""}
                            onChange={(e) =>
                              setFormDraft({
                                ...formDraft,
                                [f.key]: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 p-2"
                          />
                        ) : (
                          <input
                            type={f.type}
                            value={formDraft[f.key] || ""}
                            onChange={(e) =>
                              setFormDraft({
                                ...formDraft,
                                [f.key]: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowFormEditor(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-brand-900 px-5 py-2 font-bold text-white"
                >
                  {isPending ? "Kaydediliyor…" : "Formu Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Parent Reminder Copy Box */}
      {showRemindModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Veliye Hatırlatma Metni — {reg.guardianName}
              </h3>
              <button type="button" onClick={() => setShowRemindModal(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              readOnly
              rows={8}
              value={reminderMsg}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans"
            />
            <div className="flex justify-end gap-2">
              <a
                href={`https://wa.me/90${reg.guardianPhone.replace(/\D/g, "").replace(/^0/, "")}?text=${encodeURIComponent(reminderMsg)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white"
              >
                WhatsApp&apos;ta Aç
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(reminderMsg);
                  notify("Hatırlatma metni panoya kopyalandı.");
                  setShowRemindModal(false);
                }}
                className="rounded-xl bg-brand-900 px-4 py-2 font-bold text-white"
              >
                Metni Kopyala
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
