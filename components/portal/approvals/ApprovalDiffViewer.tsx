// components/portal/approvals/ApprovalDiffViewer.tsx
import Link from "next/link";
import { CheckCircle2, Clock, AlertCircle, Calendar, ShieldCheck, ExternalLink } from "lucide-react";
import type { PendingApproval } from "@prisma/client";
import { LocalDateTime } from "@/components/common/LocalDateTime";

interface Props {
  approvals: PendingApproval[];
}

import {
  APPROVAL_FIELD_LABELS,
  APPROVAL_ENTITY_LABELS,
  filterApprovalKeys,
  formatApprovalValue,
} from "@/lib/utils/approval";

export function ApprovalDiffViewer({ approvals }: Props) {
  if (approvals.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-12 text-center shadow-sm">
        <ShieldCheck className="mx-auto h-12 w-12 text-slate-200 mb-3" />
        <h3 className="text-base font-bold text-slate-800">Bekleyen Talep Bulunmuyor</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          Profilinizde veya evraklarınızda yaptığınız tüm güncellemeler ve danışman değerlendirmeleri burada listelenir.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {approvals.map((approval) => {
        const isPending = approval.status === "PENDING";
        const isApproved = approval.status === "APPROVED";
        const isRevision = approval.status === "REVISION_REQUESTED";

        const oldData = (approval.oldData as Record<string, unknown>) || {};
        const newData = (approval.newData as Record<string, unknown>) || {};

        // Find keys that changed, excluding raw internal IDs
        const changedKeys = filterApprovalKeys(
          Object.keys(newData).filter((key) => {
            return JSON.stringify(oldData[key]) !== JSON.stringify(newData[key]);
          }),
        );
        const isSystemCv = newData.fileUrl === "SYSTEM_CV";
        const uploadedFileUrl =
          typeof newData.fileUrl === "string" && newData.fileUrl.startsWith("/uploads/")
            ? newData.fileUrl
            : null;

        return (
          <div
            key={approval.id}
            className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4"
          >
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isSystemCv
                      ? "İngilizce CV Gönderimi"
                      : APPROVAL_ENTITY_LABELS[approval.entityType] || "Bilgi Güncelleme Talebi"}
                  </h3>
                  {isSystemCv && (
                    <Link
                      href="/cv?preview=1"
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 hover:bg-brand-100 transition-colors"
                    >
                      <span>CV Önizle / PDF İndir</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  {uploadedFileUrl && (
                    <a
                      href={uploadedFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 hover:bg-brand-100 transition-colors"
                    >
                      <span>Yüklenen Belgeyi Görüntüle</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    Talep Tarihi:{" "}
                    <strong className="font-semibold text-slate-700">
                      <LocalDateTime
                        value={approval.createdAt}
                        variant="datetime"
                        showTimezone
                      />
                    </strong>
                  </span>
                  {approval.reviewedAt && (
                    <span>
                      · Değerlendirme:{" "}
                      <strong className="font-semibold text-slate-700">
                        <LocalDateTime
                          value={approval.reviewedAt}
                          variant="datetime"
                        />
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Status pill */}
              <div>
                {isApproved && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Onaylandı & Sisteme İşlendi
                  </span>
                )}
                {isPending && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                    <Clock className="h-4 w-4" />
                    Danışman Değerlendirmesinde
                  </span>
                )}
                {isRevision && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                    <AlertCircle className="h-4 w-4" />
                    Revize / Düzeltme İstendi
                  </span>
                )}
              </div>
            </div>

            {/* Advisor rejection/feedback note */}
            {isRevision && approval.rejectionReason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900">
                <p className="font-bold flex items-center gap-1.5 text-rose-800 mb-1">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  Danışmanınızın Açıklaması:
                </p>
                <p className="leading-relaxed pl-5.5">{approval.rejectionReason}</p>
              </div>
            )}

            {/* Diff Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-slate-500">
                    <th className="py-2.5 px-4 text-left font-semibold w-1/4">Alan Adı</th>
                    <th className="py-2.5 px-4 text-left font-semibold w-3/8">Eski Değer</th>
                    <th className="py-2.5 px-4 text-left font-semibold w-3/8">Yeni Talep</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {changedKeys.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-4 text-center text-slate-400">
                        Değişiklik verisi bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    changedKeys.map((key) => {
                      const oldVal = oldData[key];
                      const newVal = newData[key];

                      return (
                        <tr key={key} className="hover:bg-slate-50/50">
                          <td className="py-3 px-4 font-semibold text-slate-800">
                            {APPROVAL_FIELD_LABELS[key] ?? key}
                          </td>
                          <td className="py-3 px-4 text-rose-600 line-through bg-rose-50/30 font-medium">
                            {oldVal !== null && oldVal !== undefined && String(oldVal).trim() !== ""
                              ? formatApprovalValue(key, oldVal)
                              : "—"}
                          </td>
                          <td className="py-3 px-4 text-emerald-700 font-semibold bg-emerald-50/30">
                            {key === "fileUrl" &&
                            typeof newVal === "string" &&
                            newVal.startsWith("/uploads/") ? (
                              <a
                                href={newVal}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-brand-700 hover:underline font-bold"
                              >
                                <span>Belgeyi Aç</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : newVal !== null && newVal !== undefined && String(newVal).trim() !== ""
                              ? formatApprovalValue(key, newVal)
                              : "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
