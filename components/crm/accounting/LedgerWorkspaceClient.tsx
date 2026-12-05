// components/crm/accounting/LedgerWorkspaceClient.tsx
"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSubmitGuard } from "@/lib/hooks/useSubmitGuard";
import {
  Landmark,
  Plus,
  Ban,
  Lock,
  Unlock,
  ArrowRightLeft,
  Receipt,
  Printer,
  CheckCircle2,
  X,
  Wallet,
  Building2,
} from "lucide-react";
import {
  createFinancialAccount,
  createLedgerEntry,
  recognizeDeferredRevenue,
  voidLedgerTransaction,
  toggleAccountingPeriodLock,
} from "@/actions/crm/ledger";
import type { Currency } from "@prisma/client";

export interface LedgerAccountRow {
  id: string;
  name: string;
  type: string;
  bankName: string | null;
  iban: string | null;
  currency: Currency;
  creditLimit: number | null;
  balance: number;
}

export interface LedgerTransactionRow {
  id: string;
  transactionDate: string;
  description: string;
  departmentId: string | null;
  departmentName: string;
  studentId: string | null;
  studentName: string | null;
  currency: Currency;
  amount: number;
  status: string;
  voidReason: string | null;
  accountName: string;
  categoryCode: string;
  hasOpenDeferred: boolean;
  lines: {
    id: string;
    accountCode: string;
    accountName: string | null;
    direction: string;
    amount: number;
    isDeferredRevenue: boolean;
    notes: string | null;
  }[];
}

export interface PeriodLockRow {
  id: string;
  year: number;
  month: number;
  isLocked: boolean;
  lockedByName: string;
  lockedAt: string;
  notes: string | null;
}

interface Props {
  departments: { id: string; name: string }[];
  accounts: LedgerAccountRow[];
  transactions: LedgerTransactionRow[];
  periodLocks: PeriodLockRow[];
  students: { id: string; fullName: string; program: string }[];
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  TRY: "₺",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  BANK: "Banka Hesabı",
  CASH: "Kasa",
  CREDIT_CARD: "Kredi Kartı",
  LOAN: "Kredi",
  PERSONNEL_ADVANCE: "Personel Avans",
};

const CATEGORY_META: Record<string, { label: string; cls: string }> = {
  EARNED_REVENUE: { label: "Kazanılmış Gelir", cls: "bg-emerald-50 text-emerald-700" },
  DEFERRED_REVENUE: { label: "Kazanılmamış Gelir", cls: "bg-amber-50 text-amber-800" },
  PASS_THROUGH: { label: "Aktarılan (Gelir Değil)", cls: "bg-sky-50 text-sky-700" },
  EXPENSE: { label: "Gider", cls: "bg-rose-50 text-rose-700" },
  OTHER: { label: "Yevmiye", cls: "bg-slate-100 text-slate-600" },
};

function fmtMoney(amount: number, currency: string) {
  return `${CURRENCY_SYMBOLS[currency] || ""}${amount.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function LedgerWorkspaceClient({
  departments,
  accounts,
  transactions,
  periodLocks,
  students,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const submitGuard = useSubmitGuard();
  const [tab, setTab] = useState<"ledger" | "accounts" | "student_cari" | "periods">("ledger");
  const [deptFilter, setDeptFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "POSTED" | "VOIDED">("ALL");
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<LedgerTransactionRow | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const [entryForm, setEntryForm] = useState({
    kind: "QUICK_EXPENSE" as
      | "QUICK_EXPENSE"
      | "DEFERRED_COLLECTION"
      | "EARNED_INCOME"
      | "PASS_THROUGH"
      | "COMMISSION",
    description: "",
    amount: "",
    currency: (accounts[0]?.currency || "TRY") as Currency,
    accountId: accounts[0]?.id || "",
    departmentId: departments[0]?.id || "",
    studentId: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const [accForm, setAccForm] = useState({
    name: "",
    type: "BANK" as "BANK" | "CASH" | "CREDIT_CARD" | "LOAN" | "PERSONNEL_ADVANCE",
    bankName: "",
    iban: "",
    currency: "TRY" as Currency,
    creditLimit: "",
  });

  const [lockYear, setLockYear] = useState(new Date().getFullYear());
  const [lockMonth, setLockMonth] = useState(new Date().getMonth() + 1);
  const [lockNotes, setLockNotes] = useState("");

  // Commission invoice generator preview
  const [invoiceData, setInvoiceData] = useState({
    partnerName: "ApplyBoard / EC English",
    invoiceNo: `ADV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
    studentName: students[0]?.fullName || "Öğrenci Adı",
    amount: "1250",
    currency: "GBP",
    notes: "Eğitim danışmanlığı komisyon faturası",
  });

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  // Strictly stack multi-currency KPIs vertically (never mix currency inline)
  const totals = useMemo(() => {
    const earned: Record<string, number> = {};
    const deferred: Record<string, number> = {};
    const passThrough: Record<string, number> = {};
    const expense: Record<string, number> = {};

    for (const tx of transactions) {
      if (tx.status !== "POSTED") continue;
      if (deptFilter && tx.departmentId !== deptFilter) continue;

      for (const l of tx.lines) {
        if (l.accountCode === "EARNED_REVENUE" && l.direction === "CREDIT") {
          earned[tx.currency] = (earned[tx.currency] || 0) + l.amount;
        }
        if (l.accountCode === "DEFERRED_REVENUE") {
          const sign = l.direction === "CREDIT" ? 1 : -1;
          deferred[tx.currency] = (deferred[tx.currency] || 0) + sign * l.amount;
        }
        if (l.accountCode === "PASS_THROUGH" && l.direction === "CREDIT") {
          passThrough[tx.currency] = (passThrough[tx.currency] || 0) + l.amount;
        }
        if (l.accountCode === "EXPENSE" && l.direction === "DEBIT") {
          expense[tx.currency] = (expense[tx.currency] || 0) + l.amount;
        }
      }
    }
    return { earned, deferred, passThrough, expense };
  }, [transactions, deptFilter]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (deptFilter && t.departmentId !== deptFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      return true;
    });
  }, [transactions, deptFilter, statusFilter]);

  const studentCariRows = useMemo(() => {
    const map = new Map<
      string,
      { studentId: string; studentName: string; byCurrency: Record<string, number>; count: number }
    >();
    for (const tx of transactions) {
      if (tx.status !== "POSTED" || !tx.studentId || !tx.studentName) continue;
      const cur = map.get(tx.studentId) || {
        studentId: tx.studentId,
        studentName: tx.studentName,
        byCurrency: {},
        count: 0,
      };
      cur.count += 1;
      cur.byCurrency[tx.currency] = (cur.byCurrency[tx.currency] || 0) + tx.amount;
      map.set(tx.studentId, cur);
    }
    return Array.from(map.values());
  }, [transactions]);

  function handleCreateEntry(e: React.FormEvent) {
    e.preventDefault();
    void submitGuard.runGuarded(async () => {
      const res = await createLedgerEntry({
        kind: entryForm.kind,
        description: entryForm.description,
        amount: Number(entryForm.amount),
        currency: entryForm.currency,
        accountId: entryForm.accountId,
        departmentId: entryForm.departmentId || null,
        studentId: entryForm.studentId || null,
        transactionDate: entryForm.transactionDate,
        notes: entryForm.notes,
      });
      if (res.success) {
        setEntryModalOpen(false);
        setEntryForm((p) => ({ ...p, description: "", amount: "", notes: "" }));
        notify("Çift taraflı muhasebe kaydı işlendi.");
        router.refresh();
      } else {
        notify(res.error || "Kayıt eklenemedi.");
      }
    });
  }

  function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    void submitGuard.runGuarded(async () => {
      const res = await createFinancialAccount({
        name: accForm.name,
        type: accForm.type,
        bankName: accForm.bankName,
        iban: accForm.iban,
        currency: accForm.currency,
        creditLimit: accForm.creditLimit ? Number(accForm.creditLimit) : null,
      });
      if (res.success) {
        setAccountModalOpen(false);
        setAccForm((p) => ({ ...p, name: "", bankName: "", iban: "", creditLimit: "" }));
        notify("Finansal hesap eklendi.");
        router.refresh();
      }
    });
  }

  function handleRecognize(txId: string) {
    void submitGuard.runGuarded(async () => {
      const res = await recognizeDeferredRevenue(txId);
      if (res.success) {
        notify("Kazanılmamış gelir, kazanılmış gelire aktarıldı.");
        router.refresh();
      } else {
        notify(res.error || "İşlem başarısız.");
      }
    });
  }

  function handleVoidConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!voidTarget) return;
    void submitGuard.runGuarded(async () => {
      const res = await voidLedgerTransaction(voidTarget.id, voidReason);
      if (res.success) {
        setVoidTarget(null);
        setVoidReason("");
        notify("Kayıt silinmeden iptal (VOID) edildi.");
        router.refresh();
      } else {
        notify(res.error || "İptal edilemedi.");
      }
    });
  }

  function handleToggleLock(year: number, month: number, lock: boolean) {
    startTransition(async () => {
      await toggleAccountingPeriodLock({ year, month, lock, notes: lockNotes });
      setLockNotes("");
      notify(lock ? `${month}/${year} dönemi kilitlendi.` : `${month}/${year} kilidi açıldı.`);
      router.refresh();
    });
  }

  function renderStackedMoney(map: Record<string, number>, colorClass: string) {
    const entries = Object.entries(map).filter(([, v]) => Math.abs(v) > 0.001);
    if (entries.length === 0) {
      return <p className="mt-1 text-lg font-extrabold text-slate-300">—</p>;
    }
    return (
      <div className="mt-1 space-y-0.5">
        {entries.map(([cur, val]) => (
          <p key={cur} className={`text-base font-extrabold leading-tight ${colorClass}`}>
            {fmtMoney(val, cur)}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-brand-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-600">
              MUHASEBE &amp; FİNANS FAZ 1 · ÇİFT TARAFLI DEFTER
            </p>
            <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
              ● Taksit tahsilatları iki ekrana otomatik işlenir
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Yevmiye, Hesaplar &amp; Dönem Kilidi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tüm bakiyeler çift taraflı hareketlerden hesaplanır. Silme yerine iptal kaydı, kazanılmamış→kazanılmış gelir geçişi ve aktarılan tutar ayrımı aktiftir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/accounting"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Klasik Muhasebe Raporu
          </Link>
          <button
            type="button"
            onClick={() => setInvoiceModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Komisyon Faturası (PDF)
          </button>
          <button
            type="button"
            onClick={() => {
              setEntryForm((p) => ({ ...p, kind: "QUICK_EXPENSE" }));
              setEntryModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Hızlı Gider Ekle
          </button>
          <button
            type="button"
            onClick={() => {
              setEntryForm((p) => ({ ...p, kind: "DEFERRED_COLLECTION" }));
              setEntryModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Hareket
          </button>
        </div>
      </div>

      {/* 4 Stacked-Currency KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Kazanılmış Gelir</p>
          {renderStackedMoney(totals.earned, "text-emerald-700")}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Kazanılmamış Gelir (Bakiye)</p>
          {renderStackedMoney(totals.deferred, "text-amber-700")}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Aktarılan Tutar (Gelir Sayılmaz)</p>
          {renderStackedMoney(totals.passThrough, "text-sky-700")}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Toplam Gider</p>
          {renderStackedMoney(totals.expense, "text-rose-700")}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ledger", label: "Çift Taraflı Yevmiye", icon: ArrowRightLeft },
            { id: "accounts", label: `Hesaplar (${accounts.length})`, icon: Landmark },
            { id: "student_cari", label: "Öğrenci Cari", icon: Wallet },
            { id: "periods", label: "Ay Kilidi", icon: Lock },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  tab === t.id
                    ? "bg-brand-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "ledger" && (
          <div className="flex items-center gap-2">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Tüm Departmanlar</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="ALL">Tümü</option>
              <option value="POSTED">Geçerli (POSTED)</option>
              <option value="VOIDED">İptal Edilenler (VOIDED)</option>
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: DOUBLE-ENTRY LEDGER */}
      {tab === "ledger" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-400">
                <th className="py-2.5 pr-3">Tarih</th>
                <th className="py-2.5 pr-3">Açıklama &amp; Departman</th>
                <th className="py-2.5 pr-3">Hesap</th>
                <th className="py-2.5 pr-3">Sınıf</th>
                <th className="py-2.5 pr-3 text-right">Tutar</th>
                <th className="py-2.5 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Henüz muhasebe hareketi girilmemiş. Sağ üstten &ldquo;Hızlı Gider Ekle&rdquo; veya &ldquo;Yeni Hareket&rdquo; ile başlayabilirsiniz.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const cat = CATEGORY_META[tx.categoryCode] || CATEGORY_META.OTHER;
                  const isVoided = tx.status === "VOIDED";
                  return (
                    <tr
                      key={tx.id}
                      className={isVoided ? "bg-slate-50/80 opacity-60" : "hover:bg-slate-50/70"}
                    >
                      <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                        {new Date(tx.transactionDate).toLocaleDateString("tr-TR")}
                      </td>
                      <td className="py-3 pr-3">
                        <p
                          className={`font-bold ${
                            isVoided ? "line-through text-slate-400" : "text-slate-900"
                          }`}
                        >
                          {tx.description}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {tx.departmentName}
                          {tx.studentName ? ` · Öğrenci: ${tx.studentName}` : ""}
                          {isVoided && tx.voidReason ? ` · İPTAL: ${tx.voidReason}` : ""}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-slate-700 font-semibold">{tx.accountName}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${cat.cls}`}
                        >
                          {cat.label}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-extrabold whitespace-nowrap text-slate-900">
                        {fmtMoney(tx.amount, tx.currency)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                        {!isVoided && tx.hasOpenDeferred && (
                          <button
                            type="button"
                            disabled={isPending || submitGuard.isSubmitting}
                            onClick={() => handleRecognize(tx.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Kazanılmışa Al
                          </button>
                        )}
                        {!isVoided && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => setVoidTarget(tx)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Ban className="h-3 w-3" />
                            İptal Et
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: ACCOUNTS (Balance computed strictly from LedgerLines) */}
      {tab === "accounts" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Hesap / Kasa / Kart Ekle
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {ACCOUNT_TYPE_LABELS[acc.type] || acc.type}
                    </span>
                    <h3 className="mt-1 text-sm font-extrabold text-slate-900">{acc.name}</h3>
                    {acc.bankName && <p className="text-[11px] text-slate-400">{acc.bankName}</p>}
                  </div>
                  <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-700">
                    {acc.currency}
                  </span>
                </div>
                <p className="text-2xl font-extrabold text-slate-900 pt-1">
                  {fmtMoney(acc.balance, acc.currency)}
                </p>
                {acc.iban && (
                  <p className="font-mono text-[10px] text-slate-400 truncate">{acc.iban}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT CARI */}
      {tab === "student_cari" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-extrabold text-slate-900 mb-3">
            Öğrenci Cari Hareket Özeti
          </h2>
          {studentCariRows.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Henüz öğrenci bağlantılı çift taraflı hareket bulunmuyor.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {studentCariRows.map((row) => (
                <div key={row.studentId} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <Link
                      href={`/students/${row.studentId}`}
                      className="text-xs font-extrabold text-slate-900 hover:underline"
                    >
                      {row.studentName}
                    </Link>
                    <p className="text-[11px] text-slate-400">{row.count} yevmiye hareketi</p>
                  </div>
                  <div className="text-right space-y-0.5">
                    {Object.entries(row.byCurrency).map(([cur, amt]) => (
                      <p key={cur} className="text-xs font-extrabold text-emerald-700">
                        {fmtMoney(amt, cur)}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PERIOD LOCKS (AY KİLİDİ) */}
      {tab === "periods" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">Dönem Kilit Geçmişi</h2>
            {periodLocks.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Henüz kilitlenmiş dönem yok.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {periodLocks.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {String(p.month).padStart(2, "0")}/{p.year}{" "}
                        <span
                          className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            p.isLocked
                              ? "bg-rose-50 text-rose-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {p.isLocked ? "Kilitli" : "Açık"}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {p.lockedByName} · {new Date(p.lockedAt).toLocaleDateString("tr-TR")}
                        {p.notes ? ` · ${p.notes}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggleLock(p.year, p.month, !p.isLocked)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      {p.isLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      {p.isLocked ? "Kilidi Aç" : "Kilitle"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit">
            <h3 className="text-sm font-extrabold text-slate-900">Dönem Kilitle</h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={lockYear}
                onChange={(e) => setLockYear(Number(e.target.value))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <select
                value={lockMonth}
                onChange={(e) => setLockMonth(Number(e.target.value))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, "0")}. Ay
                  </option>
                ))}
              </select>
            </div>
            <input
              value={lockNotes}
              onChange={(e) => setLockNotes(e.target.value)}
              placeholder="Not (Örn: KDV beyannamesi kapandı)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleToggleLock(lockYear, lockMonth, true)}
              className="w-full rounded-xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              Ayı Kilitle
            </button>
          </div>
        </div>
      )}

      {/* NEW ENTRY / QUICK EXPENSE MODAL */}
      {entryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setEntryModalOpen(false)}
        >
          <form
            onSubmit={handleCreateEntry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Çift Taraflı Muhasebe Kaydı
              </h3>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Hareket Tipi
                </label>
                <select
                  value={entryForm.kind}
                  onChange={(e) =>
                    setEntryForm((p) => ({
                      ...p,
                      kind: e.target.value as typeof entryForm.kind,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="QUICK_EXPENSE">Hızlı Gider</option>
                  <option value="DEFERRED_COLLECTION">Öğrenci Tahsilatı (Kazanılmamış Gelir)</option>
                  <option value="EARNED_INCOME">Doğrudan Kazanılmış Gelir</option>
                  <option value="PASS_THROUGH">Aktarılan Tutar (Okul/Sponsor — Gelir Değil)</option>
                  <option value="COMMISSION">Komisyon Tahsilatı</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Tarih</label>
                <input
                  type="date"
                  value={entryForm.transactionDate}
                  onChange={(e) =>
                    setEntryForm((p) => ({ ...p, transactionDate: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Açıklama *</label>
              <input
                required
                value={entryForm.description}
                onChange={(e) => setEntryForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Örn: Ofis kira ödemesi / Öğrenci UKVI harç aktarımı"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Hesap / Kasa *
                </label>
                <select
                  required
                  value={entryForm.accountId}
                  onChange={(e) => {
                    const acc = accounts.find((a) => a.id === e.target.value);
                    setEntryForm((p) => ({
                      ...p,
                      accountId: e.target.value,
                      currency: acc?.currency || p.currency,
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Tutar *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={entryForm.amount}
                  onChange={(e) => setEntryForm((p) => ({ ...p, amount: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Departman
                </label>
                <select
                  value={entryForm.departmentId}
                  onChange={(e) => setEntryForm((p) => ({ ...p, departmentId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="">Genel</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Öğrenci (Opsiyonel)
                </label>
                <select
                  value={entryForm.studentId}
                  onChange={(e) => setEntryForm((p) => ({ ...p, studentId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="">Bağlı öğrenci yok</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isPending || submitGuard.isSubmitting}
                className="rounded-xl bg-brand-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Kaydı İşle
              </button>
            </div>
          </form>
        </div>
      )}

      {/* NEW ACCOUNT MODAL */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setAccountModalOpen(false)}
        >
          <form
            onSubmit={handleCreateAccount}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <h3 className="text-sm font-extrabold text-slate-900">Yeni Finansal Hesap</h3>
            <input
              required
              value={accForm.name}
              onChange={(e) => setAccForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Hesap Adı (Örn: Garanti GBP Hesabı) *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={accForm.type}
                onChange={(e) =>
                  setAccForm((p) => ({ ...p, type: e.target.value as typeof accForm.type }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <option value="BANK">Banka Hesabı</option>
                <option value="CASH">Kasa</option>
                <option value="CREDIT_CARD">Kredi Kartı</option>
                <option value="LOAN">Kredi</option>
                <option value="PERSONNEL_ADVANCE">Personel Avans</option>
              </select>
              <select
                value={accForm.currency}
                onChange={(e) =>
                  setAccForm((p) => ({ ...p, currency: e.target.value as Currency }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <option value="TRY">TRY</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
            <input
              value={accForm.bankName}
              onChange={(e) => setAccForm((p) => ({ ...p, bankName: e.target.value }))}
              placeholder="Banka Adı (opsiyonel)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              value={accForm.iban}
              onChange={(e) => setAccForm((p) => ({ ...p, iban: e.target.value }))}
              placeholder="IBAN (opsiyonel)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isPending || submitGuard.isSubmitting}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VOID REASON MODAL */}
      {voidTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setVoidTarget(null)}
        >
          <form
            onSubmit={handleVoidConfirm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <h3 className="text-sm font-extrabold text-rose-700">
              Hareketi İptal Et (Silme Yapılmaz)
            </h3>
            <p className="text-xs text-slate-600">
              <strong>{voidTarget.description}</strong> ({fmtMoney(voidTarget.amount, voidTarget.currency)})
              kaydı <strong>VOIDED</strong> olarak işaretlenecek ve bakiyelerden düşülecektir.
            </p>
            <textarea
              required
              rows={2}
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="İptal gerekçesi (zorunlu)..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending || submitGuard.isSubmitting}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                İptal Kaydı Oluştur
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRINTABLE COMMISSION INVOICE MODAL */}
      {invoiceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setInvoiceModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between print:hidden">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-emerald-600" />
                Komisyon Faturası Taslağı (PDF / Yazdır)
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-900 px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Yazdır / PDF Kaydet
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 print:hidden">
              <input
                value={invoiceData.partnerName}
                onChange={(e) => setInvoiceData((p) => ({ ...p, partnerName: e.target.value }))}
                placeholder="Partner / Okul Unvanı"
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
              <input
                value={invoiceData.studentName}
                onChange={(e) => setInvoiceData((p) => ({ ...p, studentName: e.target.value }))}
                placeholder="Öğrenci Adı"
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
              <input
                value={invoiceData.amount}
                onChange={(e) => setInvoiceData((p) => ({ ...p, amount: e.target.value }))}
                placeholder="Tutar"
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
              <select
                value={invoiceData.currency}
                onChange={(e) => setInvoiceData((p) => ({ ...p, currency: e.target.value }))}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              >
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="TRY">TRY</option>
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <p className="text-base font-extrabold text-slate-900">
                    ADVICE YURTDIŞI EĞİTİM DANIŞMANLIK
                  </p>
                  <p className="text-xs text-slate-500">COMMISSION INVOICE</p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold text-slate-900">{invoiceData.invoiceNo}</p>
                  <p className="text-slate-500">{new Date().toLocaleDateString("tr-TR")}</p>
                </div>
              </div>
              <div className="text-xs space-y-1">
                <p className="text-slate-400 uppercase text-[10px] font-bold">BILL TO</p>
                <p className="font-extrabold text-slate-900 text-sm">{invoiceData.partnerName}</p>
              </div>
              <table className="w-full text-xs border-y border-slate-200">
                <thead>
                  <tr className="text-left text-[10px] uppercase text-slate-400">
                    <th className="py-2">Description</th>
                    <th className="py-2">Student</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-3 font-semibold text-slate-800">{invoiceData.notes}</td>
                    <td className="py-3 text-slate-700">{invoiceData.studentName}</td>
                    <td className="py-3 text-right font-extrabold text-slate-900">
                      {fmtMoney(Number(invoiceData.amount) || 0, invoiceData.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
