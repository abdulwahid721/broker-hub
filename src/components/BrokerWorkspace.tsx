"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Handshake,
  LayoutDashboard,
  LogIn,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import { ROLE_META } from "@/lib/format";
import type { SafeUser } from "@/lib/auth";
import type { SafeBrokerSnapshot } from "@/lib/store";
import type { UserRole } from "@/lib/types";
import { AuthModal } from "./AuthModal";
import { JobsHub } from "./JobsHub";
import { PropertiesHub } from "./PropertiesHub";
import { OperationsHub } from "./OperationsHub";
import { RoleDashboard } from "./RoleDashboard";

interface BrokerWorkspaceProps {
  initialSnapshot: SafeBrokerSnapshot;
}

type PrimaryTab =
  | "dashboard"
  | "jobs"
  | "properties"
  | "broker_desk"
  | "admin_reports";

export function BrokerWorkspace({ initialSnapshot }: BrokerWorkspaceProps) {
  const [snapshot, setSnapshot] = useState<SafeBrokerSnapshot>(initialSnapshot);
  const [currentUser, setCurrentUser] = useState<SafeUser>(
    initialSnapshot.users.find((u) => u.role === "broker") ||
      initialSnapshot.users[0]
  );
  const [activeTab, setActiveTab] = useState<PrimaryTab>("dashboard");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  async function refreshSnapshot() {
    const res = await fetch("/api/broker", { cache: "no-store" });
    if (res.ok) {
      const next = (await res.json()) as SafeBrokerSnapshot;
      setSnapshot(next);
      const updatedCurrent = next.users.find((u) => u.id === currentUser.id);
      if (updatedCurrent) {
        setCurrentUser(updatedCurrent);
      }
    }
  }

  async function handleResetDemo() {
    const res = await fetch("/api/broker", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    if (res.ok) {
      const next = (await res.json()) as SafeBrokerSnapshot;
      setSnapshot(next);
      setCurrentUser(
        next.users.find((u) => u.role === currentUser.role) || next.users[0]
      );
    }
  }

  function handleQuickSwitchRole(role: UserRole) {
    const match =
      snapshot.users.find((u) => u.role === role) || snapshot.users[0];
    setCurrentUser(match);
    setActiveTab("dashboard");
  }

  const relevantNotifications = useMemo(() => {
    return snapshot.notifications.filter(
      (n) => n.targetRole === "all" || n.targetRole === currentUser.role
    );
  }, [snapshot.notifications, currentUser.role]);

  const unreadCount = relevantNotifications.filter((n) => !n.read).length;

  async function handleMarkNotificationsRead() {
    await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "notifications_read",
        payload: { role: currentUser.role },
      }),
    });
    await refreshSnapshot();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Handshake className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight text-slate-900">
                    NexusBroker
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                    Jobs & Real Estate
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      snapshot.storageBackend === "neon_postgres"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {snapshot.storageBackend === "neon_postgres"
                      ? "DB: Neon Postgres"
                      : "DB: Local JSON"}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Employer ↔ Broker ↔ Joiner · Owner ↔ Broker ↔ Buyer/Renter
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
              >
                Account
              </button>
            </div>
          </div>

          {/* Actor Switcher & Account Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(Object.keys(ROLE_META) as UserRole[]).map((role) => {
                const selected = currentUser.role === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleQuickSwitchRole(role)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      selected
                        ? "bg-slate-900 text-white shadow-xs"
                        : "text-slate-600 hover:bg-white hover:text-slate-900"
                    }`}
                    title={ROLE_META[role].shortDesc}
                  >
                    {ROLE_META[role].label}
                  </button>
                );
              })}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((s) => !s)}
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl z-50">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      Notifications ({relevantNotifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleMarkNotificationsRead}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {relevantNotifications.length === 0 ? (
                      <p className="text-xs text-slate-500">No notifications.</p>
                    ) : (
                      relevantNotifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.read
                              ? "border-slate-100 bg-slate-50 text-slate-500"
                              : "border-indigo-200 bg-indigo-50/60 text-slate-900"
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="mt-0.5 text-[11px]">{n.body}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 lg:inline-flex"
            >
              <LogIn className="h-3.5 w-3.5" />
              Login / Register
            </button>
            <a
              href="/admin"
              className="hidden items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 lg:inline-flex"
            >
              Admin Portal
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Active Actor Banner */}
        <section className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              <UserCircle2 className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {currentUser.name}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    ROLE_META[currentUser.role].badgeClass
                  }`}
                >
                  {ROLE_META[currentUser.role].label}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    currentUser.status === "verified"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {currentUser.status}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {ROLE_META[currentUser.role].shortDesc}
              </p>
            </div>
          </div>

          {/* Primary Module Tabs */}
          <nav className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("dashboard")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "dashboard"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              My Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("jobs")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "jobs"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              Jobs & Recruitment
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("properties")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "properties"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Properties & Rentals
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("broker_desk")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "broker_desk"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Broker Desk & Receipts
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("admin_reports")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "admin_reports"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Admin & Reports
            </button>
          </nav>
        </section>

        {activeTab === "dashboard" && (
          <RoleDashboard
            snapshot={snapshot}
            currentUser={currentUser}
            onNavigate={setActiveTab}
            onRefresh={refreshSnapshot}
          />
        )}

        {activeTab === "jobs" && (
          <JobsHub
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
          />
        )}

        {activeTab === "properties" && (
          <PropertiesHub
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
          />
        )}

        {(activeTab === "broker_desk" || activeTab === "admin_reports") && (
          <OperationsHub
            mode={activeTab}
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>

      {showAuthModal && (
        <AuthModal
          users={snapshot.users}
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={async (user) => {
            await refreshSnapshot();
            setCurrentUser(user);
          }}
        />
      )}
    </div>
  );
}
