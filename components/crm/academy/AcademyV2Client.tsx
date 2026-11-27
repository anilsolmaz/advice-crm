// components/crm/academy/AcademyV2Client.tsx
"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Download,
  Plus,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Lock,
  ExternalLink,
  Building2,
  Percent,
  CheckSquare,
  Square,
  MessageSquare,
  FileText,
  Clock,
  Wallet,
  X,
  UserCircle,
} from "lucide-react";
import {
  createAcademyApplicationV2,
  updateAcademyApplicationStatus,
  createApplicationTask,
  toggleTaskStatus,
  createProviderDiscussion,
  updateProviderDiscussionStatus,
  createCommissionRule,
} from "@/actions/crm/academy-v2";
import { DOCUMENT_TYPE_LABELS, type DocumentType } from "@/types/crm";

export interface AcademyTaskItem {
  id: string;
  title: string;
  priority: string;
  status: string;
  dueDate: string | null;
  assignedToName: string;
  applicationId: string | null;
}

export interface AcademyDiscussionItem {
  id: string;
  applicationId: string;
  providerId: string | null;
  providerName: string;
  contactPerson: string | null;
  summary: string;
  status: string;
  followUpDate: string | null;
  createdByName: string;
  createdAt: string;
}

export interface AcademyApplicationItem {
  id: string;
  appCode: string;
  institutionName: string;
  country: string;
  courseName: string;
  degree: string;
  intake: string;
  status: string;
  channelLocked: boolean;
  providerId: string | null;
  providerName: string;
  commissionExpected: number | null;
  commissionCurrency: "GBP" | "EUR" | "USD" | "TRY";
  commissionStatus: string;
  lastUpdatedAt: string;
  submittedAt: string | null;
  applicationDeadline: string | null;
  tasks: AcademyTaskItem[];
  discussions: AcademyDiscussionItem[];
  pendingDocCount: number;
}

export interface AcademyV2Student {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  advisorId: string | null;
  advisorName: string;
  targetCountry: string | null;
  academicLevel: string | null;
  ieltsOverall: number | null;
  toeflTotal: number | null;
  gpa: number | null;
  updatedAt: string;
  applications: AcademyApplicationItem[];
  tasks: AcademyTaskItem[];
  documents: {
    id: string;
    applicationId: string | null;
    type: string;
    fileName: string;
    fileUrl: string;
    verificationStatus: string;
    createdAt: string;
  }[];
  payments: {
    id: string;
    description: string;
    totalAmount: number;
    paidAmount: number;
    currency: "GBP" | "EUR" | "USD" | "TRY";
    status: string;
    dueDate: string | null;
  }[];
  notes: {
    id: string;
    note: string;
    authorName: string;
    createdAt: string;
  }[];
  activityLogs: {
    id: string;
    title: string;
    description: string | null;
    actorName: string;
    createdAt: string;
  }[];
}

export interface AcademyProviderItem {
  id: string;
  name: string;
  type: string;
  contactName: string | null;
  contactEmail: string | null;
  portalUrl: string | null;
  notes: string | null;
  applicationCount: number;
  discussionCount: number;
  ruleCount: number;
}

export interface AcademyCommissionRuleItem {
  id: string;
  providerId: string | null;
  providerName: string;
  degree: string | null;
  intake: string | null;
  ratePercent: number | null;
  fixedAmount: number | null;
  currency: "GBP" | "EUR" | "USD" | "TRY";
  notes: string | null;
}

interface Props {
  students: AcademyV2Student[];
  providers: AcademyProviderItem[];
  commissionRules: AcademyCommissionRuleItem[];
  staffMembers: { id: string; fullName: string }[];
  canSeeFinance: boolean;
  initialStudentId?: string;
  initialTab?: string;
}

const APP_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; dotClass: string }
> = {
  NO_APPLICATION: {
    label: "Başvuru açılmadı",
    badgeClass: "bg-slate-100 text-slate-600",
    dotClass: "bg-slate-400",
  },
  PREPARING: {
    label: "Belgeler hazırlanıyor",
    badgeClass: "bg-amber-50 text-amber-800 border border-amber-200/70",
    dotClass: "bg-amber-500",
  },
  SENT_TO_INSTITUTION: {
    label: "Başvuru gönderildi",
    badgeClass: "bg-indigo-50 text-indigo-800 border border-indigo-200/70",
    dotClass: "bg-indigo-500",
  },
  UNDER_REVIEW: {
    label: "İncelemede",
    badgeClass: "bg-sky-50 text-sky-800 border border-sky-200/70",
    dotClass: "bg-sky-500",
  },
  CONDITIONAL_OFFER: {
    label: "Şartlı kabul",
    badgeClass: "bg-amber-50 text-amber-800 border border-amber-200/70",
    dotClass: "bg-amber-500",
  },
  UNCONDITIONAL_OFFER: {
    label: "Kesin kabul",
    badgeClass: "bg-emerald-50 text-emerald-800 border border-emerald-200/70",
    dotClass: "bg-emerald-500",
  },
  VISA_APPLIED: {
    label: "Vize aşamasında",
    badgeClass: "bg-teal-50 text-teal-800 border border-teal-200/70",
    dotClass: "bg-teal-500",
  },
  ENROLLED: {
    label: "Kayıt kesinleşti",
    badgeClass: "bg-emerald-50 text-emerald-800 border border-emerald-200/70",
    dotClass: "bg-emerald-600",
  },
  REJECTED: {
    label: "Reddedildi",
    badgeClass: "bg-rose-50 text-rose-800 border border-rose-200/70",
    dotClass: "bg-rose-500",
  },
  APPLICATION_DROPPED: {
    label: "İptal / Geri çekildi",
    badgeClass: "bg-slate-100 text-slate-600",
    dotClass: "bg-slate-400",
  },
};

const COMMISSION_STATUS_LABELS: Record<string, string> = {
  EXPECTED: "Beklenen",
  EARNED: "Hak Edildi",
  INVOICED: "Faturalandı",
  COLLECTED: "Tahsil Edildi",
  CLAWBACK: "İade / Clawback",
};

const DISCUSSION_STATUS_META: Record<string, { label: string; cls: string }> = {
  AWAITING_REPLY: { label: "Yanıt bekleniyor", cls: "bg-amber-50 text-amber-800 border border-amber-200" },
  REPLIED: { label: "Yanıtlandı", cls: "bg-emerald-50 text-emerald-800 border border-emerald-200" },
  CLOSED: { label: "Kapatıldı", cls: "bg-slate-100 text-slate-600" },
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  GBP: "£",
  EUR: "€",
  USD: "$",
  TRY: "₺",
};

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function relativeDays(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return "Bugün";
  if (diff === 1) return "1 gün önce";
  return `${diff} gün önce`;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function fmtMoney(amount: number, currency: string) {
  const sym = CURRENCY_SYMBOLS[currency] || "";
  return `${sym}${amount.toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
}

interface ApplicationRow {
  rowKey: string;
  student: AcademyV2Student;
  application: AcademyApplicationItem | null;
  openTaskCount: number;
  pendingDocCount: number;
  awaitingReplyCount: number;
  totalPending: number;
  statusKey: string;
  lastUpdatedAt: string;
  country: string;
  intake: string;
}

export function AcademyV2Client({
  students,
  providers,
  commissionRules,
  staffMembers,
  canSeeFinance,
  initialStudentId,
  initialTab,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [section, setSection] = useState<"list" | "providers">(
    initialTab === "providers" ? "providers" : "list",
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    initialStudentId || null,
  );
  const [dossierTab, setDossierTab] = useState<
    "overview" | "applications" | "tasks" | "documents" | "discussions" | "finance" | "notes"
  >("overview");

  // List filters
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [intakeFilter, setIntakeFilter] = useState("");

  // Modals
  const [newAppModalOpen, setNewAppModalOpen] = useState(false);
  const [newRuleModalOpen, setNewRuleModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // New application form state
  const [appForm, setAppForm] = useState({
    studentId: initialStudentId || students[0]?.id || "",
    institutionName: "",
    country: "UK",
    courseName: "",
    degree: "Yüksek Lisans",
    intake: "2027 Güz",
    providerId: providers[0]?.id || "",
    status: "PREPARING",
    commissionExpected: "",
    commissionCurrency: "GBP" as "GBP" | "EUR" | "USD" | "TRY",
  });

  // New task form state
  const [taskForm, setTaskForm] = useState({
    title: "",
    priority: "NORMAL" as "LOW" | "NORMAL" | "HIGH" | "URGENT",
    dueDate: "",
    applicationId: "",
    assignedToId: staffMembers[0]?.id || "",
  });

  // New discussion form state
  const [discForm, setDiscForm] = useState({
    applicationId: "",
    providerId: "",
    providerName: "",
    contactPerson: "",
    summary: "",
    status: "AWAITING_REPLY" as "AWAITING_REPLY" | "REPLIED" | "CLOSED",
    followUpDate: "",
  });

  // New commission rule form
  const [ruleForm, setRuleForm] = useState({
    providerId: providers[0]?.id || "",
    degree: "Yüksek Lisans",
    intake: "2027 Güz",
    ratePercent: "12",
    fixedAmount: "",
    currency: "GBP" as "GBP" | "EUR" | "USD" | "TRY",
    notes: "",
  });

  // Build application-centric rows (each application = 1 row; students with 0 apps still appear)
  const allRows: ApplicationRow[] = useMemo(() => {
    const rows: ApplicationRow[] = [];
    for (const s of students) {
      const studentPendingDocs = s.documents.filter(
        (d) => d.verificationStatus !== "APPROVED",
      ).length;

      if (s.applications.length === 0) {
        const openTasks = s.tasks.filter((t) => t.status !== "DONE").length;
        rows.push({
          rowKey: `student-${s.id}`,
          student: s,
          application: null,
          openTaskCount: openTasks,
          pendingDocCount: studentPendingDocs,
          awaitingReplyCount: 0,
          totalPending: openTasks + studentPendingDocs,
          statusKey: "NO_APPLICATION",
          lastUpdatedAt: s.updatedAt,
          country: s.targetCountry || "—",
          intake: "—",
        });
      } else {
        for (const app of s.applications) {
          const openTasks = app.tasks.filter((t) => t.status !== "DONE").length;
          const awaitingReplies = app.discussions.filter(
            (d) => d.status === "AWAITING_REPLY",
          ).length;
          const docsCount = app.pendingDocCount || studentPendingDocs;
          rows.push({
            rowKey: app.id,
            student: s,
            application: app,
            openTaskCount: openTasks,
            pendingDocCount: docsCount,
            awaitingReplyCount: awaitingReplies,
            totalPending: openTasks + docsCount + awaitingReplies,
            statusKey: app.status,
            lastUpdatedAt: app.lastUpdatedAt,
            country: app.country,
            intake: app.intake,
          });
        }
      }
    }
    return rows.sort(
      (a, b) => new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime(),
    );
  }, [students]);

  const countries = useMemo(
    () =>
      Array.from(new Set(allRows.map((r) => r.country).filter((c) => c && c !== "—"))).sort(),
    [allRows],
  );
  const intakes = useMemo(
    () =>
      Array.from(new Set(allRows.map((r) => r.intake).filter((i) => i && i !== "—"))).sort(),
    [allRows],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (countryFilter && r.country !== countryFilter) return false;
      if (statusFilter && r.statusKey !== statusFilter) return false;
      if (intakeFilter && r.intake !== intakeFilter) return false;
      if (!q) return true;
      const haystack = [
        r.student.fullName,
        r.student.advisorName,
        r.application?.institutionName || "",
        r.application?.courseName || "",
        r.application?.providerName || "",
        r.country,
        r.intake,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allRows, search, countryFilter, statusFilter, intakeFilter]);

  // KPI metrics
  const kpis = useMemo(() => {
    const totalStudents = students.length;
    const activeApplications = allRows.filter((r) => r.application !== null).length;
    const pendingFiles = allRows.filter((r) => r.totalPending > 0).length;
    const firmOffers = allRows.filter(
      (r) => r.statusKey === "UNCONDITIONAL_OFFER" || r.statusKey === "ENROLLED",
    ).length;
    return { totalStudents, activeApplications, pendingFiles, firmOffers };
  }, [students.length, allRows]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId],
  );

  function showToast(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  }

  function exportCsv() {
    const headers = [
      "Bekleyen İşlem",
      "Başvuru Durumu",
      "Öğrenci",
      "Danışman",
      "Üniversite",
      "Servis Sağlayıcı",
      "Bölüm",
      "Seviye",
      "Son Güncelleme",
      "Ülke",
      "Intake",
    ];
    const lines = [
      headers.join(";"),
      ...filteredRows.map((r) =>
        [
          r.totalPending,
          APP_STATUS_META[r.statusKey]?.label || r.statusKey,
          r.student.fullName,
          r.student.advisorName,
          r.application?.institutionName || "—",
          r.application?.providerName || "—",
          r.application?.courseName || "—",
          r.application?.degree || "—",
          fmtDate(r.lastUpdatedAt),
          r.country,
          r.intake,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(";"),
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Akademi_Basvuru_Listesi_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCreateApplication(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAcademyApplicationV2({
        studentId: appForm.studentId,
        institutionName: appForm.institutionName,
        country: appForm.country,
        courseName: appForm.courseName,
        degree: appForm.degree,
        intake: appForm.intake,
        providerId: appForm.providerId || null,
        status: appForm.status,
        commissionExpected: appForm.commissionExpected
          ? Number(appForm.commissionExpected)
          : null,
        commissionCurrency: appForm.commissionCurrency,
      });
      if (res.success) {
        setNewAppModalOpen(false);
        setAppForm((prev) => ({ ...prev, institutionName: "", courseName: "", commissionExpected: "" }));
        showToast("Yeni üniversite başvurusu oluşturuldu.");
        router.refresh();
      } else {
        showToast(res.error || "Başvuru oluşturulamadı.");
      }
    });
  }

  function handleStatusChange(appId: string, status: string, commissionStatus?: string) {
    startTransition(async () => {
      const res = await updateAcademyApplicationStatus(appId, status, commissionStatus);
      if (res.success) {
        showToast("Başvuru durumu güncellendi.");
        router.refresh();
      }
    });
  }

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent || !taskForm.title.trim()) return;
    startTransition(async () => {
      const res = await createApplicationTask({
        title: taskForm.title,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || undefined,
        studentId: selectedStudent.id,
        applicationId: taskForm.applicationId || selectedStudent.applications[0]?.id || null,
        assignedToId: taskForm.assignedToId || null,
      });
      if (res.success) {
        setTaskForm((p) => ({ ...p, title: "", dueDate: "" }));
        showToast("Yeni görev eklendi.");
        router.refresh();
      }
    });
  }

  function handleToggleTask(taskId: string, done: boolean) {
    startTransition(async () => {
      await toggleTaskStatus(taskId, done);
      router.refresh();
    });
  }

  function handleAddDiscussion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent) return;
    const appId = discForm.applicationId || selectedStudent.applications[0]?.id;
    if (!appId || !discForm.summary.trim()) {
      showToast("Önce bir başvuru seçin ve görüşme özetini yazın.");
      return;
    }
    const chosenProvider = providers.find((p) => p.id === discForm.providerId);
    startTransition(async () => {
      const res = await createProviderDiscussion({
        applicationId: appId,
        providerId: discForm.providerId || null,
        providerName: discForm.providerName || chosenProvider?.name || "Doğrudan / Üniversite",
        contactPerson: discForm.contactPerson,
        summary: discForm.summary,
        status: discForm.status,
        followUpDate: discForm.followUpDate || undefined,
      });
      if (res.success) {
        setDiscForm((p) => ({ ...p, summary: "", contactPerson: "", followUpDate: "" }));
        showToast("Sağlayıcı görüşmesi kaydedildi.");
        router.refresh();
      }
    });
  }

  function handleDiscussionStatus(id: string, status: "AWAITING_REPLY" | "REPLIED" | "CLOSED") {
    startTransition(async () => {
      await updateProviderDiscussionStatus(id, status);
      showToast("Görüşme durumu güncellendi.");
      router.refresh();
    });
  }

  function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createCommissionRule({
        providerId: ruleForm.providerId || null,
        degree: ruleForm.degree,
        intake: ruleForm.intake,
        ratePercent: ruleForm.ratePercent ? Number(ruleForm.ratePercent) : null,
        fixedAmount: ruleForm.fixedAmount ? Number(ruleForm.fixedAmount) : null,
        currency: ruleForm.currency,
        notes: ruleForm.notes,
      });
      if (res.success) {
        setNewRuleModalOpen(false);
        setRuleForm((p) => ({ ...p, notes: "", fixedAmount: "" }));
        showToast("Komisyon kuralı eklendi.");
        router.refresh();
      }
    });
  }

  // =========================================================================
  // 360° ÖĞRENCİ DOSYASI VIEW
  // =========================================================================
  if (selectedStudent) {
    const allStudentDiscussions = selectedStudent.applications.flatMap((a) =>
      a.discussions.map((d) => ({ ...d, institutionName: a.institutionName })),
    );
    const openTasks = selectedStudent.tasks.filter((t) => t.status !== "DONE");
    const pendingDocs = selectedStudent.documents.filter(
      (d) => d.verificationStatus !== "APPROVED",
    );
    const awaitingReplies = allStudentDiscussions.filter(
      (d) => d.status === "AWAITING_REPLY",
    );
    const totalPendingCount = openTasks.length + pendingDocs.length + awaitingReplies.length;
    const latestUpdate =
      selectedStudent.applications[0]?.lastUpdatedAt || selectedStudent.updatedAt;

    // Group expected commissions by currency (never mix inline!)
    const commissionsByCurrency = selectedStudent.applications.reduce<Record<string, number>>(
      (acc, app) => {
        if (app.commissionExpected) {
          acc[app.commissionCurrency] =
            (acc[app.commissionCurrency] || 0) + app.commissionExpected;
        }
        return acc;
      },
      {},
    );

    const tabs: { key: typeof dossierTab; label: string; badge?: number; hidden?: boolean }[] = [
      { key: "overview", label: "Genel bakış" },
      { key: "applications", label: "Başvurular", badge: selectedStudent.applications.length },
      { key: "tasks", label: "Bekleyen işlemler", badge: openTasks.length },
      { key: "documents", label: "Belgeler", badge: selectedStudent.documents.length },
      {
        key: "discussions",
        label: "Sağlayıcı görüşmeleri",
        badge: allStudentDiscussions.length,
      },
      { key: "finance", label: "Finans & komisyon", hidden: !canSeeFinance },
      { key: "notes", label: "Notlar & geçmiş" },
    ];

    return (
      <div className="space-y-5">
        {feedback && (
          <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#0f172a] px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
            {feedback}
          </div>
        )}

        <button
          type="button"
          onClick={() => setSelectedStudentId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Öğrenci listesine dön
        </button>

        {/* Dark Navy Hero Header */}
        <div className="rounded-2xl bg-[#16233d] p-5 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-base font-extrabold tracking-wide text-white">
              {getInitials(selectedStudent.fullName)}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-sky-300">
                ÖĞRENCİ 360° DOSYASI
              </p>
              <h1 className="text-xl font-extrabold leading-tight">
                {selectedStudent.fullName}
              </h1>
              <p className="mt-0.5 text-xs text-slate-300">
                {selectedStudent.email} · {selectedStudent.advisorName}
                {selectedStudent.targetCountry ? ` · ${selectedStudent.targetCountry}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/students/${selectedStudent.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Tam Profili Aç
            </Link>
            <button
              type="button"
              onClick={() => {
                setAppForm((prev) => ({ ...prev, studentId: selectedStudent.id }));
                setNewAppModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-400 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Başvuru ekle
            </button>
          </div>
        </div>

        {/* 4 Summary KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Başvuru sayısı</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {selectedStudent.applications.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Bekleyen işlemler</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{totalPendingCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Görüşme kaydı</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {allStudentDiscussions.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Son güncelleme</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">
              {fmtDate(latestUpdate)}
            </p>
          </div>
        </div>

        {/* 7 Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
          {tabs
            .filter((t) => !t.hidden)
            .map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setDossierTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  dossierTab === t.key
                    ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t.label}
                {t.badge !== undefined && t.badge > 0 && (
                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-slate-700 shadow-xs">
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
        </div>

        {/* TAB 1: GENEL BAKIŞ */}
        {dossierTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-4">
              {/* Başvuru portföyü */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-extrabold text-slate-900">Başvuru portföyü</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setAppForm((prev) => ({ ...prev, studentId: selectedStudent.id }));
                      setNewAppModalOpen(true);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    + Başvuru
                  </button>
                </div>
                {selectedStudent.applications.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    Henüz açılmış üniversite başvurusu yok.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedStudent.applications.map((app) => {
                      const meta = APP_STATUS_META[app.status] || APP_STATUS_META.PREPARING;
                      const pending =
                        app.tasks.filter((t) => t.status !== "DONE").length +
                        app.pendingDocCount +
                        app.discussions.filter((d) => d.status === "AWAITING_REPLY").length;
                      return (
                        <div
                          key={app.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {app.institutionName}
                              </span>
                              <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                {app.country}
                              </span>
                              {app.channelLocked && (
                                <span
                                  title="Başvuru gönderildiği için kanal kilitlidir"
                                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500"
                                >
                                  <Lock className="h-3 w-3" /> Kanal Kilitli
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {app.courseName} · {app.degree} · {app.intake} · {app.providerName}
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                                {meta.label}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {pending} bekleyen işlem
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDossierTab("applications")}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            Başvuruyu yönet →
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Yaklaşan işler */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-extrabold text-slate-900">Yaklaşan işler</h2>
                  <button
                    type="button"
                    onClick={() => setDossierTab("tasks")}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    + Görev
                  </button>
                </div>
                {openTasks.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">Açık görev bulunmuyor.</p>
                ) : (
                  <div className="space-y-2">
                    {openTasks.slice(0, 5).map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleTask(t.id, true)}
                            className="text-slate-400 hover:text-emerald-600"
                          >
                            <Square className="h-4 w-4" />
                          </button>
                          <div>
                            <p className="text-xs font-bold text-slate-900">{t.title}</p>
                            <p className="text-[11px] text-slate-500">{t.assignedToName}</p>
                          </div>
                        </div>
                        {t.dueDate && (
                          <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            {fmtDate(t.dueDate)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: İletişim & profil + Son sağlayıcı görüşmeleri */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-extrabold text-slate-900">İletişim &amp; profil</h2>
                  <Link
                    href={`/students/${selectedStudent.id}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Düzenle
                  </Link>
                </div>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">E-posta</dt>
                    <dd className="font-bold text-slate-900 truncate">{selectedStudent.email}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Telefon</dt>
                    <dd className="font-bold text-slate-900">{selectedStudent.phone || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Danışman</dt>
                    <dd className="font-bold text-slate-900">{selectedStudent.advisorName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Hedef ülke</dt>
                    <dd className="font-bold text-slate-900">
                      {selectedStudent.targetCountry || "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">IELTS / TOEFL</dt>
                    <dd className="font-bold text-slate-900">
                      {selectedStudent.ieltsOverall
                        ? `IELTS ${selectedStudent.ieltsOverall}`
                        : selectedStudent.toeflTotal
                          ? `TOEFL ${selectedStudent.toeflTotal}`
                          : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">GPA</dt>
                    <dd className="font-bold text-slate-900">
                      {selectedStudent.gpa ? selectedStudent.gpa.toFixed(2) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Son sağlayıcı görüşmeleri
                  </h2>
                  <button
                    type="button"
                    onClick={() => setDossierTab("discussions")}
                    className="text-xs font-bold text-indigo-600 hover:underline"
                  >
                    Tümünü gör
                  </button>
                </div>
                {allStudentDiscussions.length === 0 ? (
                  <p className="text-xs text-slate-400">Henüz görüşme kaydı yok.</p>
                ) : (
                  <div className="space-y-2.5">
                    {allStudentDiscussions.slice(0, 4).map((d) => {
                      const dMeta =
                        DISCUSSION_STATUS_META[d.status] || DISCUSSION_STATUS_META.AWAITING_REPLY;
                      return (
                        <div
                          key={d.id}
                          className="rounded-xl border border-slate-100 p-3 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900">{d.providerName}</p>
                            <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                              {d.summary} · {fmtDate(d.createdAt)}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${dMeta.cls}`}
                          >
                            {dMeta.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BAŞVURULAR */}
        {dossierTab === "applications" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">
                Üniversite Başvuruları ({selectedStudent.applications.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setAppForm((prev) => ({ ...prev, studentId: selectedStudent.id }));
                  setNewAppModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Yeni Başvuru Aç
              </button>
            </div>

            {selectedStudent.applications.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Bu öğrenci için henüz başvuru açılmamış.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedStudent.applications.map((app) => (
                  <div
                    key={app.id}
                    className="py-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-400">
                          {app.appCode}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">
                          {app.institutionName}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {app.country}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {app.courseName} · {app.degree} · {app.intake} · Kanal:{" "}
                        <strong>{app.providerName}</strong>
                        {app.channelLocked && " (Kilitli)"}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Son güncelleme: {fmtDate(app.lastUpdatedAt)} ({relativeDays(app.lastUpdatedAt)})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        disabled={isPending}
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
                      >
                        {Object.entries(APP_STATUS_META)
                          .filter(([k]) => k !== "NO_APPLICATION")
                          .map(([key, val]) => (
                            <option key={key} value={key}>
                              {val.label}
                            </option>
                          ))}
                      </select>

                      {canSeeFinance && (
                        <select
                          disabled={isPending}
                          value={app.commissionStatus}
                          onChange={(e) =>
                            handleStatusChange(app.id, app.status, e.target.value)
                          }
                          className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-1.5 text-xs font-bold text-emerald-800"
                        >
                          {Object.entries(COMMISSION_STATUS_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              Komisyon: {v}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BEKLEYEN İŞLEMLER (GÖREVLER) */}
        {dossierTab === "tasks" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Görevler ({selectedStudent.tasks.length})
              </h2>
              {selectedStudent.tasks.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Henüz görev tanımlanmamış.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedStudent.tasks.map((t) => {
                    const isDone = t.status === "DONE";
                    return (
                      <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleToggleTask(t.id, !isDone)}
                            className={isDone ? "text-emerald-600" : "text-slate-400 hover:text-indigo-600"}
                          >
                            {isDone ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                          <div>
                            <p
                              className={`text-xs font-bold ${
                                isDone ? "line-through text-slate-400" : "text-slate-900"
                              }`}
                            >
                              {t.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Sorumlu: {t.assignedToName} · Öncelik: {t.priority}
                            </p>
                          </div>
                        </div>
                        {t.dueDate && (
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {fmtDate(t.dueDate)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <form
              onSubmit={handleAddTask}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
            >
              <h3 className="text-sm font-extrabold text-slate-900">Yeni Görev Ekle</h3>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Görev Başlığı *
                </label>
                <input
                  required
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Örn: CAS mektubu için depozito dekontu iste"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  İlgili Başvuru
                </label>
                <select
                  value={taskForm.applicationId}
                  onChange={(e) => setTaskForm((p) => ({ ...p, applicationId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="">Genel (Öğrenci Dosyası)</option>
                  {selectedStudent.applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.institutionName} ({a.courseName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Öncelik
                  </label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) =>
                      setTaskForm((p) => ({
                        ...p,
                        priority: e.target.value as "LOW" | "NORMAL" | "HIGH" | "URGENT",
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  >
                    <option value="LOW">Düşük</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">Yüksek</option>
                    <option value="URGENT">Acil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Son Tarih
                  </label>
                  <input
                    type="date"
                    value={taskForm.dueDate}
                    onChange={(e) => setTaskForm((p) => ({ ...p, dueDate: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Sorumlu</label>
                <select
                  value={taskForm.assignedToId}
                  onChange={(e) => setTaskForm((p) => ({ ...p, assignedToId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {staffMembers.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Görevi Kaydet
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: BELGELER */}
        {dossierTab === "documents" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">
                Öğrenci Belgeleri ({selectedStudent.documents.length})
              </h2>
              <Link
                href={`/students/${selectedStudent.id}`}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Belge Yükle / Onayla (Tam Profil) →
              </Link>
            </div>
            {selectedStudent.documents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Henüz yüklenmiş belge yok.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedStudent.documents.map((doc) => (
                  <div key={doc.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-4 w-4 text-indigo-500" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {DOCUMENT_TYPE_LABELS[doc.type as DocumentType] || doc.type}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {doc.fileName} · {fmtDate(doc.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        doc.verificationStatus === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700"
                          : doc.verificationStatus === "REJECTED"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {doc.verificationStatus === "APPROVED"
                        ? "Onaylandı"
                        : doc.verificationStatus === "REJECTED"
                          ? "Reddedildi"
                          : "Onay Bekliyor"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: SAĞLAYICI GÖRÜŞMELERİ */}
        {dossierTab === "discussions" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Servis Sağlayıcı Görüşme Geçmişi ({allStudentDiscussions.length})
              </h2>
              {allStudentDiscussions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Henüz sağlayıcı görüşmesi kaydedilmemiş.
                </p>
              ) : (
                <div className="space-y-3">
                  {allStudentDiscussions.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-slate-100 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-extrabold text-slate-900">
                            {d.providerName}
                          </span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-xs text-slate-500">{d.institutionName}</span>
                          {d.contactPerson && (
                            <span className="ml-2 text-[11px] text-slate-400">
                              ({d.contactPerson})
                            </span>
                          )}
                        </div>
                        <select
                          disabled={isPending}
                          value={d.status}
                          onChange={(e) =>
                            handleDiscussionStatus(
                              d.id,
                              e.target.value as "AWAITING_REPLY" | "REPLIED" | "CLOSED",
                            )
                          }
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700"
                        >
                          <option value="AWAITING_REPLY">Yanıt bekleniyor</option>
                          <option value="REPLIED">Yanıtlandı</option>
                          <option value="CLOSED">Kapatıldı</option>
                        </select>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{d.summary}</p>
                      <p className="text-[11px] text-slate-400">
                        {d.createdByName} · {fmtDate(d.createdAt)}
                        {d.followUpDate ? ` · Takip: ${fmtDate(d.followUpDate)}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleAddDiscussion}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
            >
              <h3 className="text-sm font-extrabold text-slate-900">Yeni Görüşme Kaydı</h3>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Başvuru *
                </label>
                <select
                  required
                  value={discForm.applicationId || selectedStudent.applications[0]?.id || ""}
                  onChange={(e) => setDiscForm((p) => ({ ...p, applicationId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {selectedStudent.applications.length === 0 && (
                    <option value="">Önce başvuru açmalısınız</option>
                  )}
                  {selectedStudent.applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.institutionName} ({a.courseName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Servis Sağlayıcı
                </label>
                <select
                  value={discForm.providerId}
                  onChange={(e) => {
                    const prov = providers.find((p) => p.id === e.target.value);
                    setDiscForm((p) => ({
                      ...p,
                      providerId: e.target.value,
                      providerName: prov?.name || "",
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="">Doğrudan / Üniversite</option>
                  {providers.map((prov) => (
                    <option key={prov.id} value={prov.id}>
                      {prov.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Muhatap Kişi
                </label>
                <input
                  value={discForm.contactPerson}
                  onChange={(e) => setDiscForm((p) => ({ ...p, contactPerson: e.target.value }))}
                  placeholder="Örn: John Smith (Regional Manager)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Görüşme Özeti *
                </label>
                <textarea
                  required
                  rows={3}
                  value={discForm.summary}
                  onChange={(e) => setDiscForm((p) => ({ ...p, summary: e.target.value }))}
                  placeholder="Başvuru şartları, burs veya komisyon görüşme notu..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Durum</label>
                  <select
                    value={discForm.status}
                    onChange={(e) =>
                      setDiscForm((p) => ({
                        ...p,
                        status: e.target.value as "AWAITING_REPLY" | "REPLIED" | "CLOSED",
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                  >
                    <option value="AWAITING_REPLY">Yanıt bekleniyor</option>
                    <option value="REPLIED">Yanıtlandı</option>
                    <option value="CLOSED">Kapatıldı</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Takip Tarihi
                  </label>
                  <input
                    type="date"
                    value={discForm.followUpDate}
                    onChange={(e) => setDiscForm((p) => ({ ...p, followUpDate: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isPending || selectedStudent.applications.length === 0}
                className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Görüşmeyi Kaydet
              </button>
            </form>
          </div>
        )}

        {/* TAB 6: FİNANS & KOMİSYON (ROLE-RESTRICTED) */}
        {dossierTab === "finance" && canSeeFinance && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-extrabold text-slate-900 mb-3 flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-600" />
                Beklenen Komisyon Özeti (Para Birimine Göre Alt Alta)
              </h2>
              {Object.keys(commissionsByCurrency).length === 0 ? (
                <p className="text-xs text-slate-400">
                  Başvurularda tanımlı beklenen komisyon tutarı yok.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {Object.entries(commissionsByCurrency).map(([cur, total]) => (
                    <div
                      key={cur}
                      className="flex items-center justify-between max-w-xs rounded-xl bg-emerald-50/70 px-3.5 py-2 border border-emerald-100"
                    >
                      <span className="text-xs font-bold text-emerald-900">{cur}</span>
                      <span className="text-sm font-extrabold text-emerald-700">
                        {fmtMoney(total, cur)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-extrabold text-slate-900 mb-3">
                Başvuru Bazlı Komisyon Takibi
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Üniversite</th>
                      <th className="py-2 pr-3">Sağlayıcı</th>
                      <th className="py-2 pr-3">Beklenen Komisyon</th>
                      <th className="py-2">Komisyon Durumu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedStudent.applications.map((app) => (
                      <tr key={app.id}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {app.institutionName}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{app.providerName}</td>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {app.commissionExpected
                            ? fmtMoney(app.commissionExpected, app.commissionCurrency)
                            : "—"}
                        </td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                            {COMMISSION_STATUS_LABELS[app.commissionStatus] ||
                              app.commissionStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-extrabold text-slate-900 mb-3">
                Öğrenci Ödeme Planları ({selectedStudent.payments.length})
              </h3>
              {selectedStudent.payments.length === 0 ? (
                <p className="text-xs text-slate-400">Kayıtlı ödeme planı bulunmuyor.</p>
              ) : (
                <div className="space-y-2">
                  {selectedStudent.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{p.description}</p>
                        <p className="text-[11px] text-slate-500">Durum: {p.status}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold text-slate-900">
                          {fmtMoney(p.totalAmount, p.currency)}
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          Ödenen: {fmtMoney(p.paidAmount, p.currency)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: NOTLAR & GEÇMİŞ */}
        {dossierTab === "notes" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Danışman Notları ({selectedStudent.notes.length})
              </h2>
              {selectedStudent.notes.length === 0 ? (
                <p className="text-xs text-slate-400">Not kaydı bulunmuyor.</p>
              ) : (
                <div className="space-y-2.5">
                  {selectedStudent.notes.map((n) => (
                    <div key={n.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <p className="text-slate-800 whitespace-pre-wrap">{n.note}</p>
                      <p className="mt-1.5 text-[10px] text-slate-400">
                        {n.authorName} · {fmtDate(n.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Aktivite Geçmişi ({selectedStudent.activityLogs.length})
              </h2>
              <div className="space-y-2.5">
                {selectedStudent.activityLogs.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-start gap-2.5 border-l-2 border-indigo-200 pl-3 py-0.5"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{l.title}</p>
                      {l.description && (
                        <p className="text-[11px] text-slate-500">{l.description}</p>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {l.actorName} · {fmtDate(l.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* New Application Modal */}
        {newAppModalOpen && (
          <NewApplicationModal
            students={students}
            providers={providers}
            appForm={appForm}
            setAppForm={setAppForm}
            isPending={isPending}
            onClose={() => setNewAppModalOpen(false)}
            onSubmit={handleCreateApplication}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // MAIN WORKSPACE: 8-COLUMN APPLICATION LIST & SERVICE PROVIDERS
  // =========================================================================
  return (
    <div className="space-y-5">
      {feedback && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#0f172a] px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {feedback}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-teal-600">
            ÖĞRENCİ PORTFÖYÜ · AKADEMİ V2
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {section === "list"
              ? "Kayıtlı öğrenciler & Başvurular"
              : "Servis Sağlayıcılar & Komisyon Kuralları"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {section === "list"
              ? "Her satır bir üniversite başvurusudur. Bir öğrencinin birden fazla başvurusu varsa listede ayrı satırlarda görünür."
              : "ApplyBoard, Adventus.io, KC Overseas, SI-UK ve doğrudan üniversite kanalları ile komisyon oranları."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setSection("list")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                section === "list"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Başvuru Listesi
            </button>
            <button
              type="button"
              onClick={() => setSection("providers")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                section === "providers"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Sağlayıcılar &amp; Komisyon
            </button>
          </div>

          {section === "list" ? (
            <>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Listeyi indir
              </button>
              <button
                type="button"
                onClick={() => setNewAppModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Yeni başvuru
              </button>
            </>
          ) : (
            canSeeFinance && (
              <button
                type="button"
                onClick={() => setNewRuleModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Komisyon Kuralı Ekle
              </button>
            )
          )}
        </div>
      </div>

      {section === "list" ? (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Kayıtlı öğrenci</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{kpis.totalStudents}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Aktif başvuru</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {kpis.activeApplications}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">İşlem bekleyen dosya</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">{kpis.pendingFiles}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Kesin kabul</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">{kpis.firmOffers}</p>
            </div>
          </div>

          {/* Filter Card + 8-Column Application Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Öğrenci, üniversite, bölüm veya sağlayıcı ara"
                  className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700"
              >
                <option value="">Tüm ülkeler</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700"
              >
                <option value="">Tüm durumlar</option>
                {Object.entries(APP_STATUS_META).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.label}
                  </option>
                ))}
              </select>
              <select
                value={intakeFilter}
                onChange={(e) => setIntakeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700"
              >
                <option value="">Tüm intake&apos;ler</option>
                {intakes.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
              {(search || countryFilter || statusFilter || intakeFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCountryFilter("");
                    setStatusFilter("");
                    setIntakeFilter("");
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Temizle
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-400">
              {filteredRows.length} satır listeleniyor · Son güncellenme tarihine göre sıralı ·
              Başvurusu açılmamış öğrenciler de listelenir · İsme tıklayarak 360° öğrenci dosyasını
              açın
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Bekleyen İşlemler</th>
                    <th className="py-2.5 pr-3">Başvuru Durumu</th>
                    <th className="py-2.5 pr-3">İsim Soyisim</th>
                    <th className="py-2.5 pr-3">Üniversite İsmi</th>
                    <th className="py-2.5 pr-3">Gideceği Bölüm</th>
                    <th className="py-2.5 pr-3">Last Updated</th>
                    <th className="py-2.5 pr-3">Country</th>
                    <th className="py-2.5">Intake</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                        Filtrelere uygun Akademi öğrencisi veya başvurusu bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const statusMeta =
                        APP_STATUS_META[row.statusKey] || APP_STATUS_META.PREPARING;
                      return (
                        <tr
                          key={row.rowKey}
                          onClick={() => {
                            setSelectedStudentId(row.student.id);
                            setDossierTab("overview");
                          }}
                          className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                        >
                          {/* 1. BEKLEYEN İŞLEMLER */}
                          <td className="py-3 pr-3 align-top">
                            {row.totalPending > 0 ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-extrabold text-amber-800 border border-amber-200/70">
                                  <AlertTriangle className="h-3 w-3 text-amber-600" />
                                  {row.totalPending} işlem
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {row.openTaskCount > 0 && (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                      {row.openTaskCount} görev
                                    </span>
                                  )}
                                  {row.pendingDocCount > 0 && (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                      {row.pendingDocCount} belge
                                    </span>
                                  )}
                                  {row.awaitingReplyCount > 0 && (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                      {row.awaitingReplyCount} yanıt
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Temiz
                              </span>
                            )}
                          </td>

                          {/* 2. BAŞVURU DURUMU */}
                          <td className="py-3 pr-3 align-middle">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${statusMeta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                              />
                              {statusMeta.label}
                            </span>
                          </td>

                          {/* 3. İSİM SOYİSİM */}
                          <td className="py-3 pr-3 align-middle">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-extrabold text-indigo-700">
                                {getInitials(row.student.fullName)}
                              </div>
                              <div>
                                <p className="font-bold text-indigo-950 hover:underline">
                                  {row.student.fullName}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {row.student.advisorName}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* 4. ÜNİVERSİTE İSMİ */}
                          <td className="py-3 pr-3 align-middle">
                            {row.application ? (
                              <div>
                                <p className="font-bold text-slate-900">
                                  {row.application.institutionName}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {row.application.providerName}
                                </p>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* 5. GİDECEĞİ BÖLÜM */}
                          <td className="py-3 pr-3 align-middle">
                            {row.application ? (
                              <div>
                                <p className="font-bold text-slate-900">
                                  {row.application.courseName}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {row.application.degree}
                                </p>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* 6. LAST UPDATED */}
                          <td className="py-3 pr-3 align-middle whitespace-nowrap">
                            <p className="font-bold text-slate-900">
                              {fmtDate(row.lastUpdatedAt)}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {relativeDays(row.lastUpdatedAt)}
                            </p>
                          </td>

                          {/* 7. COUNTRY */}
                          <td className="py-3 pr-3 align-middle font-semibold text-slate-700">
                            {row.country}
                          </td>

                          {/* 8. INTAKE */}
                          <td className="py-3 align-middle font-semibold text-slate-700 whitespace-nowrap">
                            {row.intake}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* SERVICE PROVIDERS & COMMISSION RULES TAB */
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {providers.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{p.name}</h3>
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        {p.type === "DIRECT" ? "Doğrudan Kanal" : "Aggregator / Servis Sağlayıcı"}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                    {p.applicationCount} başvuru
                  </span>
                </div>
                {p.notes && <p className="text-xs text-slate-500">{p.notes}</p>}
                <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400 border-t border-slate-100">
                  <span>{p.discussionCount} görüşme</span>
                  <span>{p.ruleCount} komisyon kuralı</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <Percent className="h-4 w-4 text-indigo-600" />
              Komisyon Kuralları ({commissionRules.length})
            </h2>
            {!canSeeFinance ? (
              <p className="text-xs text-slate-400 py-4">
                Komisyon oranlarını yalnızca Yönetici ve Muhasebe yetkili kullanıcılar görebilir.
              </p>
            ) : commissionRules.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                Henüz tanımlı komisyon kuralı yok.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Sağlayıcı / Okul</th>
                      <th className="py-2 pr-3">Seviye</th>
                      <th className="py-2 pr-3">Intake</th>
                      <th className="py-2 pr-3">Oran / Sabit</th>
                      <th className="py-2">Not</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {commissionRules.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {r.providerName}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{r.degree || "Tümü"}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{r.intake || "Tümü"}</td>
                        <td className="py-2.5 pr-3 font-extrabold text-emerald-700">
                          {r.ratePercent ? `%${r.ratePercent}` : ""}
                          {r.ratePercent && r.fixedAmount ? " + " : ""}
                          {r.fixedAmount ? fmtMoney(r.fixedAmount, r.currency) : ""}
                        </td>
                        <td className="py-2.5 text-slate-500">{r.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Application Modal */}
      {newAppModalOpen && (
        <NewApplicationModal
          students={students}
          providers={providers}
          appForm={appForm}
          setAppForm={setAppForm}
          isPending={isPending}
          onClose={() => setNewAppModalOpen(false)}
          onSubmit={handleCreateApplication}
        />
      )}

      {/* New Commission Rule Modal */}
      {newRuleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setNewRuleModalOpen(false)}
        >
          <form
            onSubmit={handleCreateRule}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Yeni Komisyon Kuralı</h3>
              <button
                type="button"
                onClick={() => setNewRuleModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Servis Sağlayıcı
              </label>
              <select
                value={ruleForm.providerId}
                onChange={(e) => setRuleForm((p) => ({ ...p, providerId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Seviye</label>
                <input
                  value={ruleForm.degree}
                  onChange={(e) => setRuleForm((p) => ({ ...p, degree: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Intake</label>
                <input
                  value={ruleForm.intake}
                  onChange={(e) => setRuleForm((p) => ({ ...p, intake: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Oran (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={ruleForm.ratePercent}
                  onChange={(e) => setRuleForm((p) => ({ ...p, ratePercent: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Sabit</label>
                <input
                  type="number"
                  value={ruleForm.fixedAmount}
                  onChange={(e) => setRuleForm((p) => ({ ...p, fixedAmount: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Döviz</label>
                <select
                  value={ruleForm.currency}
                  onChange={(e) =>
                    setRuleForm((p) => ({
                      ...p,
                      currency: e.target.value as "GBP" | "EUR" | "USD" | "TRY",
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
                >
                  <option value="GBP">GBP</option>
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                  <option value="TRY">TRY</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Not</label>
              <input
                value={ruleForm.notes}
                onChange={(e) => setRuleForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Örn: İlk yıl tuition üzerinden, kayıt sonrası 60 gün"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewRuleModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function NewApplicationModal({
  students,
  providers,
  appForm,
  setAppForm,
  isPending,
  onClose,
  onSubmit,
}: {
  students: AcademyV2Student[];
  providers: AcademyProviderItem[];
  appForm: {
    studentId: string;
    institutionName: string;
    country: string;
    courseName: string;
    degree: string;
    intake: string;
    providerId: string;
    status: string;
    commissionExpected: string;
    commissionCurrency: "GBP" | "EUR" | "USD" | "TRY";
  };
  setAppForm: React.Dispatch<React.SetStateAction<typeof appForm>>;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Yeni Üniversite Başvurusu Aç
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Öğrenci *</label>
          <select
            required
            value={appForm.studentId}
            onChange={(e) => setAppForm((p) => ({ ...p, studentId: e.target.value }))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="">Öğrenci seçin</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} ({s.advisorName})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Üniversite Adı *
            </label>
            <input
              required
              value={appForm.institutionName}
              onChange={(e) => setAppForm((p) => ({ ...p, institutionName: e.target.value }))}
              placeholder="Örn: University of Manchester"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Ülke *</label>
            <input
              required
              value={appForm.country}
              onChange={(e) => setAppForm((p) => ({ ...p, country: e.target.value }))}
              placeholder="UK, Kanada, İtalya..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Bölüm *</label>
            <input
              required
              value={appForm.courseName}
              onChange={(e) => setAppForm((p) => ({ ...p, courseName: e.target.value }))}
              placeholder="Örn: Data Science MSc"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Seviye</label>
            <select
              value={appForm.degree}
              onChange={(e) => setAppForm((p) => ({ ...p, degree: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="Lisans">Lisans</option>
              <option value="Yüksek Lisans">Yüksek Lisans</option>
              <option value="Foundation">Foundation</option>
              <option value="MBA">MBA</option>
              <option value="Doktora">Doktora</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Intake</label>
            <input
              value={appForm.intake}
              onChange={(e) => setAppForm((p) => ({ ...p, intake: e.target.value }))}
              placeholder="2027 Güz"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Başvuru Kanalı (Sağlayıcı)
            </label>
            <select
              value={appForm.providerId}
              onChange={(e) => setAppForm((p) => ({ ...p, providerId: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="">Doğrudan / Üniversite</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Durum</label>
            <select
              value={appForm.status}
              onChange={(e) => setAppForm((p) => ({ ...p, status: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            >
              {Object.entries(APP_STATUS_META)
                .filter(([k]) => k !== "NO_APPLICATION")
                .map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.label}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Beklenen Komisyon
            </label>
            <input
              type="number"
              value={appForm.commissionExpected}
              onChange={(e) =>
                setAppForm((p) => ({ ...p, commissionExpected: e.target.value }))
              }
              placeholder="1500"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Döviz</label>
            <select
              value={appForm.commissionCurrency}
              onChange={(e) =>
                setAppForm((p) => ({
                  ...p,
                  commissionCurrency: e.target.value as "GBP" | "EUR" | "USD" | "TRY",
                }))
              }
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            >
              <option value="GBP">GBP</option>
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
              <option value="TRY">TRY</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Başvuruyu Oluştur
          </button>
        </div>
      </form>
    </div>
  );
}
