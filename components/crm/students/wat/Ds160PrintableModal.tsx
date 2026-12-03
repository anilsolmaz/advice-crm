// components/crm/students/wat/Ds160PrintableModal.tsx
"use client";

import { X, Printer, Copy, Check } from "lucide-react";
import { useState } from "react";

const DS160_FIELD_LABELS: Record<string, string> = {
  surname: "Surname (Soyad)",
  givenNames: "Given Names (Ad)",
  maritalStatus: "Marital Status",
  homeAddress: "Home Address",
  homePhone: "Home / Mobile Phone",
  passportNumber: "Passport Number",
  passportIssuingAuthority: "Passport Issuing Authority",
  lostPassportBefore: "Lost / Stolen Passport Before?",
  consulateLocation: "Preferred Consulate",
  intendedArrivalDate: "Intended Arrival Date",
  intendedLengthOfStay: "Intended Length of Stay",
  usContactName: "U.S. Contact / Employer Name",
  usContactAddress: "U.S. Contact Street Address",
  usContactCityState: "U.S. City / State",
  usAddressCity: "U.S. City / State",
  usContactPhone: "U.S. Contact Phone",
  usContactEmail: "U.S. Contact Email",
  previouslyVisitedUs: "Previously Visited U.S.?",
  previousUsTravelDetails: "Previous U.S. Travel Details",
  previousVisaRefused: "Previous U.S. Visa Refusal?",
  previousVisaRefusalDetails: "Visa Refusal Explanation",
  fatherFullName: "Father's Full Name",
  fatherBirthDate: "Father's Birth Date",
  motherFullName: "Mother's Full Name",
  motherBirthDate: "Mother's Birth Date",
  hasUsRelatives: "Relatives in the U.S.?",
  usRelativesDetails: "U.S. Relatives Details",
  currentUniversity: "Current University",
  currentMajor: "Faculty / Major",
  socialMediaHandles: "Social Media Handles (Last 5 Years)",
  socialMediaAccounts: "Social Media Accounts",
  additionalNotes: "Additional Notes",
  sponsorName: "Program Sponsor",
};

const HIDDEN_KEYS = new Set(["status", "confirmationNo", "sevisId"]);

export function Ds160PrintableModal({
  studentName,
  confirmationNo,
  sevisId,
  ds160Data,
  onClose,
}: {
  studentName: string;
  confirmationNo?: string | null;
  sevisId?: string | null;
  ds160Data: Record<string, any> | null;
  onClose: () => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const entries = Object.entries(ds160Data || {}).filter(
    ([k, v]) => !HIDDEN_KEYS.has(k) && v !== null && v !== undefined && String(v).trim() !== "",
  );

  function copyVal(key: string, val: string) {
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-brand-900 px-5 py-3.5 text-white print:hidden">
          <div>
            <h3 className="text-sm font-bold">
              DS-160 Taslak Form Görünümü — {studentName}
            </h3>
            <p className="text-[11px] text-slate-300">
              Resmî CEAC DS-160 girişi için tıklayarak kopyalayabilir veya yazdırabilirsiniz.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              <Printer className="h-3.5 w-3.5" /> Yazdır
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Applicant Name
              </span>
              <span className="font-bold text-slate-900 text-sm">
                {studentName}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                SEVIS ID
              </span>
              <span className="font-mono font-bold text-slate-800">
                {sevisId || (ds160Data?.sevisId as string) || "Henüz girilmedi"}
              </span>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                CEAC Confirmation No
              </span>
              <span className="font-mono font-bold text-brand-700">
                {confirmationNo || "Henüz girilmedi"}
              </span>
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
              Öğrenci henüz Öğrenci Portalından DS-160 taslak formunu doldurmamış.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {entries.map(([key, val]) => {
                const strVal =
                  typeof val === "object" ? JSON.stringify(val, null, 2) : String(val);
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {DS160_FIELD_LABELS[key] || key}
                      </span>
                      <p className="mt-0.5 text-xs font-semibold text-slate-900 whitespace-pre-wrap break-words">
                        {strVal}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyVal(key, strVal)}
                      title="Kopyala"
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600 print:hidden"
                    >
                      {copiedKey === key ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
