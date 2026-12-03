"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  Plus,
  Search,
  Trash2,
  Pencil,
  X,
  ExternalLink,
  Percent,
  Users,
} from "lucide-react";
import {
  createPartnerSchool,
  updatePartnerSchool,
  deletePartnerSchool,
  type PartnerSchoolInput,
} from "@/actions/crm/schools";
import type { Currency, Program } from "@/types/crm";

export type InstitutionCategory =
  | "UNIVERSITY"
  | "COLLEGE"
  | "LANGUAGE_SCHOOL"
  | "SUMMER_CAMP";

export type OwnershipType = "STATE" | "PRIVATE";

export interface PartnerSchoolRecord {
  id: string;
  name: string;
  country: string;
  city: string | null;
  programType: Program;
  institutionCategory?: string | null;
  ownershipType?: string | null;
  programsOffered: string[];
  quota: number | null;
  commissionRate: string | number | null;
  commissionFixed: string | number | null;
  currency: Currency;
  contactEmail: string | null;
  website: string | null;
  notes: string | null;
}

const CATEGORY_LABELS: Record<InstitutionCategory, string> = {
  UNIVERSITY: "Üniversite",
  COLLEGE: "Kolej",
  LANGUAGE_SCHOOL: "Dil Okulu",
  SUMMER_CAMP: "Yaz Okulu",
};

const CATEGORY_TO_PROGRAM: Record<InstitutionCategory, Program> = {
  UNIVERSITY: "ACADEMY",
  COLLEGE: "ACADEMY",
  LANGUAGE_SCHOOL: "LANGUAGE_SCHOOL",
  SUMMER_CAMP: "SUMMER_CAMP",
};

const OWNERSHIP_LABELS: Record<OwnershipType, string> = {
  STATE: "Devlet",
  PRIVATE: "Özel",
};

function resolveCategory(school: {
  programType: Program;
  institutionCategory?: string | null;
}): InstitutionCategory {
  if (
    school.institutionCategory === "UNIVERSITY" ||
    school.institutionCategory === "COLLEGE" ||
    school.institutionCategory === "LANGUAGE_SCHOOL" ||
    school.institutionCategory === "SUMMER_CAMP"
  ) {
    return school.institutionCategory;
  }
  if (school.programType === "LANGUAGE_SCHOOL") return "LANGUAGE_SCHOOL";
  if (school.programType === "SUMMER_CAMP") return "SUMMER_CAMP";
  return "UNIVERSITY";
}

function defaultCategoryForProgram(program: Program): InstitutionCategory {
  if (program === "LANGUAGE_SCHOOL") return "LANGUAGE_SCHOOL";
  if (program === "SUMMER_CAMP") return "SUMMER_CAMP";
  return "UNIVERSITY";
}

interface Props {
  initialSchools?: PartnerSchoolRecord[];
  defaultProgram?: Program;
}

export function PartnerSchoolPool({
  initialSchools = [],
  defaultProgram = "ACADEMY",
}: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [ownershipFilter, setOwnershipFilter] = useState<string>("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(null);
  const [programsStr, setProgramsStr] = useState(
    "Lisans, Yüksek Lisans, Pre-Master, Yoğun İngilizce",
  );
  const [isPending, startTransition] = useTransition();

  const buildEmptyForm = (): PartnerSchoolInput => ({
    name: "",
    country: "İngiltere",
    city: "Londra",
    programType: defaultProgram,
    institutionCategory: defaultCategoryForProgram(defaultProgram),
    ownershipType: null,
    quota: 25,
    commissionRate: 15,
    commissionFixed: null,
    currency: "EUR",
    contactEmail: "",
    website: "",
    notes: "",
  });

  const [form, setForm] = useState<PartnerSchoolInput>(buildEmptyForm);

  const countries = Array.from(
    new Set(initialSchools.map((s) => s.country).filter(Boolean)),
  );

  const filtered = initialSchools.filter((s) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.country.toLowerCase().includes(q) ||
      (s.city && s.city.toLowerCase().includes(q));
    const matchesCountry =
      countryFilter === "ALL" || s.country === countryFilter;
    const cat = resolveCategory(s);
    const matchesCategory =
      categoryFilter === "ALL" || cat === categoryFilter;
    const matchesOwnership =
      ownershipFilter === "ALL" || s.ownershipType === ownershipFilter;
    return matchesSearch && matchesCountry && matchesCategory && matchesOwnership;
  });

  function openCreateModal() {
    setEditingSchoolId(null);
    setForm(buildEmptyForm());
    setProgramsStr("Lisans, Yüksek Lisans, Pre-Master, Yoğun İngilizce");
    setIsModalOpen(true);
  }

  function openEditModal(school: PartnerSchoolRecord) {
    const cat = resolveCategory(school);
    setEditingSchoolId(school.id);
    setForm({
      name: school.name,
      country: school.country,
      city: school.city || "",
      programType: school.programType,
      institutionCategory: cat,
      ownershipType: school.ownershipType || null,
      quota: school.quota,
      commissionRate: school.commissionRate ? Number(school.commissionRate) : null,
      commissionFixed: school.commissionFixed ? Number(school.commissionFixed) : null,
      currency: school.currency,
      contactEmail: school.contactEmail || "",
      website: school.website || "",
      notes: school.notes || "",
    });
    setProgramsStr((school.programsOffered || []).join(", "));
    setIsModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const category = (form.institutionCategory || "UNIVERSITY") as InstitutionCategory;
    const showOwnership = category === "UNIVERSITY" || category === "COLLEGE";
    const payload: PartnerSchoolInput = {
      ...form,
      programType: CATEGORY_TO_PROGRAM[category] || form.programType || "ACADEMY",
      institutionCategory: category,
      ownershipType: showOwnership ? form.ownershipType || null : null,
      programsOffered: programsStr
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean),
    };

    startTransition(async () => {
      const res = editingSchoolId
        ? await updatePartnerSchool(editingSchoolId, payload)
        : await createPartnerSchool(payload);
      if (res.success) {
        setIsModalOpen(false);
        setEditingSchoolId(null);
        setForm(buildEmptyForm());
        router.refresh();
      } else {
        alert(res.error);
      }
    });
  }

  function handleDelete(id: string) {
    if (!confirm("Partner okulu silmek istediğinize emin misiniz?")) return;
    startTransition(async () => {
      await deletePartnerSchool(id);
      router.refresh();
    });
  }

  const activeCategory = (form.institutionCategory || "UNIVERSITY") as InstitutionCategory;
  const supportsOwnership =
    activeCategory === "UNIVERSITY" || activeCategory === "COLLEGE";

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Okul / Üniversite adı, ülke veya şehir ara…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-4 text-xs sm:text-sm text-slate-800 focus:border-brand-700 focus:outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
        >
          <option value="ALL">Tüm Kategoriler</option>
          <option value="UNIVERSITY">Üniversite</option>
          <option value="COLLEGE">Kolej</option>
          <option value="LANGUAGE_SCHOOL">Dil Okulu</option>
          <option value="SUMMER_CAMP">Yaz Okulu</option>
        </select>

        <select
          value={ownershipFilter}
          onChange={(e) => setOwnershipFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
        >
          <option value="ALL">Devlet &amp; Özel (Tümü)</option>
          <option value="STATE">Devlet</option>
          <option value="PRIVATE">Özel</option>
        </select>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
        >
          <option value="ALL">Tüm Ülkeler</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-brand-800"
        >
          <Plus className="h-4 w-4 text-sky-400" />
          Yeni Partner Okul Ekle
        </button>
      </div>

      {/* Schools Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center text-sm text-slate-400">
          Seçili kriterlere uygun partner okul bulunamadı.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((school) => {
            const cat = resolveCategory(school);
            const ownershipLabel =
              school.ownershipType === "STATE" || school.ownershipType === "PRIVATE"
                ? OWNERSHIP_LABELS[school.ownershipType]
                : null;

            return (
              <div
                key={school.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-block rounded-lg bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-brand-900">
                          {CATEGORY_LABELS[cat]}
                        </span>
                        {ownershipLabel && (
                          <span
                            className={
                              school.ownershipType === "STATE"
                                ? "inline-block rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700"
                                : "inline-block rounded-lg bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-bold text-purple-700"
                            }
                          >
                            {ownershipLabel}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900">
                        {school.name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Globe className="h-3.5 w-3.5 text-brand-600" />
                        {school.city ? `${school.city}, ` : ""}
                        {school.country}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(school)}
                        disabled={isPending}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600 transition-colors"
                        title="Okulu Düzenle"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(school.id)}
                        disabled={isPending}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        title="Okulu Sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {school.programsOffered.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {school.programsOffered.map((p, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-800"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  )}

                  {school.notes && (
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      {school.notes}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="rounded-xl bg-emerald-50/70 p-2.5 border border-emerald-100">
                      <span className="block text-[10px] font-bold uppercase text-emerald-700">
                        Komisyon Oranı
                      </span>
                      <span className="font-black text-emerald-900 text-sm flex items-center gap-1">
                        <Percent className="h-3.5 w-3.5" />
                        {school.commissionRate
                          ? `%${String(school.commissionRate)}`
                          : school.commissionFixed
                          ? `${String(school.commissionFixed)} ${school.currency}`
                          : "Standart"}
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        Yıllık Kontenjan
                      </span>
                      <span className="font-black text-slate-900 text-sm flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-brand-600" />
                        {school.quota ? `${school.quota} Öğrenci` : "Sınırsız"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="truncate max-w-[180px]">
                    {school.contactEmail || "E-posta belirtilmedi"}
                  </span>
                  {school.website && (
                    <a
                      href={school.website}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-brand-700 hover:underline flex items-center gap-1"
                    >
                      Web <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Partner School Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-brand-900 px-6 py-4 text-white">
              <h3 className="text-sm font-bold">
                {editingSchoolId
                  ? "Partner Okul Bilgilerini Düzenle"
                  : "Partner Okul Havuzuna Yeni Kurum Ekle"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingSchoolId(null);
                }}
                className="text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Okul / Üniversite Adı *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Örn: Kaplan International Languages / TU Munich"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Ülke *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.country}
                    onChange={(e) =>
                      setForm({ ...form, country: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Şehir
                  </label>
                  <input
                    type="text"
                    value={form.city || ""}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Kategori
                  </label>
                  <select
                    value={activeCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value as InstitutionCategory;
                      setForm({
                        ...form,
                        institutionCategory: nextCat,
                        programType: CATEGORY_TO_PROGRAM[nextCat],
                        ownershipType:
                          nextCat === "UNIVERSITY" || nextCat === "COLLEGE"
                            ? form.ownershipType || null
                            : null,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="UNIVERSITY">Üniversite</option>
                    <option value="COLLEGE">Kolej</option>
                    <option value="LANGUAGE_SCHOOL">Dil Okulu</option>
                    <option value="SUMMER_CAMP">Yaz Okulu</option>
                  </select>
                </div>

                {supportsOwnership ? (
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Kurum Statüsü (Devlet / Özel)
                    </label>
                    <select
                      value={form.ownershipType || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          ownershipType: e.target.value || null,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    >
                      <option value="">Belirtilmedi</option>
                      <option value="STATE">Devlet</option>
                      <option value="PRIVATE">Özel</option>
                    </select>
                  </div>
                ) : (
                  <div />
                )}

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Komisyon Oranı (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.commissionRate ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, commissionRate: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Sabit Komisyon Tutar ({form.currency || "EUR"})
                  </label>
                  <input
                    type="number"
                    value={form.commissionFixed ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, commissionFixed: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Para Birimi
                  </label>
                  <select
                    value={form.currency || "EUR"}
                    onChange={(e) =>
                      setForm({ ...form, currency: e.target.value as Currency })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="EUR">EUR (€)</option>
                    <option value="USD">USD ($)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="TRY">TRY (₺)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Kontenjan (Quota)
                  </label>
                  <input
                    type="number"
                    value={form.quota ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, quota: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Sunulan Programlar (Virgülle ayırın)
                  </label>
                  <input
                    type="text"
                    value={programsStr}
                    onChange={(e) => setProgramsStr(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    İletişim E-Postası
                  </label>
                  <input
                    type="email"
                    value={form.contactEmail || ""}
                    onChange={(e) =>
                      setForm({ ...form, contactEmail: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Web Sitesi
                  </label>
                  <input
                    type="text"
                    value={form.website || ""}
                    onChange={(e) =>
                      setForm({ ...form, website: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">
                    Notlar
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes || ""}
                    onChange={(e) =>
                      setForm({ ...form, notes: e.target.value })
                    }
                    placeholder="Başvuru şartları, burs imkanları veya ek notlar…"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingSchoolId(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-brand-900 px-5 py-2 font-bold text-white"
                >
                  {isPending
                    ? "Kaydediliyor…"
                    : editingSchoolId
                    ? "Değişiklikleri Kaydet"
                    : "Partner Okulu Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
