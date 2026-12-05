// components/crm/accounting/AddAccountingEntryModal.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Landmark,
  Banknote,
  CreditCard,
  Calculator,
  AlertCircle,
} from "lucide-react";
import type { Currency } from "@prisma/client";
import {
  createAccountingEntry,
  type AccountingEntryInput,
} from "@/actions/crm/accounting";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import { CATEGORY_LABELS } from "@/lib/accounting/currencySummary";

interface Props {
  students: { id: string; fullName: string }[];
  schools: { id: string; name: string; country: string }[];
  advisors: { id: string; fullName: string }[];
  defaultDateIso: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddAccountingEntryModal({
  students,
  schools,
  advisors,
  defaultDateIso,
  onClose,
  onSuccess,
}: Props) {
  const router = useRouter();
  const createGuard = useSubmitGuard();
  const [error, setError] = useState<string | null>(null);
  const [useFxConversion, setUseFxConversion] = useState(false);

  const [form, setForm] = useState<AccountingEntryInput>({
    type: "INCOME",
    category: "TUITION",
    studentId: "",
    partnerSchoolId: "",
    advisorId: "",
    description: "",
    amount: "",
    currency: "USD",
    paymentMethod: "BANK_TRANSFER",
    originalCurrency: "TRY",
    originalAmount: "",
    exchangeRate: "",
    weeksSold: null,
    grossAmount: null,
    netAmount: null,
    transactionDate: defaultDateIso.slice(0, 10),
    isPaid: true,
    notes: "",
  });

  const showSchoolFields = form.category === "SCHOOL_COMMISSION";

  const origAmtNum = Number(form.originalAmount);
  const fxRateNum = Number(form.exchangeRate);
  let fxPreview: number | null = null;
  if (
    useFxConversion &&
    form.originalCurrency &&
    form.originalCurrency !== form.currency &&
    Number.isFinite(origAmtNum) &&
    origAmtNum > 0 &&
    Number.isFinite(fxRateNum) &&
    fxRateNum > 0
  ) {
    fxPreview =
      form.currency === "TRY" && form.originalCurrency !== "TRY"
        ? Math.round(origAmtNum * fxRateNum * 100) / 100
        : Math.round((origAmtNum / fxRateNum) * 100) / 100;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload: AccountingEntryInput = {
      ...form,
      studentId: form.studentId || null,
      partnerSchoolId: showSchoolFields ? form.partnerSchoolId || null : null,
      advisorId: form.advisorId || null,
      originalCurrency: useFxConversion ? form.originalCurrency || null : null,
      originalAmount: useFxConversion ? form.originalAmount || null : null,
      exchangeRate: useFxConversion ? form.exchangeRate || null : null,
      weeksSold: showSchoolFields ? form.weeksSold : null,
      grossAmount: showSchoolFields ? form.grossAmount : null,
      netAmount: showSchoolFields ? form.netAmount : null,
      notes: form.notes?.trim() || null,
    };

    if (
      useFxConversion &&
      fxPreview &&
      (!payload.amount || Number(payload.amount) <= 0)
    ) {
      payload.amount = fxPreview;
    }

    if (!payload.description.trim()) {
      setError("Lütfen açıklama girin.");
      return;
    }
    if (!Number.isFinite(Number(payload.amount)) || Number(payload.amount) <= 0) {
      setError("Lütfen 0'dan büyük geçerli bir tutar girin.");
      return;
    }

    void createGuard.runGuarded(async () => {
      const res = await createAccountingEntry(payload);
      if (res.success) {
        router.refresh();
        onSuccess();
      } else {
        setError(res.error || "Kayıt oluşturulamadı.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between bg-brand-900 px-6 py-4 text-white">
          <h3 className="text-sm font-bold">Yeni Muhasebe Kaydı</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 space-y-3.5 text-xs max-h-[82vh] overflow-y-auto"
        >
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-800 font-bold">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: Type, Category, Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Tür *
              </label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value as "INCOME" | "EXPENSE" | "COMMISSION",
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
              >
                <option value="INCOME">Alınan (Gelir)</option>
                <option value="EXPENSE">Verilen (Gider)</option>
                <option value="COMMISSION">Komisyon</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Kategori *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Tarih *
              </label>
              <input
                type="date"
                required
                value={form.transactionDate || ""}
                onChange={(e) =>
                  setForm({ ...form, transactionDate: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              />
            </div>
          </div>

          {/* Row 2: Description */}
          <div>
            <label className="mb-1 block font-bold text-slate-700">
              Açıklama *
            </label>
            <input
              type="text"
              required
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Örn: WAT Ön Kayıt / Ofis Kirası / EC Dublin 12 Hafta Komisyon"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
            />
          </div>

          {/* Row 3: Amount, Currency, Channel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Tutar *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="Örn: 1500"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Para Birimi *
              </label>
              <select
                value={form.currency}
                onChange={(e) =>
                  setForm({ ...form, currency: e.target.value as Currency })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="TRY">TRY (₺)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700">
              Ödeme Kanalı
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "BANK_TRANSFER", label: "Banka", icon: Landmark },
                { key: "CASH", label: "Nakit", icon: Banknote },
                { key: "CREDIT_CARD", label: "Kart / POS", icon: CreditCard },
              ].map((opt) => {
                const Icon = opt.icon;
                const active =
                  (form.paymentMethod || "BANK_TRANSFER") === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setForm({ ...form, paymentMethod: opt.key })}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border p-2 font-bold transition-colors ${
                      active
                        ? "border-brand-900 bg-brand-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 4: Student & Advisor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Öğrenci (Ops.)
              </label>
              <select
                value={form.studentId || ""}
                onChange={(e) =>
                  setForm({ ...form, studentId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <option value="">Seçilmedi</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Danışman (Ops.)
              </label>
              <select
                value={form.advisorId || ""}
                onChange={(e) =>
                  setForm({ ...form, advisorId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <option value="">Otomatik (Ben)</option>
                {advisors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* School-Week Fields ONLY when category === SCHOOL_COMMISSION */}
          {showSchoolFields && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-3">
              <div className="sm:col-span-4">
                <label className="mb-1 block font-bold text-brand-900">
                  Partner Okul
                </label>
                <select
                  value={form.partnerSchoolId || ""}
                  onChange={(e) =>
                    setForm({ ...form, partnerSchoolId: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5"
                >
                  <option value="">Seçilmedi</option>
                  {schools.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name} ({sc.country})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-brand-900">
                  Hafta
                </label>
                <input
                  type="number"
                  value={form.weeksSold ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, weeksSold: e.target.value })
                  }
                  placeholder="12"
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="mb-1 block font-bold text-brand-900">
                  Gross
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.grossAmount ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, grossAmount: e.target.value })
                  }
                  placeholder="4800"
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-bold text-brand-900">
                  Net Invoice
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.netAmount ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, netAmount: e.target.value })
                  }
                  placeholder="3600"
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                />
              </div>
            </div>
          )}

          {/* Collapsible FX detail */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={useFxConversion}
                onChange={(e) => setUseFxConversion(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Calculator className="h-3.5 w-3.5 text-amber-600" />
              <span>Farklı dövizden kur detayı ekle</span>
            </label>

            {useFxConversion && (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={form.originalCurrency || "TRY"}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        originalCurrency: e.target.value as Currency,
                      })
                    }
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                  >
                    <option value="TRY">TRY (₺)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={form.originalAmount ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, originalAmount: e.target.value })
                    }
                    placeholder="Orijinal Tutar"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    step="0.0001"
                    value={form.exchangeRate ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, exchangeRate: e.target.value })
                    }
                    placeholder="Kur"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                  />
                </div>
                {fxPreview !== null && (
                  <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] text-emerald-900">
                    <span>
                      Karşılık:{" "}
                      <strong>
                        {fxPreview.toLocaleString("tr-TR")} {form.currency}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, amount: String(fxPreview) })
                      }
                      className="font-bold underline text-emerald-700"
                    >
                      Tutara Uygula
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <input
              type="text"
              value={form.notes || ""}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Dekont / Not (Opsiyonel)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={createGuard.isSubmitting}
              className="rounded-xl bg-brand-900 px-5 py-2 font-bold text-white hover:bg-brand-800 disabled:opacity-50"
            >
              {createGuard.isSubmitting ? "Kaydediliyor..." : "Kaydet"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
