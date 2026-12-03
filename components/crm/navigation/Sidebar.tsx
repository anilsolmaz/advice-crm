// components/crm/navigation/Sidebar.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  Users,
  FileCheck,
  Bell,
  BookOpen,
  Plane,
  GraduationCap,
  Languages,
  Sun,
  Stamp,
  Mail,
  Wallet,
  UsersRound,
  Building2,
  Briefcase,
  BarChart3,
  Pin,
  PinOff,
  FileText,
} from "lucide-react";
import type { Role, Program } from "@/types/crm";
import { cn } from "@/lib/utils/cn";

type SubNavItem = {
  label: string;
  icon: React.ElementType;
  href: string;
};

type ProgramConfig = {
  key: string;
  label: string;
  icon: React.ElementType;
  color: string;
  basePath: string;
  subItems: SubNavItem[];
};

const PROGRAM_KEY_TO_ENUM: Record<string, Program> = {
  wat: "WORK_AND_TRAVEL",
  academy: "ACADEMY",
  language: "LANGUAGE_SCHOOL",
  summer: "SUMMER_CAMP",
  visa: "VISA_CONSULTING",
};

const PROGRAMS: ProgramConfig[] = [
  {
    key: "wat",
    label: "Work and Travel",
    icon: Plane,
    color: "text-sky-400",
    basePath: "/wat",
    subItems: [
      { label: "Kayıtlı Öğrenciler", icon: FileCheck, href: "/wat/students" },
      { label: "Job List", icon: Briefcase, href: "/wat/catalog" },
      { label: "Raporlama & Excel", icon: BarChart3, href: "/wat/reports" },
      { label: "Grup Vize Takibi", icon: UsersRound, href: "/groups?program=wat" },
      { label: "Leadler (Datalar)", icon: Users, href: "/wat/leads" },
      { label: "Toplu Bildirim", icon: Bell, href: "/wat/notifications" },
      { label: "Toplu Pazarlama", icon: Mail, href: "/wat/marketing" },
    ],
  },
  {
    key: "academy",
    label: "Akademi",
    icon: GraduationCap,
    color: "text-purple-400",
    basePath: "/academy",
    subItems: [
      { label: "Başvuru Listesi (v2)", icon: FileCheck, href: "/academy/v2" },
      { label: "Sağlayıcılar & Komisyon", icon: Building2, href: "/academy/v2?tab=providers" },
      { label: "Kayıtlı Öğrenciler", icon: UsersRound, href: "/academy/students" },
      { label: "Leadler (Datalar)", icon: Users, href: "/academy/leads" },
      { label: "Partner Okullar", icon: BookOpen, href: "/academy/catalog" },
      { label: "Toplu Bildirim", icon: Bell, href: "/academy/notifications" },
      { label: "Toplu Pazarlama", icon: Mail, href: "/academy/marketing" },
    ],
  },
  {
    key: "language",
    label: "Dil Okulları",
    icon: Languages,
    color: "text-emerald-400",
    basePath: "/language",
    subItems: [
      { label: "Dil Okulu Merkezi", icon: LayoutDashboard, href: "/language/workspace" },
      { label: "Partner Okullarımız", icon: Building2, href: "/language/workspace?tab=schools" },
      { label: "Kayıtlı Öğrenciler", icon: FileCheck, href: "/language/students" },
      { label: "Leadler (Datalar)", icon: Users, href: "/language/leads" },
      { label: "Toplu Bildirim", icon: Bell, href: "/language/notifications" },
      { label: "Toplu Pazarlama", icon: Mail, href: "/language/marketing" },
    ],
  },
  {
    key: "summer",
    label: "Yaz Okulları",
    icon: Sun,
    color: "text-amber-400",
    basePath: "/summer-camp",
    subItems: [
      { label: "Yaz Okulu Merkezi", icon: LayoutDashboard, href: "/summer-camp" },
      { label: "Okul Grupları", icon: UsersRound, href: "/summer-camp?tab=gruplar" },
      { label: "Bireysel & UKVI", icon: FileCheck, href: "/summer-camp?tab=bireysel" },
      { label: "Taksit & Tahsilat", icon: Wallet, href: "/summer-camp?tab=tahsilat" },
      { label: "Veli Portalı & Rapor", icon: BookOpen, href: "/summer-camp?tab=portal" },
      { label: "Leadler (Datalar)", icon: Users, href: "/summer-camp/leads" },
      { label: "Toplu Bildirim", icon: Bell, href: "/summer-camp/notifications" },
    ],
  },
  {
    key: "visa",
    label: "Vize Başvuruları",
    icon: Stamp,
    color: "text-rose-400",
    basePath: "/visa",
    subItems: [
      { label: "Kayıtlı Öğrenciler", icon: FileCheck, href: "/visa/students" },
      { label: "Leadler (Datalar)", icon: Users, href: "/visa/leads" },
      { label: "Toplu Bildirim", icon: Bell, href: "/visa/notifications" },
    ],
  },
];

interface SidebarProps {
  userRole: Role;
  allowedPrograms?: Program[];
  canManageAccounting?: boolean;
  pendingApprovalsCount?: number;
}

export default function Sidebar({
  userRole,
  allowedPrograms,
  canManageAccounting = false,
  pendingApprovalsCount = 0,
}: SidebarProps) {
  const pathname = usePathname();
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);

  const expanded = hovered || pinned;

  const isAccountingRole = userRole === "ACCOUNTING";
  const showAccounting =
    userRole === "ADMIN" || userRole === "ACCOUNTING" || canManageAccounting;

  const visiblePrograms =
    userRole === "ADMIN"
      ? PROGRAMS
      : isAccountingRole
      ? []
      : PROGRAMS.filter((prog) => {
          const pEnum = PROGRAM_KEY_TO_ENUM[prog.key];
          return allowedPrograms ? allowedPrograms.includes(pEnum) : true;
        });

  // Hide global "Partner Okul Havuzu" when user is inside /wat or only has WAT access
  const isWatContext =
    pathname.startsWith("/wat") ||
    (visiblePrograms.length === 1 && visiblePrograms[0].key === "wat");

  const defaultKey =
    visiblePrograms.find((p) => pathname.startsWith(p.basePath))?.key ||
    visiblePrograms[0]?.key ||
    "wat";
  const [openPrograms, setOpenPrograms] = useState<Set<string>>(
    new Set([defaultKey]),
  );

  function toggleProgram(key: string) {
    setOpenPrograms((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  return (
    <aside
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "relative z-30 flex h-screen flex-shrink-0 flex-col border-r border-slate-800 bg-[#0f172a] text-slate-200 transition-all duration-200 ease-out print:hidden",
        expanded ? "w-64 shadow-2xl" : "w-16",
      )}
    >
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-slate-800 bg-white px-3">
        <Link
          href={isAccountingRole ? "/accounting" : "/dashboard"}
          className="flex items-center gap-2 overflow-hidden"
        >
          {expanded ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/advice-logo.svg"
              alt="Advice Yurtdışı Eğitim"
              className="h-8 w-auto max-w-[165px] object-contain"
            />
          ) : (
            <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f172a] text-sm font-black text-sky-400">
              A
            </div>
          )}
        </Link>
        {expanded && (
          <button
            type="button"
            onClick={() => setPinned((p) => !p)}
            title={pinned ? "Menüyü otomatik gizle (Hover modu)" : "Menüyü sabit açık tut"}
            className={cn(
              "rounded-lg p-1.5 transition-colors",
              pinned
                ? "bg-blue-50 text-blue-700"
                : "text-slate-400 hover:bg-slate-100 hover:text-slate-700",
            )}
          >
            {pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-3 space-y-1">
        {!isAccountingRole && (
          <>
            <NavLink
              href="/dashboard"
              icon={LayoutDashboard}
              iconColor="text-sky-400"
              label="Genel Bakış"
              active={pathname === "/dashboard"}
              expanded={expanded}
            />
            <NavLink
              href="/leads"
              icon={Users}
              iconColor="text-sky-400"
              label="Tüm Adaylar (Leadler)"
              active={pathname === "/leads"}
              expanded={expanded}
            />
            <NavLink
              href="/students"
              icon={FileCheck}
              iconColor="text-sky-400"
              label="Tüm Kayıtlı Öğrenciler"
              active={pathname === "/students"}
              expanded={expanded}
            />
            <NavLink
              href="/groups"
              icon={UsersRound}
              iconColor="text-amber-400"
              label="Grup & Vize Takibi"
              active={pathname.startsWith("/groups")}
              expanded={expanded}
            />

            {/* Partner School Pool hidden in WAT-only context */}
            {!isWatContext && (
              <NavLink
                href="/schools"
                icon={Building2}
                iconColor="text-emerald-400"
                label="Partner Okul Havuzu"
                active={pathname.startsWith("/schools")}
                expanded={expanded}
              />
            )}
          </>
        )}

        {/* Accounting Module */}
        {showAccounting && (
          <>
            <NavLink
              href="/accounting/ledger"
              icon={Wallet}
              iconColor="text-emerald-400"
              label="Muhasebe Defteri (v2)"
              active={pathname.startsWith("/accounting/ledger")}
              expanded={expanded}
            />
            <NavLink
              href="/accounting"
              icon={BarChart3}
              iconColor="text-emerald-300"
              label="Muhasebe Raporları"
              active={pathname === "/accounting"}
              expanded={expanded}
            />
          </>
        )}

        {userRole === "ADMIN" && (
          <NavLink
            href="/hr"
            icon={Briefcase}
            iconColor="text-indigo-300"
            label="Ekip & İK"
            active={pathname.startsWith("/hr")}
            expanded={expanded}
          />
        )}

        {!isAccountingRole && (
          <>
            {/* Approval Queue */}
            <Link
              href="/approvals"
              title={!expanded ? "Onay Merkezi" : undefined}
              className={cn(
                "relative flex items-center rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                expanded ? "justify-between" : "justify-center",
                pathname.startsWith("/approvals")
                  ? "bg-[#1e3a8a] text-white font-semibold"
                  : "text-slate-300 hover:bg-slate-800/80 hover:text-white",
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell className="h-4 w-4 shrink-0 text-amber-400" />
                {expanded && <span className="truncate">Onay Merkezi</span>}
              </div>
              {expanded ? (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors",
                    pendingApprovalsCount > 0
                      ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                      : "bg-slate-800 text-slate-400",
                  )}
                >
                  {pendingApprovalsCount > 99 ? "99+" : pendingApprovalsCount}
                </span>
              ) : (
                pendingApprovalsCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400" />
                )
              )}
            </Link>

            <NavLink
              href="/information-hub"
              icon={BookOpen}
              iconColor="text-indigo-400"
              label="Information Hub"
              active={pathname.startsWith("/information-hub")}
              expanded={expanded}
            />

            {userRole === "ADMIN" && (
              <NavLink
                href="/settings/templates"
                icon={FileText}
                iconColor="text-sky-300"
                label="E-Posta Şablonları"
                active={pathname.startsWith("/settings/templates")}
                expanded={expanded}
              />
            )}

            {/* Divider */}
            <div className="my-2 border-t border-slate-800" />
            {expanded && (
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Programlar
              </p>
            )}

            {/* Program accordion items */}
            {visiblePrograms.map((prog) => {
              const isOpen = openPrograms.has(prog.key);
              const Icon = prog.icon;
              const isActiveGroup = pathname.startsWith(prog.basePath);

              return (
                <div key={prog.key}>
                  <button
                    type="button"
                    title={!expanded ? prog.label : undefined}
                    onClick={() => toggleProgram(prog.key)}
                    className={cn(
                      "flex w-full items-center rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      expanded ? "gap-2.5" : "justify-center",
                      isActiveGroup
                        ? "bg-slate-800 text-white"
                        : "text-slate-300 hover:bg-slate-800/60 hover:text-white",
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", prog.color)} />
                    {expanded && (
                      <>
                        <span className="flex-1 text-left truncate">
                          {prog.label}
                        </span>
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        )}
                      </>
                    )}
                  </button>

                  {expanded && isOpen && (
                    <div className="ml-4 mt-0.5 space-y-0.5 border-l border-slate-700 pl-3">
                      {prog.subItems.map((sub) => {
                        const SubIcon = sub.icon;
                        const cleanHref = sub.href.split("?")[0];
                        const isActive =
                          pathname === cleanHref ||
                          (cleanHref !== "/groups" &&
                            pathname.startsWith(cleanHref + "/"));
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className={cn(
                              "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                              isActive
                                ? "bg-[#1e3a8a] text-white"
                                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200",
                            )}
                          >
                            <SubIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{sub.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </nav>

      {/* Version footer */}
      <div className="border-t border-slate-800 px-3 py-2.5 text-center">
        <p className="text-[10px] font-semibold tracking-wider text-slate-400 truncate">
          {expanded ? "v2.1 · ADVICE CRM" : "v2.1"}
        </p>
      </div>
    </aside>
  );
}

function NavLink({
  href,
  icon: Icon,
  iconColor,
  label,
  active,
  expanded,
}: {
  href: string;
  icon: React.ElementType;
  iconColor: string;
  label: string;
  active: boolean;
  expanded: boolean;
}) {
  return (
    <Link
      href={href}
      title={!expanded ? label : undefined}
      className={cn(
        "flex items-center rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
        expanded ? "gap-2.5" : "justify-center",
        active
          ? "bg-[#1e3a8a] text-white shadow-sm"
          : "text-slate-300 hover:bg-slate-800/80 hover:text-white",
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", iconColor)} />
      {expanded && <span className="truncate">{label}</span>}
    </Link>
  );
}
