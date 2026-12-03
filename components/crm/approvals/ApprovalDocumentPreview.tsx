// components/crm/approvals/ApprovalDocumentPreview.tsx
"use client";

import Link from "next/link";
import {
  FileText,
  ExternalLink,
  Download,
  Image as ImageIcon,
  File,
} from "lucide-react";
import { formatApprovalValue } from "@/lib/utils/approval";

interface Props {
  entityType: string;
  studentId: string;
  newData: Record<string, unknown>;
  onNavigate?: () => void;
}

export function ApprovalDocumentPreview({
  entityType,
  studentId,
  newData,
  onNavigate,
}: Props) {
  const rawFileUrl = typeof newData?.fileUrl === "string" ? newData.fileUrl.trim() : "";
  if (entityType !== "DOCUMENT" && !rawFileUrl) {
    return null;
  }

  if (!rawFileUrl) {
    return null;
  }

  const fileName =
    typeof newData?.fileName === "string" && newData.fileName.trim()
      ? newData.fileName.trim()
      : "Belge";
  const docTypeLabel =
    typeof newData?.type === "string"
      ? formatApprovalValue("type", newData.type)
      : "Yüklenen Belge";
  const fileSizeLabel =
    newData?.fileSizeBytes !== undefined && newData?.fileSizeBytes !== null
      ? formatApprovalValue("fileSizeBytes", newData.fileSizeBytes)
      : null;

  if (rawFileUrl === "SYSTEM_CV") {
    return (
      <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900">
              İngilizce CV (Sistem Formu)
            </p>
            <p className="text-[11px] text-slate-600">{fileName}</p>
          </div>
        </div>
        <Link
          href={`/students/${studentId}/cv`}
          onClick={onNavigate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-800 transition-colors"
        >
          <span>CV&apos;yi İncele &amp; PDF İndir</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  const isViewableUrl =
    rawFileUrl.startsWith("/uploads/") || rawFileUrl.startsWith("http");
  if (!isViewableUrl) return null;

  const cleanUrlWithoutQuery = rawFileUrl.split("?")[0].toLowerCase();
  const ext = (cleanUrlWithoutQuery.split(".").pop() || "").toLowerCase();
  const isImage = ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);
  const isPdf = ext === "pdf";
  const downloadHref = `${rawFileUrl}${rawFileUrl.includes("?") ? "&" : "?"}download=1`;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            {isImage ? (
              <ImageIcon className="h-4.5 w-4.5" />
            ) : (
              <FileText className="h-4.5 w-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              Belge Önizleme — {docTypeLabel}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {fileName}
              {fileSizeLabel ? ` · ${fileSizeLabel}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={rawFileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100 transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Yeni Sekmede Aç
          </a>
          <a
            href={downloadHref}
            download={fileName}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            İndir
          </a>
        </div>
      </div>

      {/* Inline Body */}
      <div className="p-3 bg-slate-100/70">
        {isImage ? (
          <div className="flex justify-center rounded-lg border border-slate-200 bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={rawFileUrl}
              alt={fileName}
              className="max-h-[420px] w-auto object-contain rounded"
            />
          </div>
        ) : isPdf ? (
          <iframe
            src={rawFileUrl}
            title={fileName}
            className="w-full h-[460px] rounded-lg border border-slate-200 bg-white"
          />
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white py-8 px-4 text-center">
            <File className="h-8 w-8 text-slate-400 mb-2" />
            <p className="text-xs font-semibold text-slate-700">
              Bu dosya formatı ({ext ? `.${ext}` : "belge"}) tarayıcıda doğrudan önizlenemiyor.
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              İncelemek için yukarıdaki &ldquo;İndir&rdquo; veya &ldquo;Yeni Sekmede Aç&rdquo; butonunu kullanabilirsiniz.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
