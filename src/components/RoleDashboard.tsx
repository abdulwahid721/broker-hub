"use client";

import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileText,
  Heart,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
} from "lucide-react";
import { ROLE_META, formatCurrency } from "@/lib/format";
import type { SafeUser } from "@/lib/auth";
import type { SafeBrokerSnapshot } from "@/lib/store";

type PrimaryTab =
  | "dashboard"
  | "jobs"
  | "properties"
  | "broker_desk"
  | "admin_reports";

interface RoleDashboardProps {
  snapshot: SafeBrokerSnapshot;
  currentUser: SafeUser;
  onNavigate: (tab: PrimaryTab) => void;
  onRefresh: () => Promise<void>;
}

export function RoleDashboard({
  snapshot,
  currentUser,
  onNavigate,
  onRefresh,
}: RoleDashboardProps) {
  const role = currentUser.role;
  const meta = ROLE_META[role];

  const openJobs = snapshot.jobs.filter((j) => j.status === "open");
  const openProps = snapshot.properties.filter((p) => p.status === "available");
  const pendingProps = snapshot.properties.filter(
    (p) => p.verificationStatus === "pending"
  );
  const pendingUsers = snapshot.users.filter((u) => u.status === "pending");
  const scheduledApts = snapshot.appointments.filter(
    (a) => a.status === "scheduled"
  );
  const totalCommission = snapshot.transactions.reduce(
    (s, t) => s + t.commissionAmount,
    0
  );
  const paidCommission = snapshot.transactions.reduce(
    (s, t) => s + t.paidAmount,
    0
  );

  async function quickVerifyProperty(
    propertyId: string,
    verificationStatus: "verified" | "rejected"
  ) {
    await fetch("/api/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "property",
        id: propertyId,
        payload: {
          verificationStatus,
          verificationNotes:
            verificationStatus === "verified"
              ? "Approved from Verifier Dashboard"
              : "Rejected from Verifier Dashboard",
        },
      }),
    });
    await onRefresh();
  }

  async function quickApproveUser(userId: string) {
    await fetch("/api/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status: "verified" }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      {/* Welcome & Role Summary */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
          >
            {meta.label} Dashboard
          </span>
          <h1 className="mt-2 text-xl font-bold text-slate-900">
            Welcome back, {currentUser.name}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">{meta.shortDesc}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(role === "employer" || role === "joiner" || role === "broker") && (
            <button
              type="button"
              onClick={() => onNavigate("jobs")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Briefcase className="h-3.5 w-3.5" />
              Open Jobs Hub
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          {(role === "owner" ||
            role === "buyer" ||
            role === "verifier" ||
            role === "broker") && (
            <button
              type="button"
              onClick={() => onNavigate("properties")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Building2 className="h-3.5 w-3.5" />
              Open Properties Hub
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          {(role === "broker" || role === "admin") && (
            <button
              type="button"
              onClick={() =>
                onNavigate(role === "admin" ? "admin_reports" : "broker_desk")
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {role === "admin" ? "Admin Console" : "Broker Desk & Receipts"}
            </button>
          )}
        </div>
      </section>

      {/* ROLE 1: BROKER DASHBOARD */}
      {role === "broker" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Open Worker Requests"
              value={snapshot.workerRequests.length}
              sub="Employers seeking talent"
              icon={<Sparkles className="h-4 w-4 text-violet-600" />}
            />
            <KpiCard
              label="Property Inquiries"
              value={snapshot.propertyInquiries.length}
              sub="Active buyer/renter leads"
              icon={<Building2 className="h-4 w-4 text-emerald-600" />}
            />
            <KpiCard
              label="Scheduled Meetings"
              value={scheduledApts.length}
              sub="Interviews & property tours"
              icon={<CalendarClock className="h-4 w-4 text-sky-600" />}
            />
            <KpiCard
              label="Commission Earned"
              value={formatCurrency(totalCommission)}
              sub={`${formatCurrency(paidCommission)} collected`}
              icon={<Wallet className="h-4 w-4 text-emerald-700" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Upcoming Interviews & Property Tours
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate("broker_desk")}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Manage All
                </button>
              </div>
              <div className="space-y-2">
                {scheduledApts.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div className="font-semibold text-slate-900">{a.title}</div>
                    <div className="text-slate-500">
                      {a.partyAName} ↔ {a.partyBName} · {a.scheduledAt}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Recent Transactions & Receipts
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate("broker_desk")}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Open Ledger
                </button>
              </div>
              <div className="space-y-2">
                {snapshot.transactions.slice(0, 4).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {tx.title}
                      </div>
                      <div className="text-slate-500">
                        {tx.receiptNumber} · {tx.providerName} ↔ {tx.seekerName}
                      </div>
                    </div>
                    <div className="text-right font-bold text-emerald-700">
                      {formatCurrency(tx.commissionAmount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ROLE 2: EMPLOYER DASHBOARD */}
      {role === "employer" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Open Job Ads"
              value={openJobs.length}
              sub="Active hiring roles"
              icon={<Briefcase className="h-4 w-4 text-indigo-600" />}
            />
            <KpiCard
              label="Worker Requests"
              value={snapshot.workerRequests.length}
              sub="Sent to broker desk"
              icon={<Sparkles className="h-4 w-4 text-violet-600" />}
            />
            <KpiCard
              label="Broker Matches"
              value={snapshot.candidateMatches.length}
              sub="Recommended joiners"
              icon={<UserCheck className="h-4 w-4 text-sky-600" />}
            />
            <KpiCard
              label="Job Applications"
              value={snapshot.applications.length}
              sub="Direct joiner applications"
              icon={<FileText className="h-4 w-4 text-emerald-600" />}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Broker-Recommended Candidates for Review
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("jobs")}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Review in Jobs Hub
              </button>
            </div>
            <div className="space-y-2">
              {snapshot.candidateMatches.map((cm) => (
                <div
                  key={cm.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {cm.joinerName} — {cm.matchScore}% Match
                    </div>
                    <div className="text-slate-500">
                      For {cm.requestTitle} · {formatCurrency(cm.proposedRate)}/
                      {cm.rateUnit}
                    </div>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-indigo-700">
                    {cm.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ROLE 3: JOINER DASHBOARD */}
      {role === "joiner" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Available Jobs"
              value={openJobs.length}
              sub="Open positions to apply"
              icon={<Briefcase className="h-4 w-4 text-indigo-600" />}
            />
            <KpiCard
              label="My Applications"
              value={snapshot.applications.length}
              sub="Tracked in pipeline"
              icon={<FileText className="h-4 w-4 text-sky-600" />}
            />
            <KpiCard
              label="Interviews"
              value={
                scheduledApts.filter((a) => a.kind === "interview").length
              }
              sub="Upcoming interviews"
              icon={<CalendarClock className="h-4 w-4 text-violet-600" />}
            />
            <KpiCard
              label="CV Profiles Active"
              value={snapshot.joinerProfiles.length}
              sub="Visible to brokers"
              icon={<UserCheck className="h-4 w-4 text-emerald-600" />}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Application Status Tracker
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("jobs")}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Browse More Jobs
              </button>
            </div>
            <div className="space-y-2">
              {snapshot.applications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {app.jobTitle} ({app.companyName})
                    </div>
                    <div className="text-slate-500">{app.coverNote}</div>
                  </div>
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-sky-700">
                    {app.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ROLE 4: PROPERTY OWNER DASHBOARD */}
      {role === "owner" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Total Properties"
              value={snapshot.properties.length}
              sub="Registered in portfolio"
              icon={<Building2 className="h-4 w-4 text-emerald-600" />}
            />
            <KpiCard
              label="Available Now"
              value={openProps.length}
              sub="Verified & live"
              icon={<CheckCircle2 className="h-4 w-4 text-emerald-700" />}
            />
            <KpiCard
              label="Pending Verification"
              value={pendingProps.length}
              sub="Awaiting deed check"
              icon={<ShieldCheck className="h-4 w-4 text-amber-600" />}
            />
            <KpiCard
              label="Buyer / Renter Inquiries"
              value={snapshot.propertyInquiries.length}
              sub="Active leads"
              icon={<UserCheck className="h-4 w-4 text-sky-600" />}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Incoming Property Inquiries
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("properties")}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Manage Properties
              </button>
            </div>
            <div className="space-y-2">
              {snapshot.propertyInquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {inq.buyerName} → {inq.propertyTitle}
                    </div>
                    <div className="text-slate-500">
                      Offer {formatCurrency(inq.offerPrice)} · {inq.message}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-emerald-700">
                    {inq.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ROLE 5: BUYER / RENTER DASHBOARD */}
      {role === "buyer" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Available Properties"
              value={openProps.length}
              sub="Verified for sale or rent"
              icon={<Building2 className="h-4 w-4 text-emerald-600" />}
            />
            <KpiCard
              label="Saved Favorites"
              value={(snapshot.favorites[currentUser.id] || []).length}
              sub="Bookmarked listings"
              icon={<Heart className="h-4 w-4 text-rose-500" />}
            />
            <KpiCard
              label="My Inquiries"
              value={snapshot.propertyInquiries.length}
              sub="Sent to brokers"
              icon={<FileText className="h-4 w-4 text-sky-600" />}
            />
            <KpiCard
              label="Scheduled Tours"
              value={
                scheduledApts.filter((a) => a.kind === "property_visit").length
              }
              sub="Upcoming property visits"
              icon={<CalendarClock className="h-4 w-4 text-violet-600" />}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Featured Available Properties
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("properties")}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Open Map & Filters
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {openProps.slice(0, 2).map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <div className="font-semibold text-slate-900">{p.title}</div>
                  <div className="text-slate-500">
                    {p.location} · {formatCurrency(p.price)}
                    {p.priceUnit !== "total" ? `/${p.priceUnit}` : ""}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ROLE 6: PROPERTY VERIFIER DASHBOARD */}
      {role === "verifier" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <KpiCard
              label="Pending Verification"
              value={pendingProps.length}
              sub="Deeds awaiting review"
              icon={<ShieldCheck className="h-4 w-4 text-amber-600" />}
            />
            <KpiCard
              label="Verified Properties"
              value={
                snapshot.properties.filter(
                  (p) => p.verificationStatus === "verified"
                ).length
              }
              sub="Approved listings"
              icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
            />
            <KpiCard
              label="Flagged / Reported"
              value={
                snapshot.properties.filter((p) => p.reportedCount > 0).length
              }
              sub="Requires inspection"
              icon={<Building2 className="h-4 w-4 text-rose-600" />}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Pending Property Deed Queue
            </h2>
            {pendingProps.length === 0 ? (
              <p className="text-xs text-slate-500">
                All submitted properties have been verified.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pendingProps.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {p.title}
                      </div>
                      <div className="text-slate-600">
                        Owner: {p.ownerName} · Doc:{" "}
                        <span className="font-mono">{p.verificationDoc}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => quickVerifyProperty(p.id, "verified")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        Approve Deed
                      </button>
                      <button
                        type="button"
                        onClick={() => quickVerifyProperty(p.id, "rejected")}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 font-semibold text-rose-700"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ROLE 7: ADMINISTRATOR DASHBOARD */}
      {role === "admin" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Total Users"
              value={snapshot.users.length}
              sub={`${pendingUsers.length} pending approval`}
              icon={<UserCheck className="h-4 w-4 text-indigo-600" />}
            />
            <KpiCard
              label="Open Jobs / Total"
              value={`${openJobs.length} / ${snapshot.jobs.length}`}
              sub="Recruitment marketplace"
              icon={<Briefcase className="h-4 w-4 text-sky-600" />}
            />
            <KpiCard
              label="Avail. Properties / Total"
              value={`${openProps.length} / ${snapshot.properties.length}`}
              sub="Real estate marketplace"
              icon={<Building2 className="h-4 w-4 text-emerald-600" />}
            />
            <KpiCard
              label="Platform Commissions"
              value={formatCurrency(totalCommission)}
              sub={`${formatCurrency(paidCommission)} collected`}
              icon={<Wallet className="h-4 w-4 text-emerald-700" />}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Pending User & Broker Approvals ({pendingUsers.length})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("admin_reports")}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Full Admin Console
              </button>
            </div>
            {pendingUsers.length === 0 ? (
              <p className="text-xs text-slate-500">
                No pending user or broker approvals.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {u.name} ({ROLE_META[u.role].label})
                      </div>
                      <div className="text-slate-500">
                        {u.email} · {u.location}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => quickApproveUser(u.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold text-slate-900">{value}</div>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </div>
  );
}
