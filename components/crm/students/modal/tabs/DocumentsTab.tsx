// components/crm/students/modal/tabs/DocumentsTab.tsx
"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  CheckCircle,
  Clock,
  XCircle,
  ExternalLink,
  CheckCircle2,
  X,
} from "lucide-react";
import type { CRMDocument, VerificationStatus } from "@/types/crm";
import { DOCUMENT_TYPE_LABELS } from "@/types/crm";
import {
  uploadDocumentByAdvisor,
  reviewStudentDocument,
} from "@/actions/crm/students";
import { formatDate } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

const STATUS_CONFIG: Record<
  VerificationStatus,
  { icon: React.ElementType; label: string; color: string; bg: string }
> = {
  APPROVED: {
    icon: CheckCircle,
    label: "Onaylandı",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  PENDING: {
    icon: Clock,
    label: "Bekliyor",
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
  REVISION_REQUESTED: {
    icon: XCircle,
    label: "Eksik / Revize",
    color: "text-rose-600",
    bg: "bg-rose-50",
  },
};

interface Props {
  documents: CRMDocument[];
  studentId: string;
}

export function DocumentsTab({ documents, studentId }: Props) {
  const router = useRouter();
  const [localDocs, setLocalDocs] = useState<CRMDocument[]>(documents);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [docType, setDocType] = useState<string>("OTHER");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setLocalDocs(documents);
  }, [documents]);

  function showToastMsg(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  const stats = {
    approved: localDocs.filter((d) => d.verificationStatus === "APPROVED").length,
    pending: localDocs.filter((d) => d.verificationStatus === "PENDING").length,
    revision: localDocs.filter((d) => d.verificationStatus === "REVISION_REQUESTED").length,
  };

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      alert("Lütfen yüklenecek dosyayı seçin.");
      return;
    }

    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("studentId", studentId);
      fd.append("type", docType);

      const upRes = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const upJson = await upRes.json();

      if (!upRes.ok || !upJson.success) {
        alert(upJson.error || "Dosya yüklenemedi.");
        return;
      }

      const res = await uploadDocumentByAdvisor({
        studentId,
        type: docType,
        fileName: selectedFile.name,
        fileUrl: upJson.fileUrl,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        alert(res.error);
        return;
      }

      setLocalDocs((prev) => {
        const existingIdx = prev.findIndex((d) => d.type === docType);
        const optimisticDoc: CRMDocument = {
          id: existingIdx >= 0 ? prev[existingIdx].id : `temp-${Date.now()}`,
          studentId,
          type: docType as any,
          fileName: selectedFile.name,
          fileUrl: upJson.fileUrl,
          fileSizeBytes: upJson.fileSizeBytes ?? selectedFile.size ?? null,
          mimeType: upJson.mimeType ?? selectedFile.type ?? null,
          uploadedByStudent: false,
          verificationStatus: "APPROVED",
          rejectionReason: null,
          expiryDate: null,
          notes: notes.trim() || null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        if (existingIdx >= 0) {
          const copy = [...prev];
          copy[existingIdx] = optimisticDoc;
          return copy;
        }
        return [optimisticDoc, ...prev];
      });

      setSelectedFile(null);
      setNotes("");
      setShowUploadForm(false);
      showToastMsg("Belge başarıyla yüklendi ve onaylandı.");
      router.refresh();
    } catch (err: any) {
      alert(err?.message || "Belge yüklenirken hata oluştu.");
    } finally {
      setIsUploading(false);
    }
  }

  function handleReview(
    docId: string,
    decision: "APPROVED" | "REVISION_REQUESTED",
  ) {
    let reason: string | undefined;
    if (decision === "REVISION_REQUESTED") {
      const input = window.prompt("Revize sebebini yazın:");
      if (input === null) return;
      reason = input.trim() || "Belge uygun değil, lütfen yeniden yükleyin.";
    }

    startTransition(async () => {
      const res = await reviewStudentDocument(docId, decision, reason);
      if (res.success) {
        setLocalDocs((prev) =>
          prev.map((d) =>
            d.id === docId
              ? {
                  ...d,
                  verificationStatus: decision,
                  rejectionReason:
                    decision === "REVISION_REQUESTED" ? reason || null : null,
                }
              : d,
          ),
        );
        showToastMsg(
          decision === "APPROVED" ? "Belge onaylandı." : "Revize istendi.",
        );
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        <StatusCard label="Onaylı Belge" count={stats.approved} color="emerald" />
        <StatusCard label="İnceleniyor" count={stats.pending} color="amber" />
        <StatusCard label="Eksik / Revize" count={stats.revision} color="red" />
      </div>

      {/* Upload button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowUploadForm((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg border border-dashed border-brand-300 bg-brand-50/50 px-4 py-2 text-xs sm:text-sm font-bold text-brand-700 hover:border-brand-500 hover:bg-brand-50 transition-colors"
        >
          {showUploadForm ? (
            <>
              <X className="h-4 w-4" />
              Vazgeç
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Belge Yükle
            </>
          )}
        </button>
      </div>

      {/* Inline Upload Form */}
      {showUploadForm && (
        <form
          onSubmit={handleUpload}
          className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Belge Türü *
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-800"
              >
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Dosya Seç * (PDF, JPG, PNG, DOC)
              </label>
              <input
                type="file"
                required
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-200 bg-white p-1.5 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-700">
                Açıklama / Not (Opsiyonel)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Örn: Sponsor onaylı Job Offer belgesi"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-600"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={!selectedFile || isUploading}
              className="rounded-lg bg-brand-900 px-4 py-1.5 font-bold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              {isUploading ? "Yükleniyor…" : "Belgeyi Yükle & Onayla"}
            </button>
          </div>
        </form>
      )}

      {/* Document list */}
      {localDocs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Upload className="h-12 w-12 text-slate-200 mb-3" />
          <p className="text-sm text-slate-400">Henüz belge yüklenmemiş.</p>
        </div>
      )}

      <div className="space-y-2">
        {localDocs.map((doc) => {
          const config = STATUS_CONFIG[doc.verificationStatus] || STATUS_CONFIG.PENDING;
          const Icon = config.icon;
          return (
            <div
              key={doc.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 hover:bg-slate-50 transition-colors"
            >
              <div
                className={cn(
                  "flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg",
                  config.bg,
                )}
              >
                <Icon className={cn("h-4.5 w-4.5", config.color)} />
              </div>

              <div className="flex-1 min-w-[160px]">
                <p className="text-sm font-medium text-slate-800 truncate">
                  {DOCUMENT_TYPE_LABELS[doc.type] || doc.type}
                </p>
                <p className="text-xs text-slate-400 truncate">{doc.fileName}</p>
                {doc.expiryDate && (
                  <p className="text-xs text-slate-400">
                    Son geçerlilik: {formatDate(doc.expiryDate)}
                  </p>
                )}
                {doc.rejectionReason && (
                  <p className="mt-0.5 text-xs text-rose-500">{doc.rejectionReason}</p>
                )}
              </div>

              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-medium",
                  config.bg,
                  config.color,
                )}
              >
                {config.label}
              </span>

              {doc.verificationStatus !== "APPROVED" && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleReview(doc.id, "APPROVED")}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Onayla
                </button>
              )}

              {doc.verificationStatus === "PENDING" && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleReview(doc.id, "REVISION_REQUESTED")}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  Revize İste
                </button>
              )}

              <a
                href={doc.fileUrl === "SYSTEM_CV" ? `/students/${studentId}/cv` : doc.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusCard({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: "emerald" | "amber" | "red";
}) {
  const styles = {
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-rose-50 text-rose-700",
  };
  return (
    <div className={cn("rounded-xl p-4 text-center", styles[color])}>
      <p className="text-2xl font-bold">{count}</p>
      <p className="text-xs font-medium mt-0.5">{label}</p>
    </div>
  );
}
