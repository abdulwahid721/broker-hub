"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, LogOut, ShieldAlert, UserCircle2 } from "lucide-react";
import { ROLE_META } from "@/lib/format";
import { clearSessionUser, getSessionUser } from "@/lib/session";
import type { SafeUser } from "@/lib/auth";
import type { SafeBrokerSnapshot } from "@/lib/store";
import type { UserRole } from "@/lib/types";
import { JobsHub } from "./JobsHub";
import { PropertiesHub } from "./PropertiesHub";
import { OperationsHub } from "./OperationsHub";

interface RolePortalClientProps {
  expectedRole: Exclude<UserRole, "admin">;
  initialSnapshot: SafeBrokerSnapshot;
}

export function RolePortalClient({
  expectedRole,
  initialSnapshot,
}: RolePortalClientProps) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<SafeBrokerSnapshot>(initialSnapshot);
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(() => {
    const stored = getSessionUser();
    if (stored && stored.role === expectedRole && stored.status === "verified") {
      return stored;
    }
    return null;
  });
  const [brokerView, setBrokerView] = useState<"desk" | "jobs" | "properties">(
    "desk"
  );
  const [showNotifs, setShowNotifs] = useState(false);

  async function refreshSnapshot() {
    const res = await fetch("/api/broker", { cache: "no-store" });
    if (res.ok) {
      setSnapshot((await res.json()) as SafeBrokerSnapshot);
    }
  }

  function handleLogout() {
    clearSessionUser();
    router.push("/");
  }

  if (!currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            {ROLE_META[expectedRole].label} Access Required
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Please sign in with a verified{" "}
            <strong>{ROLE_META[expectedRole].label}</strong> account to open
            this dashboard.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Go to Login / Register
          </Link>
        </div>
      </div>
    );
  }

  const notifications = snapshot.notifications.filter(
    (n) => n.targetRole === "all" || n.targetRole === expectedRole
  );
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#f4f6fb] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-6 py-3.5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <UserCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {currentUser.name}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ROLE_META[expectedRole].badgeClass}`}
                >
                  {ROLE_META[expectedRole].label} Dashboard
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {ROLE_META[expectedRole].shortDesc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {expectedRole === "broker" && (
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setBrokerView("desk")}
                  className={`rounded-lg px-3 py-1.5 ${
                    brokerView === "desk"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Broker Desk
                </button>
                <button
                  type="button"
                  onClick={() => setBrokerView("jobs")}
                  className={`rounded-lg px-3 py-1.5 ${
                    brokerView === "jobs"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Jobs
                </button>
                <button
                  type="button"
                  onClick={() => setBrokerView("properties")}
                  className={`rounded-lg px-3 py-1.5 ${
                    brokerView === "properties"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Properties
                </button>
              </div>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((s) => !s)}
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-40">
                  <div className="mb-2 text-xs font-bold text-slate-900">
                    Notifications ({notifications.length})
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto text-xs">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-lg bg-slate-50 p-2 text-slate-700"
                      >
                        <div className="font-semibold">{n.title}</div>
                        <div className="text-[11px] text-slate-500">{n.body}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-6">
        {(expectedRole === "employer" || expectedRole === "joiner") && (
          <JobsHub
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
          />
        )}

        {(expectedRole === "owner" ||
          expectedRole === "buyer" ||
          expectedRole === "verifier") && (
          <PropertiesHub
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
          />
        )}

        {expectedRole === "broker" && brokerView === "desk" && (
          <OperationsHub
            mode="broker_desk"
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
            onResetDemo={refreshSnapshot}
          />
        )}
        {expectedRole === "broker" && brokerView === "jobs" && (
          <JobsHub
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
          />
        )}
        {expectedRole === "broker" && brokerView === "properties" && (
          <PropertiesHub
            snapshot={snapshot}
            currentUser={currentUser}
            onRefresh={refreshSnapshot}
          />
        )}
      </main>
    </div>
  );
}
