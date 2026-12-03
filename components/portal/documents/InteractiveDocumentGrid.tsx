// components/portal/documents/InteractiveDocumentGrid.tsx
"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import {
  Check,
  X,
  Clock,
  UploadCloud,
  FileText,
  ExternalLink,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Building2,
  Lock,
  Sparkles,
} from "lucide-react";
import type { DocumentType } from "@prisma/client";
import type { RequiredDocConfig } from "@/lib/portal/programConfig";
import { registerUploadedDocument } from "@/actions/portal/documents";

export interface ExistingDocItem {
  id: string;
  type: DocumentType;
  fileName: string;
  fileUrl: string;
  verificationStatus: string;
  rejectionReason?: string | null;
}

interface InteractiveDocumentGridProps {
  studentId: string;
  programLabel?: string;
  requiredDocs: RequiredDocConfig[];
  uploadedDocs: ExistingDocItem[];
}

export function InteractiveDocumentGrid({
  studentId,
  requiredDocs,
  uploadedDocs,
}: InteractiveDocumentGridProps) {
  const [selectedDocConfig, setSelectedDocConfig] =
    useState<RequiredDocConfig | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Map latest uploaded document per DocumentType
  const docByType = new Map<DocumentType, ExistingDocItem>();
  for (const d of uploadedDocs) {
    if (!docByType.has(d.type)) {
      docByType.set(d.type, d);
    }
  }

  const studentDocs = requiredDocs.filter((d) => d.uploadedBy !== "ADVICE");
  const adviceDocs = requiredDocs.filter((d) => d.uploadedBy === "ADVICE");

  function openModalForDoc(cfg: RequiredDocConfig) {
    setSelectedDocConfig(cfg);
    setFile(null);
    setNotes("");
    setFeedback(null);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDocConfig || !file || selectedDocConfig.uploadedBy === "ADVICE") return;

    setIsUploading(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("studentId", studentId);
      formData.append("type", selectedDocConfig.type);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadJson = await uploadRes.json();

      if (!uploadRes.ok || !uploadJson.success) {
        throw new Error(uploadJson.error || "Dosya yüklenemedi.");
      }

      const res = await registerUploadedDocument(
        studentId,
        selectedDocConfig.type,
        file.name,
        uploadJson.fileUrl,
        file.size,
        file.type,
        undefined,
        notes || undefined,
      );

      if (!res.success) {
        throw new Error(res.error);
      }

      setFeedback({
        type: "success",
        message: `"${selectedDocConfig.label}" başarıyla yüklendi ve danışman onayına iletildi!`,
      });
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: any) {
      setFeedback({
        type: "error",
        message: err.message || "Yükleme sırasında hata oluştu.",
      });
    } finally {
      setIsUploading(false);
    }
  }

  const selectedExisting = selectedDocConfig
    ? docByType.get(selectedDocConfig.type)
    : undefined;
  const isSelectedAdviceDoc = selectedDocConfig?.uploadedBy === "ADVICE";
  const viewUrl =
    selectedExisting?.fileUrl === "SYSTEM_CV"
      ? "/cv?preview=1"
      : selectedExisting?.fileUrl;

  function renderDocPill(item: RequiredDocConfig) {
    const doc = docByType.get(item.type);
    const status = doc?.verificationStatus;
    const isAdvice = item.uploadedBy === "ADVICE";
    const isApproved = status === "APPROVED" || (isAdvice && Boolean(doc));
    const isPending = !isAdvice && status === "PENDING";
    const isRevision =
      !isAdvice && (status === "REVISION_REQUESTED" || status === "REJECTED");

    const subtitle = isAdvice
      ? doc
        ? "ADVICE Yükledi · Görüntüle"
        : "ADVICE Tarafından Yüklenecek"
      : isApproved
      ? "Onaylandı"
      : isPending
      ? "Onay Aşamasında"
      : isRevision
      ? "Revize İstendi · Yükle"
      : item.type === "CV"
      ? "Formdan Oluştur / Yükle"
      : "Yüklemek için tıkla";

    return (
      <button
        key={item.type}
        type="button"
        onClick={() => openModalForDoc(item)}
        className={`group rounded-2xl border px-4 py-3.5 flex items-center justify-between text-left transition-all cursor-pointer ${
          isApproved
            ? "border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-950"
            : isPending
            ? "border-amber-300 bg-amber-50/70 hover:bg-amber-100/70 text-amber-950"
            : isAdvice
            ? "border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-800"
            : "border-rose-300 bg-rose-50/70 hover:bg-rose-100/70 text-rose-950"
        }`}
      >
        <div className="min-w-0 pr-2">
          <span className="text-xs font-bold block truncate">{item.label}</span>
          <span
            className={`text-[10px] font-medium block mt-0.5 ${
              isApproved
                ? "text-emerald-700"
                : isPending
                ? "text-amber-700"
                : isAdvice
                ? "text-slate-500"
                : "text-rose-600 group-hover:underline"
            }`}
          >
            {subtitle}
          </span>
        </div>

        {isApproved ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-emerald-600 text-emerald-600">
            <Check className="h-4 w-4 stroke-[2.5]" />
          </span>
        ) : isPending ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-amber-500 text-amber-600">
            <Clock className="h-4 w-4 stroke-[2.5]" />
          </span>
        ) : isAdvice ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 text-slate-400">
            <Clock className="h-3.5 w-3.5 stroke-[2.2]" />
          </span>
        ) : (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-rose-500 text-rose-500">
            <X className="h-4 w-4 stroke-[2.5]" />
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
      {/* Header + Top-Right Visual Status Legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <h2 className="text-base font-bold text-brand-900">
          Zorunlu Belge Durumu
        </h2>

        {/* Visual Status Legend in Top-Right Corner */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-emerald-900">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-emerald-600 text-emerald-600">
              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
            </span>
            <span>Tamamlandı</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-amber-900">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-amber-500 text-amber-600">
              <Clock className="h-2.5 w-2.5 stroke-[2.5]" />
            </span>
            <span>Onay Bekliyor</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-rose-900">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-rose-500 text-rose-500">
              <X className="h-2.5 w-2.5 stroke-[2.5]" />
            </span>
            <span>Eksik</span>
          </div>
        </div>
      </div>

      {/* Section 1: Student-Uploaded Required Docs */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Sizin Yüklemeniz Gereken Belgeler
          </h3>
          <span className="text-[11px] text-slate-400">
            Yüklemek için belge kartına tıklayın
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {studentDocs.map(renderDocPill)}
        </div>
      </div>

      {/* Section 2: ADVICE / Sponsor Uploaded Docs */}
      {adviceDocs.length > 0 && (
        <div className="space-y-2.5 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-brand-700" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-700">
                ADVICE / Sponsor Tarafından Yüklenecek Belgeler
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              DS-2019 dahil bu belgeler vize öncesi ADVICE tarafından yüklenir; hazır olduğunda buradan indirebilirsiniz.
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {adviceDocs.map(renderDocPill)}
          </div>
        </div>
      )}

      {/* Instant Document Upload / View Modal */}
      {selectedDocConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50">
              <div className="flex items-center gap-2.5">
                {isSelectedAdviceDoc ? (
                  <Lock className="h-5 w-5 text-brand-700" />
                ) : (
                  <FileText className="h-5 w-5 text-brand-700" />
                )}
                <div>
                  <h3 className="text-sm font-bold text-brand-900">
                    {selectedDocConfig.label}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isSelectedAdviceDoc
                      ? "ADVICE / Sponsor Belgesi (Salt Okunur)"
                      : "Belge Yükleme & Durum Penceresi"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDocConfig(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {/* Existing Document Info if already uploaded */}
              {selectedExisting && (
                <div
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    selectedExisting.verificationStatus === "APPROVED"
                      ? "border-emerald-200 bg-emerald-50/70"
                      : selectedExisting.verificationStatus === "PENDING"
                      ? "border-amber-200 bg-amber-50/70"
                      : "border-rose-200 bg-rose-50/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 truncate max-w-[220px]">
                      Mevcut: {selectedExisting.fileName}
                    </span>
                    {viewUrl && (
                      <a
                        href={viewUrl}
                        target={selectedExisting.fileUrl === "SYSTEM_CV" ? undefined : "_blank"}
                        rel={selectedExisting.fileUrl === "SYSTEM_CV" ? undefined : "noreferrer"}
                        className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline shrink-0"
                      >
                        <span>Görüntüle</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Durum:{" "}
                    <strong>
                      {isSelectedAdviceDoc
                        ? "ADVICE Tarafından Yüklendi"
                        : selectedExisting.verificationStatus === "APPROVED"
                        ? "Danışman Tarafından Onaylandı"
                        : selectedExisting.verificationStatus === "PENDING"
                        ? "Danışman Onayı Bekliyor"
                        : "Revize / Yeniden Yükleme İstendi"}
                    </strong>
                  </p>
                  {selectedExisting.rejectionReason && (
                    <p className="text-[11px] font-semibold text-rose-700">
                      Not: {selectedExisting.rejectionReason}
                    </p>
                  )}
                </div>
              )}

              {/* Read-only view for ADVICE-uploaded documents */}
              {isSelectedAdviceDoc ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4 text-slate-700 leading-relaxed space-y-1.5">
                    <p className="font-bold text-brand-900">
                      Bu belge ADVICE / Sponsor tarafından yüklenir.
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {selectedDocConfig.stageHint ||
                        "İlgili aşama tamamlandığında danışmanınız belgeyi sisteme yükleyecek ve buradan indirebileceksiniz."}
                    </p>
                  </div>
                  <div className="flex justify-end pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedDocConfig(null)}
                      className="rounded-xl bg-brand-900 px-4 py-2 font-bold text-white hover:bg-brand-800"
                    >
                      Kapat
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Special CTA for CV document */}
                  {selectedDocConfig.type === "CV" && (
                    <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3.5 flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="font-bold text-brand-900 flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-brand-600" />
                          Sistemden İngilizce CV Oluştur
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Ekstra dosya hazırlamanıza gerek kalmadan CV sorularını portaldan doldurabilirsiniz.
                        </p>
                      </div>
                      <Link
                        href="/cv"
                        onClick={() => setSelectedDocConfig(null)}
                        className="shrink-0 rounded-xl bg-brand-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-brand-700"
                      >
                        CV Formuma Git →
                      </Link>
                    </div>
                  )}

                  {/* Upload Form */}
                  <form onSubmit={handleUpload} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block font-bold text-slate-700">
                        {selectedExisting
                          ? "Yeni Dosya ile Güncelle (PDF, JPG, PNG)"
                          : selectedDocConfig.type === "CV"
                          ? "Veya Hazır CV Dosyası Yükleyin (Opsiyonel)"
                          : "Dosya Seçin (PDF, JPG, PNG)"}
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                        className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:border-brand-700"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Danışmana Not (Opsiyonel)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Belgeyle ilgili eklemek istediğiniz not…"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-brand-700 focus:outline-none"
                      />
                    </div>

                    {feedback && (
                      <div
                        className={`flex items-center gap-2 rounded-xl p-3 text-xs font-semibold ${
                          feedback.type === "success"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {feedback.type === "success" ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                        <span>{feedback.message}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setSelectedDocConfig(null)}
                        className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Kapat
                      </button>
                      <button
                        type="submit"
                        disabled={!file || isUploading}
                        className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                      >
                        {isUploading ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Yükleniyor…</span>
                          </>
                        ) : (
                          <>
                            <UploadCloud className="h-3.5 w-3.5 text-sky-400" />
                            <span>Belgeyi Yükle</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
