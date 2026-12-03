// components/cv/ExecutiveCvPreview.tsx
import {
  Phone,
  Mail,
  MessageCircle,
  MapPin,
  Briefcase,
  GraduationCap,
  Calendar,
  Award,
  Globe,
  Cpu,
  UserCheck,
  Sparkles,
  Check,
  X,
} from "lucide-react";
import type { ExecutiveCvData } from "@/lib/cv/types";
import { formatYearOfStudy } from "@/lib/utils/text";

function getLanguagePercent(level: string): number {
  const l = (level || "").toUpperCase();
  if (l.includes("NATIVE") || l.includes("MOTHER")) return 100;
  if (l.includes("ADVANCED") || l.includes("FLUENT") || l.includes("C1") || l.includes("C2")) return 90;
  if (l.includes("UPPER")) return 75;
  if (l.includes("INTERMEDIATE") || l.includes("B1") || l.includes("B2")) return 60;
  if (l.includes("PRE")) return 45;
  if (l.includes("ELEMENTARY") || l.includes("BASIC") || l.includes("A1") || l.includes("A2")) return 30;
  return 60;
}

function getInitials(name: string): string {
  const parts = (name || "ST").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

export function ExecutiveCvPreview({ data }: { data: ExecutiveCvData }) {
  const hasPhoto = !!data.avatarUrl;
  const addressParts = [
    data.addressLine1,
    data.district,
    data.city,
    data.postalCode,
    data.country,
  ].filter(Boolean);

  const hobbyTags = (data.hobbies || "")
    .split(/[,;/|\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const visibleLanguages = (data.languages || []).filter((l) => l.language);
  const visibleExperiences = (data.workExperiences || []).filter(
    (e) => e.companyName || e.jobTitle || e.duties,
  );

  const locationLine = [data.city, data.country].filter(Boolean).join(", ");
  const hasAvail = data.availableFrom || data.availableUntil;

  return (
    <div className="max-w-[840px] mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl print:shadow-none print:rounded-none print:border-none print:max-w-none font-sans text-slate-800">
      {/* ── DARK NAVY EXECUTIVE HEADER ──────────────────────────────────── */}
      <div className="bg-[#0f172a] text-white px-7 py-6 border-b-4 border-[#1e3a8a]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-sky-500/20 border border-sky-400/30 px-2.5 py-0.5 text-[10px] font-mono font-bold tracking-widest text-sky-300 uppercase">
                WORK &amp; TRAVEL USA · {data.termYear} SEASON
              </span>
              <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-200">
                ADVICE INTERNATIONAL
              </span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase leading-tight">
                {data.fullName}
              </h2>
              {data.desiredPosition && (
                <p className="mt-1 text-xs sm:text-sm font-semibold tracking-wider text-sky-300 uppercase">
                  Target Role: {data.desiredPosition}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px] text-slate-300">
              {data.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>{data.phone}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <span>{data.email}</span>
              </span>
              {data.whatsappSkypeId && data.whatsappSkypeId !== data.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>{data.whatsappSkypeId}</span>
                </span>
              )}
              {locationLine && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>{locationLine}</span>
                </span>
              )}
            </div>
          </div>

          {/* Framed Portrait Photo */}
          <div className="flex flex-col items-center sm:items-end gap-2 shrink-0">
            <div className="h-28 w-24 rounded-xl border-2 border-white/85 bg-[#1e3a8a] overflow-hidden shadow-lg flex items-center justify-center">
              {hasPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.avatarUrl!}
                  alt={data.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center text-sky-100 px-2">
                  <span className="block text-xl font-black tracking-wider">
                    {getInitials(data.fullName)}
                  </span>
                  <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-widest text-sky-300">
                    PHOTO
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── TWO-COLUMN RESUME BODY ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-[265px_1fr] print:grid-cols-[245px_1fr]">
        {/* LEFT SIDEBAR */}
        <aside className="bg-slate-50 border-b md:border-b-0 md:border-r print:border-r border-slate-200 p-6 space-y-5 text-xs">
          {/* Program Availability */}
          {(hasAvail || data.lengthOfStay || data.desiredLocation || data.desiredPosition) && (
            <SideSection title="PROGRAM & AVAILABILITY" icon={Calendar}>
              {hasAvail && (
                <SideItem
                  label="Available Dates"
                  value={`${data.availableFrom || "TBA"} — ${data.availableUntil || "TBA"}`}
                />
              )}
              {data.lengthOfStay && (
                <SideItem label="Length of Stay" value={data.lengthOfStay} />
              )}
              {data.desiredLocation && (
                <SideItem label="Preferred Location" value={data.desiredLocation} />
              )}
            </SideSection>
          )}

          {/* Personal Details */}
          <SideSection title="PERSONAL DETAILS" icon={UserCheck}>
            {data.dateOfBirth && (
              <SideItem label="Date of Birth" value={data.dateOfBirth} />
            )}
            {data.gender && <SideItem label="Gender" value={data.gender} />}
            {data.nationality && (
              <SideItem label="Nationality" value={data.nationality} />
            )}
            {data.placeOfBirth && (
              <SideItem label="Place of Birth" value={data.placeOfBirth} />
            )}
            {addressParts.length > 0 && (
              <SideItem label="Address" value={addressParts.join(", ")} />
            )}
          </SideSection>

          {/* Quick Facts Badges */}
          {(data.hasDriversLicense || data.canSwim || data.smokes) && (
            <SideSection title="QUICK FACTS" icon={Award}>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {data.hasDriversLicense && (
                  <FactBadge
                    label="Driver's License"
                    positive={data.hasDriversLicense === "YES"}
                  />
                )}
                {data.canSwim && (
                  <FactBadge label="Swimmer" positive={data.canSwim === "YES"} />
                )}
                {data.smokes && (
                  <FactBadge
                    label={data.smokes === "NO" ? "Non-Smoker" : "Smoker"}
                    positive={data.smokes === "NO"}
                  />
                )}
              </div>
            </SideSection>
          )}

          {/* Languages */}
          {visibleLanguages.length > 0 && (
            <SideSection title="LANGUAGES" icon={Globe}>
              <div className="space-y-2.5 pt-0.5">
                {visibleLanguages.map((lang, i) => {
                  const pct = getLanguagePercent(lang.level);
                  return (
                    <div key={i} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-800">{lang.language}</span>
                        <span className="text-[10px] font-semibold text-[#1e3a8a]">
                          {lang.level || "INTERMEDIATE"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1e3a8a]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </SideSection>
          )}

          {/* Computer Skills */}
          {data.computerSkills && (
            <SideSection title="COMPUTER SKILLS" icon={Cpu}>
              <p className="text-[11px] leading-relaxed text-slate-700">
                {data.computerSkills}
              </p>
            </SideSection>
          )}
        </aside>

        {/* RIGHT MAIN COLUMN */}
        <main className="p-6 sm:p-7 space-y-6 bg-white text-xs">
          {/* About Me / Summary */}
          {(data.personality || data.whyHireMe) && (
            <MainSection title="ABOUT ME & WHY HIRE ME" icon={Sparkles}>
              <div className="space-y-2.5 text-[12px] leading-relaxed text-slate-700">
                {data.personality && <p>{data.personality}</p>}
                {data.whyHireMe && (
                  <p className="rounded-xl border-l-4 border-[#1e3a8a] bg-slate-50 px-3.5 py-2.5 text-slate-800 font-medium">
                    {data.whyHireMe}
                  </p>
                )}
              </div>
            </MainSection>
          )}

          {/* Work Experience */}
          <MainSection title="WORK EXPERIENCE" icon={Briefcase}>
            {visibleExperiences.length === 0 ? (
              <p className="text-[11px] italic text-slate-400">
                Student applicant — eager to gain international hospitality and customer service experience.
              </p>
            ) : (
              <div className="space-y-4">
                {visibleExperiences.map((exp, idx) => (
                  <div
                    key={idx}
                    className="relative pl-4 border-l-2 border-[#1e3a8a]/30 space-y-1"
                  >
                    <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#1e3a8a]" />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-extrabold text-[#0f172a]">
                        {exp.jobTitle || exp.companyName}
                      </h4>
                      {(exp.startDate || exp.endDate) && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 font-mono">
                          {exp.startDate || "—"} – {exp.endDate || "Present"}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-bold text-[#1e3a8a]">
                      {[exp.companyName, exp.cityCountry].filter(Boolean).join(" · ")}
                      {exp.supervisor ? ` · Supervisor: ${exp.supervisor}` : ""}
                    </p>
                    {exp.duties && (
                      <p className="text-[11px] leading-relaxed text-slate-600 pt-0.5">
                        {exp.duties}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </MainSection>

          {/* Education */}
          <MainSection title="EDUCATION" icon={GraduationCap}>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[#0f172a]">
                    {data.universityName || "University Student"}
                  </h4>
                  {(data.fieldOfStudy || data.yearOfStudy) && (
                    <p className="text-[11px] font-semibold text-[#1e3a8a] mt-0.5">
                      {[data.fieldOfStudy, formatYearOfStudy(data.yearOfStudy)]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                {data.universityGpa && (
                  <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">
                    GPA: {data.universityGpa}
                  </span>
                )}
              </div>

              {(data.expectedGraduation || data.holidayStart || data.holidayEnd) && (
                <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-[11px] text-slate-600 border-t border-slate-200/70">
                  {data.expectedGraduation && (
                    <span>
                      Expected Graduation:{" "}
                      <strong className="text-slate-800">{data.expectedGraduation}</strong>
                    </span>
                  )}
                  {(data.holidayStart || data.holidayEnd) && (
                    <span>
                      Academic Break:{" "}
                      <strong className="text-slate-800">
                        {data.holidayStart || "—"} – {data.holidayEnd || "—"}
                      </strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          </MainSection>

          {/* Hobbies */}
          {hobbyTags.length > 0 && (
            <MainSection title="HOBBIES & INTERESTS" icon={Sparkles}>
              <div className="flex flex-wrap gap-1.5">
                {hobbyTags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </MainSection>
          )}
        </main>
      </div>

      {/* ── CLEAN FOOTER ────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-7 py-2.5 text-[10px] text-slate-500">
        <span className="font-semibold text-slate-600">
          Advice International Education · Work &amp; Travel USA {data.termYear}
        </span>
        <span className="font-mono">
          Ref: ADV-{data.studentId.slice(0, 8).toUpperCase()} · {data.generatedDate}
        </span>
      </div>
    </div>
  );
}

function SideSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
        <Icon className="h-3.5 w-3.5 text-[#1e3a8a] shrink-0" />
        <h3 className="text-[10px] font-extrabold uppercase tracking-wider text-[#0f172a]">
          {title}
        </h3>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function SideItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className="block text-[11px] font-semibold text-slate-800 break-words">
        {value}
      </span>
    </div>
  );
}

function FactBadge({ label, positive }: { label: string; positive: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${
        positive
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-white text-slate-600"
      }`}
    >
      {positive ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      {label}
    </span>
  );
}

function MainSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center gap-2 border-b-2 border-[#0f172a]/15 pb-1.5">
        <Icon className="h-4 w-4 text-[#1e3a8a] shrink-0" />
        <h3 className="text-[11px] font-black uppercase tracking-widest text-[#0f172a]">
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}
