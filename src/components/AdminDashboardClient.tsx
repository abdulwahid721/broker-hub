"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Users,
  XCircle,
} from "lucide-react";
import { ROLE_META, formatCurrency, formatShortDate } from "@/lib/format";
import type { SafeBrokerSnapshot } from "@/lib/store";
import type { AccountStatus } from "@/lib/types";

interface AdminDashboardClientProps {
  initialSnapshot: SafeBrokerSnapshot;
}

type AdminSection =
  | "dashboard"
  | "candidates"
  | "jobs"
  | "properties"
  | "pipeline"
  | "reports"
  | "settings";

function DonutChart({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const total = Math.max(
    1,
    segments.reduce((s, seg) => s + seg.value, 0)
  );
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const arcs = segments.reduce<
    { label: string; value: number; color: string; dash: number; offset: number; nextCum: number }[]
  >((acc, seg) => {
    const prevCum = acc.length > 0 ? acc[acc.length - 1].nextCum : 0;
    const pct = seg.value / total;
    acc.push({
      ...seg,
      dash: pct * circumference,
      offset: -(prevCum * circumference),
      nextCum: prevCum + pct,
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 100 100" className="h-36 w-36 -rotate-90">
        {arcs.map((arc) => (
          <circle
            key={arc.label}
            cx="50"
            cy="50"
            r={radius}
            fill="transparent"
            stroke={arc.color}
            strokeWidth="14"
            strokeDasharray={`${arc.dash} ${circumference}`}
            strokeDashoffset={arc.offset}
          />
        ))}
      </svg>
      <div className="mt-3 w-full space-y-1.5 text-xs">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-slate-600">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              {seg.label}
            </span>
            <span className="font-semibold text-slate-900">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboardClient({
  initialSnapshot,
}: AdminDashboardClientProps) {
  const [snapshot, setSnapshot] = useState<SafeBrokerSnapshot>(initialSnapshot);
  const [section, setSection] = useState<AdminSection>("dashboard");
  const [search, setSearch] = useState("");
  const [resetting, setResetting] = useState(false);

  async function refresh() {
    const res = await fetch("/api/broker", { cache: "no-store" });
    if (res.ok) {
      setSnapshot((await res.json()) as SafeBrokerSnapshot);
    }
  }

  async function handleUserStatus(userId: string, status: AccountStatus) {
    await fetch("/api/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status }),
    });
    await refresh();
  }

  async function handleVerifyProp(
    propertyId: string,
    verificationStatus: "verified" | "rejected"
  ) {
    await fetch("/api/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "property",
        id: propertyId,
        payload: { verificationStatus },
      }),
    });
    await refresh();
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      const res = await fetch("/api/broker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      if (res.ok) {
        setSnapshot((await res.json()) as SafeBrokerSnapshot);
      }
    } finally {
      setResetting(false);
    }
  }

  const stats = useMemo(() => {
    const activeJobs = snapshot.jobs.filter((j) => j.status === "open").length;
    const filledJobs = snapshot.jobs.filter((j) => j.status === "filled").length;
    const closedJobs = snapshot.jobs.filter((j) => j.status === "closed").length;
    const totalCandidates = snapshot.joinerProfiles.length;
    const totalRevenue = snapshot.transactions.reduce(
      (s, t) => s + t.commissionAmount,
      0
    );
    const grossVolume = snapshot.transactions.reduce(
      (s, t) => s + t.grossAmount,
      0
    );

    const screened = snapshot.applications.filter(
      (a) => a.status === "shortlisted"
    ).length + snapshot.candidateMatches.length;
    const interviewing =
      snapshot.applications.filter((a) => a.status === "interview").length +
      snapshot.appointments.filter((a) => a.kind === "interview").length;
    const hired =
      snapshot.applications.filter((a) => a.status === "hired").length +
      snapshot.candidateMatches.filter((m) => m.status === "hired").length +
      filledJobs;

    return {
      activeJobs,
      filledJobs,
      closedJobs,
      totalCandidates,
      totalRevenue,
      grossVolume,
      screened,
      interviewing,
      hired,
      openProps: snapshot.properties.filter((p) => p.status === "available")
        .length,
    };
  }, [snapshot]);

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: "candidates",
      label: "Candidates",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "jobs",
      label: "Jobs",
      icon: <Briefcase className="h-4 w-4" />,
    },
    {
      id: "properties",
      label: "Properties",
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: "pipeline",
      label: "Pipeline",
      icon: <Clock className="h-4 w-4" />,
    },
    {
      id: "reports",
      label: "Reports",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const q = search.trim().toLowerCase();

  return (
    <div className="flex min-h-screen bg-[#f4f6fb] text-slate-900">
      {/* Left Sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white px-4 py-5 md:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 shadow-sm" />
            <span className="text-base font-bold tracking-tight text-slate-900">
              NexusAdmin
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-indigo-50 text-indigo-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
              PA
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">Admin</div>
              <div className="text-[10px] text-slate-400">
                {snapshot.storageBackend === "neon_postgres"
                  ? "Neon Postgres"
                  : "Local JSON"}
              </div>
            </div>
          </div>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5 text-emerald-600" />
            Back to Portal
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-6 py-3.5">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold capitalize text-slate-900">
              {section}
            </h1>
            <Link
              href="/"
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 md:hidden"
            >
              Portal
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search candidates, jobs..."
                className="w-48 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 sm:w-60"
              />
            </div>
            <span className="hidden rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 sm:inline-flex">
              This Month
            </span>
            <button
              type="button"
              onClick={() => setSection("settings")}
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {snapshot.notifications.some((n) => !n.read) && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 space-y-5 p-6">
          {section === "dashboard" && (
            <>
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
                {/* Left 2 Columns */}
                <div className="space-y-5 xl:col-span-2">
                  {/* 3 Gradient Hero Cards */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 p-5 text-white shadow-sm">
                      <div className="flex items-center justify-between text-xs font-medium text-indigo-100">
                        <span>Active Jobs</span>
                        <Briefcase className="h-5 w-5 opacity-80" />
                      </div>
                      <div className="mt-2 text-3xl font-bold">
                        {stats.activeJobs}
                      </div>
                      <div className="mt-1 text-[11px] text-indigo-100">
                        {snapshot.jobs.length} total job postings
                      </div>
                    </div>

                    <div className="rounded-2xl bg-gradient-to-br from-purple-500 to-violet-600 p-5 text-white shadow-sm">
                      <div className="flex items-center justify-between text-xs font-medium text-purple-100">
                        <span>New Candidates</span>
                        <Users className="h-5 w-5 opacity-80" />
                      </div>
                      <div className="mt-2 text-3xl font-bold">
                        {stats.totalCandidates}
                      </div>
                      <div className="mt-1 text-[11px] text-purple-100">
                        {snapshot.applications.length} active applications
                      </div>
                    </div>

                    <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-white shadow-sm">
                      <div className="flex items-center justify-between text-xs font-medium text-emerald-100">
                        <span>Total Revenue</span>
                        <BarChart3 className="h-5 w-5 opacity-80" />
                      </div>
                      <div className="mt-2 text-3xl font-bold">
                        {formatCurrency(stats.totalRevenue)}
                      </div>
                      <div className="mt-1 text-[11px] text-emerald-100">
                        Gross volume {formatCurrency(stats.grossVolume)}
                      </div>
                    </div>
                  </div>

                  {/* 3 Mini White Stat Cards */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500">
                          Open Properties
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          +15%
                        </span>
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900">
                        {stats.openProps}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500">
                          Registered Users
                        </span>
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                          +12%
                        </span>
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900">
                        {snapshot.users.length}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500">
                          Transactions
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          +16%
                        </span>
                      </div>
                      <div className="mt-2 text-2xl font-bold text-slate-900">
                        {snapshot.transactions.length}
                      </div>
                    </div>
                  </div>

                  {/* Key Metrics + Job Order Status */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs lg:col-span-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        Key Metrics
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        Track candidate progress over time
                      </p>

                      <div className="mt-4 grid grid-cols-4 gap-2.5 text-white">
                        <div className="rounded-xl bg-blue-500 p-3">
                          <div className="text-[11px] text-blue-100">Open</div>
                          <div className="text-xl font-bold">
                            {stats.activeJobs}
                          </div>
                        </div>
                        <div className="rounded-xl bg-teal-500 p-3">
                          <div className="text-[11px] text-teal-100">
                            Screened
                          </div>
                          <div className="text-xl font-bold">
                            {stats.screened}
                          </div>
                        </div>
                        <div className="rounded-xl bg-indigo-500 p-3">
                          <div className="text-[11px] text-indigo-100">
                            Interview
                          </div>
                          <div className="text-xl font-bold">
                            {stats.interviewing}
                          </div>
                        </div>
                        <div className="rounded-xl bg-purple-600 p-3">
                          <div className="text-[11px] text-purple-100">
                            Hired
                          </div>
                          <div className="text-xl font-bold">{stats.hired}</div>
                        </div>
                      </div>

                      <div className="mt-4 space-y-3 text-xs">
                        <div>
                          <div className="mb-1 flex justify-between text-slate-600">
                            <span>Screening</span>
                            <span className="font-semibold">{stats.screened}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
                              style={{ width: "65%" }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-slate-600">
                            <span>Interviewing</span>
                            <span className="font-semibold">
                              {stats.interviewing}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                              style={{ width: "50%" }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-slate-600">
                            <span>Hired / Placed</span>
                            <span className="font-semibold">{stats.hired}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-gradient-to-r from-indigo-400 to-purple-500"
                              style={{ width: "35%" }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
                      <h2 className="text-sm font-bold text-slate-900">
                        Job Order Status
                      </h2>
                      <p className="mb-3 text-[11px] text-slate-400">
                        Distribution of job orders
                      </p>
                      <DonutChart
                        segments={[
                          {
                            label: "Open",
                            value: stats.activeJobs,
                            color: "#6366f1",
                          },
                          {
                            label: "Fulfilled",
                            value: stats.filledJobs,
                            color: "#14b8a6",
                          },
                          {
                            label: "Closed",
                            value: stats.closedJobs,
                            color: "#f59e0b",
                          },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-5">
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
                    <h2 className="text-sm font-bold text-slate-900">
                      Hiring Pipeline
                    </h2>
                    <p className="mb-3 text-[11px] text-slate-400">
                      Track candidate progress over time
                    </p>
                    <DonutChart
                      segments={[
                        {
                          label: "Open",
                          value: stats.activeJobs,
                          color: "#6366f1",
                        },
                        {
                          label: "Screened",
                          value: stats.screened,
                          color: "#14b8a6",
                        },
                        {
                          label: "Interviewing",
                          value: stats.interviewing,
                          color: "#8b5cf6",
                        },
                        { label: "Hired", value: stats.hired, color: "#f59e0b" },
                      ]}
                    />
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
                    <h2 className="mb-3 text-sm font-bold text-slate-900">
                      Recent Activity
                    </h2>
                    <div className="space-y-3 text-xs">
                      {snapshot.notifications.slice(0, 5).map((n) => (
                        <div
                          key={n.id}
                          className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2 last:border-0 last:pb-0"
                        >
                          <div>
                            <div className="font-semibold text-slate-800">
                              {n.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {n.body}
                            </div>
                          </div>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {formatShortDate(n.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Recent Candidates & Pending Approvals */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
                  <h2 className="mb-3 text-sm font-bold text-slate-900">
                    Recent Candidates
                  </h2>
                  <div className="space-y-2.5">
                    {snapshot.joinerProfiles.map((jp) => (
                      <div
                        key={jp.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {jp.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {jp.headline}
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {jp.availability}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
                  <h2 className="mb-3 text-sm font-bold text-slate-900">
                    Pending Approvals
                  </h2>
                  <div className="space-y-2.5">
                    {snapshot.users
                      .filter((u) => u.status === "pending")
                      .map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between rounded-xl bg-amber-50/70 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {u.name} ({ROLE_META[u.role].label})
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {u.email}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUserStatus(u.id, "verified")}
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white"
                          >
                            Approve
                          </button>
                        </div>
                      ))}
                    {snapshot.users.filter((u) => u.status === "pending")
                      .length === 0 && (
                      <p className="text-xs text-slate-500">
                        All user & broker accounts are verified.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {section === "candidates" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-bold text-slate-900">
                All Candidates / Joiners ({snapshot.joinerProfiles.length})
              </h2>
              <div className="space-y-2.5">
                {snapshot.joinerProfiles
                  .filter(
                    (jp) =>
                      !q ||
                      jp.name.toLowerCase().includes(q) ||
                      jp.headline.toLowerCase().includes(q)
                  )
                  .map((jp) => (
                    <div
                      key={jp.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">
                          {jp.name} — {jp.headline}
                        </div>
                        <div className="text-slate-500">
                          {jp.location} · {jp.skills.join(", ")} · CV:{" "}
                          {jp.cvFileName}
                        </div>
                      </div>
                      <span className="font-bold text-slate-900">
                        {formatCurrency(jp.expectedRate)}/{jp.rateUnit}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {section === "jobs" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-bold text-slate-900">
                All Job Orders ({snapshot.jobs.length})
              </h2>
              <div className="space-y-2.5">
                {snapshot.jobs.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {j.title} ({j.companyName})
                      </div>
                      <div className="text-slate-500">
                        {j.location} · {formatCurrency(j.salaryMin)}–
                        {formatCurrency(j.salaryMax)}/{j.rateUnit}
                      </div>
                    </div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-indigo-700">
                      {j.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "properties" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-bold text-slate-900">
                Properties & Deed Verification ({snapshot.properties.length})
              </h2>
              <div className="space-y-2.5">
                {snapshot.properties.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {p.title} ({p.ownerName})
                      </div>
                      <div className="text-slate-500">
                        {p.location} · {formatCurrency(p.price)} · Doc:{" "}
                        {p.verificationDoc} ({p.verificationStatus})
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleVerifyProp(p.id, "verified")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerifyProp(p.id, "rejected")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-700"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "pipeline" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-bold text-slate-900">
                Brokerage Pipeline ({snapshot.candidateMatches.length} Matches ·{" "}
                {snapshot.propertyInquiries.length} Inquiries)
              </h2>
              <div className="space-y-2.5 text-xs">
                {snapshot.candidateMatches.map((cm) => (
                  <div
                    key={cm.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <strong>{cm.joinerName}</strong> → {cm.requestTitle} (
                    {cm.companyName}) ·{" "}
                    <span className="font-semibold uppercase text-indigo-700">
                      {cm.status}
                    </span>
                  </div>
                ))}
                {snapshot.propertyInquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <strong>{inq.buyerName}</strong> → {inq.propertyTitle} (
                    {formatCurrency(inq.offerPrice)}) ·{" "}
                    <span className="font-semibold uppercase text-emerald-700">
                      {inq.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "reports" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-bold text-slate-900">
                Transactions & Commission Ledger ({snapshot.transactions.length})
              </h2>
              <div className="space-y-2.5 text-xs">
                {snapshot.transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {tx.receiptNumber} · {tx.title}
                      </div>
                      <div className="text-slate-500">
                        {tx.providerName} ↔ {tx.seekerName}
                      </div>
                    </div>
                    <div className="text-right font-bold text-emerald-700">
                      {formatCurrency(tx.commissionAmount)} ({tx.paymentStatus})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "settings" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    User & Broker Account Management
                  </h2>
                  <p className="text-xs text-slate-500">
                    Approve pending brokers/employers or reset demo database.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {resetting ? "Resetting..." : "Reset Demo Data"}
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
                {snapshot.users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {u.name}
                      </span>{" "}
                      · {ROLE_META[u.role].label} ·{" "}
                      <span className="text-slate-500">{u.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="uppercase font-semibold text-slate-600">
                        {u.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUserStatus(u.id, "verified")}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUserStatus(u.id, "suspended")}
                        className="rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-700"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
