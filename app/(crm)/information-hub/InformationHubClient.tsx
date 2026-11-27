// app/(crm)/information-hub/InformationHubClient.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Search,
  Plus,
  Pin,
  Edit3,
  Trash2,
  ExternalLink,
  History,
  Save,
  X,
} from "lucide-react";
import {
  createHubArticle,
  updateHubArticle,
  toggleHubPin,
  deleteHubArticle,
} from "@/actions/crm/information-hub";
import { formatDate } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

export interface HubArticleDTO {
  id: string;
  title: string;
  category: string;
  content: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  visibility: "ALL_STAFF" | "INTERNAL_ONLY";
  isPinned: boolean;
  officialLink: string | null;
  expiresAt: string | null;
  editorName: string;
  updatedAt: string;
  versions: { version: number; updatedAt: string; updatedBy: string; title: string }[];
}

const CATEGORIES: Record<string, string> = {
  ULKE_VIZE: "Ülke & Vize",
  UNIVERSITELER: "Üniversiteler",
  SERVIS_SAGLAYICI: "Servis Sağlayıcı",
  IC_PROSEDUR: "İç Prosedür",
  BURS_FINANS: "Burs & Finans",
  DUYURULAR: "Duyurular",
};

export function InformationHubClient({
  articles,
  isAdmin,
  initialArticleId,
}: {
  articles: HubArticleDTO[];
  isAdmin: boolean;
  initialArticleId?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [selectedId, setSelectedId] = useState<string>(
    initialArticleId || articles[0]?.id || "",
  );
  const [editing, setEditing] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showVersions, setShowVersions] = useState(false);

  const filtered = articles.filter((a) => {
    if (category !== "ALL" && a.category !== category) return false;
    const q = search.toLowerCase();
    if (
      q &&
      !a.title.toLowerCase().includes(q) &&
      !a.content.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const selected =
    filtered.find((a) => a.id === selectedId) || filtered[0] || null;

  const [editForm, setEditForm] = useState({
    title: "",
    category: "ULKE_VIZE",
    content: "",
    status: "PUBLISHED" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    visibility: "ALL_STAFF" as "ALL_STAFF" | "INTERNAL_ONLY",
    officialLink: "",
    expiresAt: "",
  });

  function startEdit(a: HubArticleDTO) {
    setEditForm({
      title: a.title,
      category: a.category,
      content: a.content,
      status: a.status,
      visibility: a.visibility,
      officialLink: a.officialLink || "",
      expiresAt: a.expiresAt || "",
    });
    setEditing(true);
    setShowNew(false);
  }

  function startNew() {
    setEditForm({
      title: "",
      category: "ULKE_VIZE",
      content: "",
      status: "PUBLISHED",
      visibility: "ALL_STAFF",
      officialLink: "",
      expiresAt: "",
    });
    setShowNew(true);
    setEditing(false);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      if (showNew) {
        const res = await createHubArticle(editForm);
        if (res.success && res.id) {
          setShowNew(false);
          setSelectedId(res.id);
          router.refresh();
        }
      } else if (selected) {
        const res = await updateHubArticle({ id: selected.id, ...editForm });
        if (res.success) {
          setEditing(false);
          router.refresh();
        }
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Header matching Advice_Academic_CRM_v2_Information_Hub.png */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">
            BİLGİ &amp; KURUMSAL HAFIZA
          </p>
          <h1 className="text-2xl font-extrabold text-[#0f172a] flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-[#1e3a8a]" />
            Information Hub
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ekibin ortak bilgi merkezi. Prosedürler, ülke notları, servis sağlayıcı talimatları ve sık sorulan sorular.
          </p>
        </div>

        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> Yeni Bilgi Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Başlık veya içerik ara…"
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Tüm kategoriler</option>
            {Object.entries(CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <p className="text-[11px] text-slate-400">
            {filtered.length} bilgi kaydı · Sabitlenmiş içerikler üstte
          </p>

          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {filtered.map((a) => {
              const active = !showNew && selected?.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(a.id);
                    setEditing(false);
                    setShowNew(false);
                  }}
                  className={cn(
                    "w-full text-left rounded-xl border p-3.5 transition-all",
                    active
                      ? "border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                    <span>{CATEGORIES[a.category] || a.category}</span>
                    {a.isPinned && (
                      <span className="text-amber-600">★ SABİT</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {a.title}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatDate(a.updatedAt)} · {a.editorName} ·{" "}
                    {a.status === "PUBLISHED" ? "Yayında" : "Taslak"}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Reader / Editor */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {showNew || editing ? (
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {showNew ? "Yeni Information Hub Kaydı" : "İçeriği Düzenle"}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowNew(false);
                    setEditing(false);
                  }}
                >
                  <X className="h-4 w-4 text-slate-400" />
                </button>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Başlık *
                </label>
                <input
                  required
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({ ...editForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Kategori
                  </label>
                  <select
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm({ ...editForm, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    {Object.entries(CATEGORIES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Durum
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        status: e.target.value as any,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="PUBLISHED">Yayında</option>
                    <option value="DRAFT">Taslak</option>
                    <option value="ARCHIVED">Arşiv</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Görünürlük
                  </label>
                  <select
                    value={editForm.visibility}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        visibility: e.target.value as any,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="ALL_STAFF">Tüm Ekip</option>
                    <option value="INTERNAL_ONLY">Sadece İç Ekip</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Resmî Kaynak Bağlantısı (Opsiyonel)
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.gov.uk/..."
                    value={editForm.officialLink}
                    onChange={(e) =>
                      setEditForm({ ...editForm, officialLink: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Geçerlilik / Gözden Geçirme Tarihi
                  </label>
                  <input
                    type="date"
                    value={editForm.expiresAt}
                    onChange={(e) =>
                      setEditForm({ ...editForm, expiresAt: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  İçerik *
                </label>
                <textarea
                  required
                  rows={10}
                  value={editForm.content}
                  onChange={(e) =>
                    setEditForm({ ...editForm, content: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 p-3 leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowNew(false);
                    setEditing(false);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 font-bold text-white hover:bg-indigo-700"
                >
                  <Save className="h-4 w-4" /> Kaydet
                </button>
              </div>
            </form>
          ) : selected ? (
            <div className="space-y-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">
                  {CATEGORIES[selected.category] || selected.category}
                </span>
                <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                  {selected.title}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                    {selected.editorName}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                    Son güncelleme: {formatDate(selected.updatedAt)}
                  </span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-bold text-emerald-700">
                    {selected.status === "PUBLISHED" ? "Yayında" : "Taslak"}
                  </span>
                  <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-semibold text-blue-700">
                    Görünürlük:{" "}
                    {selected.visibility === "ALL_STAFF" ? "Tüm ekip" : "İç ekip"}
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {selected.content}
              </div>

              {selected.officialLink && (
                <a
                  href={selected.officialLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  Resmî Kaynağı Aç <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => startEdit(selected)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  <Edit3 className="h-3.5 w-3.5" /> İçeriği Düzenle
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      await toggleHubPin(selected.id, !selected.isPinned);
                      router.refresh();
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Pin className="h-3.5 w-3.5" />
                  {selected.isPinned ? "Sabitlemeyi Kaldır" : "Sabitle"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowVersions((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <History className="h-3.5 w-3.5" /> Sürüm Geçmişi (
                  {selected.versions.length})
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      if (!confirm("Bu bilgi kaydını silmek istiyor musunuz?"))
                        return;
                      startTransition(async () => {
                        await deleteHubArticle(selected.id);
                        router.refresh();
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Sil
                  </button>
                )}
              </div>

              {showVersions && selected.versions.length > 0 && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                  <p className="font-bold text-slate-700">Sürüm Geçmişi</p>
                  {selected.versions
                    .slice()
                    .reverse()
                    .map((v, i) => (
                      <div
                        key={i}
                        className="flex justify-between text-[11px] text-slate-600"
                      >
                        <span>
                          v{v.version} · {v.title} ({v.updatedBy})
                        </span>
                        <span className="font-mono text-slate-400">
                          {formatDate(v.updatedAt)}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <p className="py-12 text-center text-xs text-slate-400">
              Görüntülenecek bilgi kaydı bulunmuyor.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
