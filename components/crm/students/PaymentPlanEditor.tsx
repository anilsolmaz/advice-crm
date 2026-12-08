"use client";

import { useState } from "react";
import type { Currency } from "@prisma/client";
import { Lock, Plus, Trash2, Check } from "lucide-react";
import { updateStudentPaymentPlan } from "@/actions/crm/students";
import { getInstallmentPaidAmount } from "@/lib/utils/currency";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import { cn } from "@/lib/utils/cn";

export interface EditablePaymentPlan {
  id: string;
  description: string;
  totalAmount: unknown;
  currency: Currency;
  installments: Array<{
    id: string;
    sequence: number;
    amount: unknown;
    currency: Currency;
    dueDate: Date | string;
    isPaid: boolean;
    paidAmount?: unknown;
    notes?: string | null;
  }>;
}

interface EditorRow {
  localKey: string;
  id?: string;
  amount: string;
  dueDate: string;
  notes: string;
  isPaid: boolean;
  paidAmount: number;
}

interface Props {
  payment: EditablePaymentPlan;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toDateInputValue(val: Date | string | null | undefined): string {
  if (!val) return new Date().toISOString().slice(0, 10);
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function addMonthsToDateStr(dateStr: string, months: number): string {
  const base = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setMonth(fallback.getMonth() + months);
    return fallback.toISOString().slice(0, 10);
  }
  base.setMonth(base.getMonth() + months);
  return base.toISOString().slice(0, 10);
}

export function PaymentPlanEditor({ payment, onCancel, onSaved }: Props) {
  const { isSubmitting, runGuarded } = useSubmitGuard();
  const [description, setDescription] = useState(payment.description || "");
  const [currency, setCurrency] = useState<Currency>(payment.currency || "USD");
  const [rows, setRows] = useState<EditorRow[]>(() =>
    [...(payment.installments || [])]
      .sort((a, b) => a.sequence - b.sequence)
      .map((inst) => ({
        localKey: inst.id,
        id: inst.id,
        amount: String(Number(inst.amount || 0)),
        dueDate: toDateInputValue(inst.dueDate),
        notes: inst.notes || "",
        isPaid: Boolean(inst.isPaid),
        paidAmount: getInstallmentPaidAmount(inst),
      })),
  );
  const [targetTotal, setTargetTotal] = useState(() =>
    String(round2(Number(payment.totalAmount || 0))),
  );
  const [error, setError] = useState<string | null>(null);

  const hasAnyCollected = rows.some((r) => r.isPaid || r.paidAmount > 0);
  const paidSum = round2(rows.reduce((s, r) => s + r.paidAmount, 0));
  const plannedTotal = round2(rows.reduce((s, r) => s + (Number(r.amount) || 0), 0));
  const remainingSum = Math.max(0, round2(plannedTotal - paidSum));

  function handleSplitUnpaid() {
    setError(null);
    const target = Number(targetTotal);
    if (!Number.isFinite(target) || target <= 0) {
      setError("Eşit bölme için geçerli bir toplam tutar giriniz.");
      return;
    }

    const unpaidIndices = rows
      .map((r, i) => (!r.isPaid && r.paidAmount === 0 ? i : -1))
      .filter((i) => i >= 0);

    if (unpaidIndices.length === 0) {
      setError("Bölünecek ödenmemiş taksit satırı bulunamadı.");
      return;
    }

    const lockedSum = round2(
      rows
        .filter((r) => r.isPaid || r.paidAmount > 0)
        .reduce((s, r) => s + (Number(r.amount) || 0), 0),
    );
    const remaining = round2(target - lockedSum);

    if (remaining <= 0) {
      setError(
        `Hedef toplam tutar, mevcut ödenmiş/kısmi ödenmiş taksitlerin toplamından (${lockedSum} ${currency}) büyük olmalıdır.`,
      );
      return;
    }

    const per = round2(remaining / unpaidIndices.length);
    const lastIdx = unpaidIndices[unpaidIndices.length - 1];

    setRows((prev) =>
      prev.map((row, idx) => {
        if (!unpaidIndices.includes(idx)) return row;
        const amt =
          idx === lastIdx
            ? round2(remaining - per * (unpaidIndices.length - 1))
            : per;
        return { ...row, amount: String(amt) };
      }),
    );
  }

  function handleAddRow() {
    setError(null);
    const lastDate = rows[rows.length - 1]?.dueDate || new Date().toISOString().slice(0, 10);
    setRows((prev) => [
      ...prev,
      {
        localKey: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        amount: "0",
        dueDate: addMonthsToDateStr(lastDate, 1),
        notes: "",
        isPaid: false,
        paidAmount: 0,
      },
    ]);
  }

  function handleRemoveRow(localKey: string) {
    setError(null);
    if (rows.length <= 1) {
      setError("Ödeme planında en az 1 taksit bulunmalıdır.");
      return;
    }
    setRows((prev) => prev.filter((r) => r.localKey !== localKey));
  }

  function handleSave() {
    setError(null);
    const cleanDesc = description.trim();
    if (!cleanDesc) {
      setError("Ödeme planı açıklaması boş olamaz.");
      return;
    }
    if (rows.length === 0) {
      setError("Ödeme planında en az 1 taksit bulunmalıdır.");
      return;
    }

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const amt = round2(Number(r.amount));
      if (!r.dueDate) {
        setError(`${i + 1}. taksit için geçerli bir vade tarihi giriniz.`);
        return;
      }
      if (!r.isPaid && r.paidAmount > 0) {
        if (!Number.isFinite(amt) || amt < r.paidAmount - 0.005) {
          setError(
            `${i + 1}. taksit tutarı ödenen tutardan (${r.paidAmount} ${currency}) düşük olamaz.`,
          );
          return;
        }
      } else if (!r.isPaid) {
        if (!Number.isFinite(amt) || amt <= 0) {
          setError(`${i + 1}. taksit tutarı 0'dan büyük olmalıdır.`);
          return;
        }
      }
    }

    void runGuarded(async () => {
      const res = await updateStudentPaymentPlan({
        paymentId: payment.id,
        description: cleanDesc,
        currency,
        installments: rows.map((r) => ({
          id: r.id,
          amount: round2(Number(r.amount)),
          dueDate: r.dueDate,
          notes: r.notes.trim() || null,
        })),
      });

      if (res.success) {
        onSaved("Ödeme planı güncellendi.");
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-bold text-brand-900">Ödeme Planını Düzenle</h4>
          <p className="text-[11px] text-slate-500">
            Ödenmemiş taksitlerin tutar, vade ve satır sayısını güncelleyebilirsiniz. Ödenmiş taksitler muhasebe bütünlüğü için kilitlidir.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5">
          <label className="mb-1 block font-semibold text-slate-700">Açıklama</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-900"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block font-semibold text-slate-700">Para Birimi</label>
          <select
            value={currency}
            disabled={hasAnyCollected}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
            title={
              hasAnyCollected
                ? "Tahsilat yapılmış planın para birimi değiştirilemez"
                : undefined
            }
          >
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="TRY">TRY</option>
          </select>
        </div>

        <div className="sm:col-span-5">
          <label className="mb-1 block font-semibold text-slate-700">
            Yeni Toplam Tutar &amp; Hızlı Dağıtım
          </label>
          <div className="flex gap-1.5">
            <input
              type="number"
              step="0.01"
              value={targetTotal}
              onChange={(e) => setTargetTotal(e.target.value)}
              className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-900"
            />
            <button
              type="button"
              onClick={handleSplitUnpaid}
              className="flex-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1.5 font-semibold text-brand-700 hover:bg-brand-50 transition-colors"
            >
              Ödenmemişlere Eşit Böl
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-700">
            Taksit Kalemleri ({rows.length} kalem)
          </span>
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 font-bold text-brand-700 hover:bg-brand-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Taksit Ekle
          </button>
        </div>

        <div className="space-y-2">
          {rows.map((row, idx) => {
            const isPartial = !row.isPaid && row.paidAmount > 0;
            const isLocked = row.isPaid;

            return (
              <div
                key={row.localKey}
                className={cn(
                  "grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded-xl border p-2.5",
                  isLocked
                    ? "border-emerald-200 bg-emerald-50/50"
                    : isPartial
                    ? "border-amber-200 bg-amber-50/40"
                    : "border-slate-200 bg-white",
                )}
              >
                <div className="sm:col-span-2 flex items-center gap-1.5">
                  <span className="font-bold text-slate-700">#{idx + 1}</span>
                  {isLocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <Lock className="h-2.5 w-2.5" />
                      Ödendi · Kilitli
                    </span>
                  ) : isPartial ? (
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Kısmi ({row.paidAmount} {currency})
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Bekliyor
                    </span>
                  )}
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-0.5 block text-[10px] font-semibold text-slate-400 sm:hidden">
                    Tutar ({currency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={isPartial ? row.paidAmount : 0.01}
                    disabled={isLocked}
                    value={row.amount}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((r) =>
                          r.localKey === row.localKey ? { ...r, amount: val } : r,
                        ),
                      );
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-0.5 block text-[10px] font-semibold text-slate-400 sm:hidden">
                    Vade Tarihi
                  </label>
                  <input
                    type="date"
                    disabled={isLocked}
                    value={row.dueDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((r) =>
                          r.localKey === row.localKey ? { ...r, dueDate: val } : r,
                        ),
                      );
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="sm:col-span-3">
                  <input
                    type="text"
                    disabled={isLocked}
                    placeholder="Ön Kayıt Ücreti / Taksit notu"
                    value={row.notes}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((r) =>
                          r.localKey === row.localKey ? { ...r, notes: val } : r,
                        ),
                      );
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  {!isLocked && !isPartial ? (
                    <button
                      type="button"
                      disabled={rows.length <= 1}
                      onClick={() => handleRemoveRow(row.localKey)}
                      title="Taksiti kaldır"
                      className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-30 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <span className="p-1.5 text-slate-300" title="Tahsilat olduğu için silinemez">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-4 text-[11px]">
          <span className="text-slate-600">
            Ödenen:{" "}
            <strong className="text-emerald-700">
              {paidSum} {currency}
            </strong>
          </span>
          <span className="text-slate-600">
            Kalan:{" "}
            <strong className="text-amber-700">
              {remainingSum} {currency}
            </strong>
          </span>
          <span className="text-slate-600">
            Yeni Plan Toplamı:{" "}
            <strong className="text-brand-900">
              {plannedTotal} {currency}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            İptal
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-3.5 py-1.5 font-bold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            {isSubmitting ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
