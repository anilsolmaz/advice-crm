// lib/receipt/ReceiptPdf.tsx
import React from "react";
import { Document, Page, View, Text, StyleSheet } from "@react-pdf/renderer";
import { toEnglishAscii } from "@/lib/utils/text";

export interface ReceiptInstallmentPdf {
  sequence: number;
  dueDate: string;
  amount: string;
  currency: string;
  paidAt: string | null;
  isPaid: boolean;
  statusLabel?: string;
  channelNote?: string;
}

export interface ReceiptPaymentPlanPdf {
  id: string;
  description: string;
  currency: string;
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  installments: ReceiptInstallmentPdf[];
}

export interface ReceiptCurrencyTotalPdf {
  currency: string;
  total: string;
  paid: string;
  remaining: string;
}

export interface ReceiptPdfData {
  receiptNo: string;
  issueDate: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  programLabel: string;
  termYear: number;
  nationalId: string;
  passportNumber: string;
  payments: ReceiptPaymentPlanPdf[];
  totalsByCurrency: ReceiptCurrencyTotalPdf[];
}

function txt(v?: string | null): string {
  return toEnglishAscii(String(v || ""));
}

const s = StyleSheet.create({
  page: {
    flexDirection: "column",
    backgroundColor: "#ffffff",
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#1e293b",
    padding: 28,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 2,
    borderBottomColor: "#0f172a",
    paddingBottom: 14,
    marginBottom: 14,
  },
  brandTag: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#1d4ed8",
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 8,
    color: "#64748b",
    marginTop: 2,
  },
  metaBox: {
    alignItems: "flex-end",
    fontSize: 8.5,
    color: "#475569",
    gap: 2,
  },
  metaBold: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  infoGrid: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 6,
    padding: 10,
    marginBottom: 14,
  },
  infoCol: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#64748b",
    textTransform: "uppercase",
  },
  infoMain: {
    fontSize: 10.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginTop: 1,
  },
  infoSub: {
    fontSize: 8,
    color: "#475569",
  },
  planSection: {
    marginBottom: 12,
  },
  planHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 4,
    marginBottom: 6,
  },
  planTitle: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  planTotalsText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
  },
  table: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    overflow: "hidden",
  },
  thead: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  th: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
  },
  tr: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#f1f5f9",
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  td: {
    fontSize: 8.5,
    color: "#1e293b",
  },
  colSeq: { width: "12%" },
  colDue: { width: "18%" },
  colAmt: { width: "16%" },
  colChannel: { width: "24%" },
  colPaidAt: { width: "14%" },
  colStatus: { width: "16%", textAlign: "right" },
  paidText: { color: "#047857", fontFamily: "Helvetica-Bold" },
  pendingText: { color: "#b45309", fontFamily: "Helvetica-Bold" },
  summaryWrap: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 6,
    marginBottom: 14,
  },
  summaryBox: {
    width: 240,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 6,
    padding: 10,
    gap: 5,
  },
  summaryCurrencyTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#1e3a8a",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingBottom: 2,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.5,
  },
  summaryBold: {
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  legal: {
    fontSize: 7.5,
    color: "#64748b",
    lineHeight: 1.4,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 8,
    marginBottom: 20,
  },
  sigRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  sigBox: {
    width: 180,
    alignItems: "center",
  },
  sigLine: {
    width: "100%",
    height: 36,
    borderBottomWidth: 1,
    borderBottomStyle: "dashed",
    borderBottomColor: "#94a3b8",
    marginBottom: 4,
  },
  sigLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
  },
});

export function ReceiptPdf({ data }: { data: ReceiptPdfData }) {
  return (
    <Document>
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.brandTag}>ADVICE YURTDISI EGITIM & DANISMANLIK</Text>
            <Text style={s.title}>RESMI TAHSILAT MAKBUZU</Text>
            <Text style={s.subtitle}>OFFICIAL PAYMENT RECEIPT & STATEMENT</Text>
          </View>
          <View style={s.metaBox}>
            <Text style={s.metaBold}>Makbuz No: {txt(data.receiptNo)}</Text>
            <Text>Tarih: {txt(data.issueDate)}</Text>
            <Text>Duzenleyen: Advice Muhasebe</Text>
          </View>
        </View>

        {/* Student & Program */}
        <View style={s.infoGrid}>
          <View style={s.infoCol}>
            <Text style={s.infoLabel}>Ogrenci Adi Soyadi</Text>
            <Text style={s.infoMain}>{txt(data.studentName)}</Text>
            <Text style={s.infoSub}>
              {txt(data.studentEmail)} · {txt(data.studentPhone || "-")}
            </Text>
          </View>
          <View style={s.infoCol}>
            <Text style={s.infoLabel}>Kayitli Program</Text>
            <Text style={s.infoMain}>
              {txt(data.programLabel)} ({data.termYear})
            </Text>
            <Text style={s.infoSub}>
              T.C. Kimlik: {txt(data.nationalId || "Girilmedi")} · Pasaport:{" "}
              {txt(data.passportNumber || "Girilmedi")}
            </Text>
          </View>
        </View>

        {/* Payment Plans */}
        {data.payments.map((plan) => (
          <View key={plan.id} style={s.planSection}>
            <View style={s.planHeader}>
              <Text style={s.planTitle}>{txt(plan.description)}</Text>
              <Text style={s.planTotalsText}>
                Toplam: {plan.totalAmount} {plan.currency} · Odenen: {plan.paidAmount}{" "}
                {plan.currency} · Kalan: {plan.remainingAmount} {plan.currency}
              </Text>
            </View>

            <View style={s.table}>
              <View style={s.thead}>
                <Text style={[s.th, s.colSeq]}>Taksit</Text>
                <Text style={[s.th, s.colDue]}>Vade</Text>
                <Text style={[s.th, s.colAmt]}>Tutar</Text>
                <Text style={[s.th, s.colChannel]}>Kanal / Kur</Text>
                <Text style={[s.th, s.colPaidAt]}>Odeme</Text>
                <Text style={[s.th, s.colStatus]}>Durum</Text>
              </View>
              {plan.installments.map((inst) => (
                <View key={`${plan.id}-${inst.sequence}`} style={s.tr}>
                  <Text style={[s.td, s.colSeq]}>#{inst.sequence}</Text>
                  <Text style={[s.td, s.colDue]}>{txt(inst.dueDate)}</Text>
                  <Text style={[s.td, s.colAmt]}>
                    {inst.amount} {inst.currency}
                  </Text>
                  <Text style={[s.td, s.colChannel]}>
                    {txt(inst.channelNote || "-")}
                  </Text>
                  <Text style={[s.td, s.colPaidAt]}>
                    {inst.paidAt ? txt(inst.paidAt) : "-"}
                  </Text>
                  <Text
                    style={[
                      s.td,
                      s.colStatus,
                      inst.isPaid ? s.paidText : s.pendingText,
                    ]}
                  >
                    {txt(
                      inst.statusLabel ||
                        (inst.isPaid ? "Tahsil Edildi" : "Beklemede"),
                    )}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}

        {/* Grand Totals by Currency */}
        <View style={s.summaryWrap}>
          <View style={s.summaryBox}>
            {data.totalsByCurrency.map((row) => (
              <View key={row.currency} style={{ gap: 2 }}>
                <Text style={s.summaryCurrencyTitle}>
                  GENEL OZET ({row.currency})
                </Text>
                <View style={s.summaryRow}>
                  <Text>Toplam Sozlesme:</Text>
                  <Text style={s.summaryBold}>
                    {row.total} {row.currency}
                  </Text>
                </View>
                <View style={s.summaryRow}>
                  <Text style={{ color: "#047857" }}>Toplam Tahsil Edilen:</Text>
                  <Text style={[s.summaryBold, { color: "#047857" }]}>
                    {row.paid} {row.currency}
                  </Text>
                </View>
                <View style={s.summaryRow}>
                  <Text style={s.summaryBold}>Kalan Bakiye:</Text>
                  <Text style={[s.summaryBold, { color: "#1d4ed8" }]}>
                    {row.remaining === "0" ? "0 (Borc Yok)" : `${row.remaining} ${row.currency}`}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Legal Notice */}
        <Text style={s.legal}>
          Isbu makbuz, Advice Yurtdisi Egitim & Danismanlik bunyesinde ogrencinin secmis oldugu egitim ve danismanlik hizmeti icin yapilan odemelerin resmi belgesidir. Sozlesme maddeleri ve program iade kosullari gecerlidir.
        </Text>

        {/* Signatures */}
        <View style={s.sigRow}>
          <View style={s.sigBox}>
            <View style={s.sigLine} />
            <Text style={s.sigLabel}>Ogrenci / Veli</Text>
          </View>
          <View style={s.sigBox}>
            <View style={s.sigLine} />
            <Text style={s.sigLabel}>Advice Yurtdisi Egitim Ltd. Sti.</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
