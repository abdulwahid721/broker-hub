"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  MessageSquare,
  Receipt,
  RefreshCw,
  Send,
  ShieldAlert,
  Star,
  UserCheck,
  XCircle,
} from "lucide-react";
import { ROLE_META, formatCurrency, formatShortDate } from "@/lib/format";
import type { SafeUser } from "@/lib/auth";
import type { SafeBrokerSnapshot } from "@/lib/store";
import type { AccountStatus, Appointment, BrokerTransaction } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";

interface OperationsHubProps {
  mode: "broker_desk" | "admin_reports";
  snapshot: SafeBrokerSnapshot;
  currentUser: SafeUser;
  onRefresh: () => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function OperationsHub({
  mode,
  snapshot,
  currentUser,
  onRefresh,
  onResetDemo,
}: OperationsHubProps) {
  const [selectedTx, setSelectedTx] = useState<BrokerTransaction | null>(null);

  // Appointment form
  const [aptKind, setAptKind] = useState<Appointment["kind"]>("property_visit");
  const [aptTitle, setAptTitle] = useState("");
  const [aptPartyA, setAptPartyA] = useState("Crestview Properties");
  const [aptPartyB, setAptPartyB] = useState("Liam Patel");
  const [aptDate, setAptDate] = useState("2026-12-10T14:00");
  const [aptLocation, setAptLocation] = useState("Austin, TX / Meet Link");
  const [aptNotes, setAptNotes] = useState("");

  // Message form
  const [recipientLabel, setRecipientLabel] = useState("All Parties");
  const [msgText, setMsgText] = useState("");

  // Review form
  const [revTarget, setRevTarget] = useState("Gabby Maddox");
  const [revRating, setRevRating] = useState("5");
  const [revComment, setRevComment] = useState("");

  // Manual transaction form
  const [txMarket, setTxMarket] = useState<"jobs" | "properties">("properties");
  const [txTitle, setTxTitle] = useState("");
  const [txProvider, setTxProvider] = useState("");
  const [txSeeker, setTxSeeker] = useState("");
  const [txGross, setTxGross] = useState("30000");
  const [txFee, setTxFee] = useState("8");
  const [txSummary, setTxSummary] = useState("");

  const [busy, setBusy] = useState(false);

  const reportStats = useMemo(() => {
    const usersByRole = {
      employers: snapshot.users.filter((u) => u.role === "employer").length,
      joiners: snapshot.users.filter((u) => u.role === "joiner").length,
      brokers: snapshot.users.filter((u) => u.role === "broker").length,
      owners: snapshot.users.filter((u) => u.role === "owner").length,
      buyers: snapshot.users.filter((u) => u.role === "buyer").length,
    };
    const availableProps = snapshot.properties.filter(
      (p) => p.status === "available"
    ).length;
    const closedProps = snapshot.properties.filter(
      (p) => p.status === "sold" || p.status === "rented"
    ).length;
    const openJobs = snapshot.jobs.filter((j) => j.status === "open").length;
    const filledJobs = snapshot.jobs.filter((j) => j.status === "filled").length;
    const totalCommission = snapshot.transactions.reduce(
      (s, t) => s + t.commissionAmount,
      0
    );
    const paidCommission = snapshot.transactions.reduce(
      (s, t) => s + t.paidAmount,
      0
    );
    return {
      usersByRole,
      availableProps,
      closedProps,
      openJobs,
      filledJobs,
      totalCommission,
      paidCommission,
    };
  }, [snapshot]);

  async function handleScheduleAppointment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "appointment",
          payload: {
            kind: aptKind,
            referenceId: "scheduled",
            title: aptTitle,
            brokerId: currentUser.id,
            brokerName: currentUser.name,
            partyAName: aptPartyA,
            partyBName: aptPartyB,
            scheduledAt: aptDate,
            locationOrLink: aptLocation,
            notes: aptNotes,
          },
        }),
      });
      setAptTitle("");
      setAptNotes("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAppointmentStatus(
    aptId: string,
    status: Appointment["status"]
  ) {
    await fetch("/api/operations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "appointment",
        id: aptId,
        payload: { status },
      }),
    });
    await onRefresh();
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!msgText.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "message",
          payload: {
            channelKey: "general",
            senderId: currentUser.id,
            senderName: currentUser.name,
            senderRole: currentUser.role,
            recipientLabel,
            text: msgText,
          },
        }),
      });
      setMsgText("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddReview(e: React.FormEvent) {
    e.preventDefault();
    if (!revComment.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "review",
          payload: {
            targetName: revTarget,
            targetRole: "broker",
            authorName: currentUser.name,
            rating: Number(revRating),
            comment: revComment,
          },
        }),
      });
      setRevComment("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordTransaction(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "transaction",
          payload: {
            market: txMarket,
            referenceId: "manual",
            title: txTitle,
            brokerId: currentUser.id,
            brokerName: currentUser.name,
            providerName: txProvider,
            seekerName: txSeeker,
            grossAmount: Number(txGross),
            feePercent: Number(txFee),
            paidAmount: 0,
            paymentStatus: "unpaid",
            status: "active",
            agreementSummary: txSummary,
          },
        }),
      });
      setTxTitle("");
      setTxProvider("");
      setTxSeeker("");
      setTxSummary("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUserStatus(userId: string, status: AccountStatus) {
    await fetch("/api/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status }),
    });
    await onRefresh();
  }

  if (mode === "broker_desk") {
    return (
      <div className="space-y-6">
        {/* Appointments & Messaging */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Appointments */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CalendarClock className="h-4 w-4 text-violet-700" />
              Interviews & Property Visit Scheduling ({snapshot.appointments.length})
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {snapshot.appointments.map((apt) => (
                <div
                  key={apt.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-800">
                      {apt.kind === "interview" ? "Interview" : "Property Visit"} ·{" "}
                      {apt.status}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {apt.scheduledAt}
                    </span>
                  </div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {apt.title}
                  </div>
                  <div className="text-slate-600">
                    {apt.partyAName} ↔ {apt.partyBName} · {apt.locationOrLink}
                  </div>
                  {apt.status === "scheduled" && (
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleAppointmentStatus(apt.id, "completed")
                        }
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAppointmentStatus(apt.id, "cancelled")
                        }
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleScheduleAppointment}
              className="space-y-2 border-t border-slate-100 pt-3 text-xs"
            >
              <div className="font-semibold text-slate-800">
                Schedule New Interview or Visit
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={aptKind}
                  onChange={(e) =>
                    setAptKind(e.target.value as Appointment["kind"])
                  }
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5"
                >
                  <option value="property_visit">Property Visit</option>
                  <option value="interview">Job Interview</option>
                </select>
                <input
                  type="datetime-local"
                  value={aptDate}
                  onChange={(e) => setAptDate(e.target.value)}
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  required
                  value={aptTitle}
                  onChange={(e) => setAptTitle(e.target.value)}
                  placeholder="Title (e.g. Loft Tour)"
                  className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  required
                  value={aptPartyA}
                  onChange={(e) => setAptPartyA(e.target.value)}
                  placeholder="Employer / Owner"
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  required
                  value={aptPartyB}
                  onChange={(e) => setAptPartyB(e.target.value)}
                  placeholder="Joiner / Buyer"
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5"
                />
              </div>
              <input
                value={aptLocation}
                onChange={(e) => setAptLocation(e.target.value)}
                placeholder="Address or Video Link"
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Schedule Appointment
              </button>
            </form>
          </section>

          {/* Messaging & Reviews */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-sky-600" />
              In-App Communication Hub ({snapshot.messages.length})
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {snapshot.messages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {m.senderName}{" "}
                      <span className="font-normal text-slate-500">
                        ({ROLE_META[m.senderRole].label}) → {m.recipientLabel}
                      </span>
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatShortDate(m.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{m.text}</p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="space-y-2 border-t border-slate-100 pt-3 text-xs"
            >
              <input
                value={recipientLabel}
                onChange={(e) => setRecipientLabel(e.target.value)}
                placeholder="Recipient (e.g. Gabby Maddox, Northstar Labs)"
                className="w-full rounded-xl border border-slate-200 px-3 py-1.5"
              />
              <div className="flex gap-2">
                <input
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={`Send message as ${currentUser.name}...`}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-1.5 font-semibold text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>
            </form>

            {/* Reviews */}
            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Star className="h-3.5 w-3.5 text-amber-500" />
                Broker Ratings & Feedback ({snapshot.reviews.length})
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto mb-2">
                {snapshot.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-lg bg-amber-50/50 px-3 py-2 text-[11px]"
                  >
                    <strong>{rev.targetName}</strong> · {"★".repeat(rev.rating)}{" "}
                    <span className="text-slate-600">— {rev.comment}</span>{" "}
                    <span className="text-slate-400">({rev.authorName})</span>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddReview} className="flex flex-wrap gap-1.5 text-xs">
                <input
                  value={revTarget}
                  onChange={(e) => setRevTarget(e.target.value)}
                  placeholder="Broker name"
                  className="w-28 rounded-lg border border-slate-200 px-2 py-1"
                />
                <select
                  value={revRating}
                  onChange={(e) => setRevRating(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1"
                >
                  <option value="5">5 ★</option>
                  <option value="4">4 ★</option>
                  <option value="3">3 ★</option>
                  <option value="2">2 ★</option>
                  <option value="1">1 ★</option>
                </select>
                <input
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Leave feedback..."
                  className="flex-1 rounded-lg border border-slate-200 px-2 py-1"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white"
                >
                  Rate
                </button>
              </form>
            </div>
          </section>
        </div>

        {/* Transactions, Commissions & Receipts */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Receipt className="h-4 w-4 text-emerald-700" />
              Transactions, Commissions & Payment Receipts (
              {snapshot.transactions.length})
            </div>
            <div className="text-xs text-slate-600">
              Total Commission:{" "}
              <strong className="text-emerald-700">
                {formatCurrency(reportStats.totalCommission)}
              </strong>{" "}
              · Collected:{" "}
              <strong className="text-slate-900">
                {formatCurrency(reportStats.paidCommission)}
              </strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-3 py-2.5">Receipt #</th>
                  <th className="px-3 py-2.5">Transaction</th>
                  <th className="px-3 py-2.5">Parties</th>
                  <th className="px-3 py-2.5">Gross</th>
                  <th className="px-3 py-2.5">Commission</th>
                  <th className="px-3 py-2.5">Payment</th>
                  <th className="px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snapshot.transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold">
                      {tx.receiptNumber}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {tx.title}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {tx.providerName} ↔ {tx.seekerName}
                    </td>
                    <td className="px-3 py-2.5 font-medium">
                      {formatCurrency(tx.grossAmount)}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-emerald-700">
                      {formatCurrency(tx.commissionAmount)} ({tx.feePercent}%)
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          tx.paymentStatus === "paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : tx.paymentStatus === "partial"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {tx.paymentStatus} ({formatCurrency(tx.paidAmount)})
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        Receipt / Pay
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(currentUser.role === "broker" || currentUser.role === "admin") && (
            <form
              onSubmit={handleRecordTransaction}
              className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-6"
            >
              <div className="sm:col-span-6 font-semibold text-slate-800">
                Record New Agreement & Commission Manually
              </div>
              <select
                value={txMarket}
                onChange={(e) =>
                  setTxMarket(e.target.value as "jobs" | "properties")
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              >
                <option value="properties">Property Sale/Lease</option>
                <option value="jobs">Employment Placement</option>
              </select>
              <input
                required
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder="Agreement Title"
                className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              />
              <input
                required
                value={txProvider}
                onChange={(e) => setTxProvider(e.target.value)}
                placeholder="Employer / Owner"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              />
              <input
                required
                value={txSeeker}
                onChange={(e) => setTxSeeker(e.target.value)}
                placeholder="Joiner / Buyer"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              />
              <div className="flex gap-1.5">
                <input
                  type="number"
                  required
                  value={txGross}
                  onChange={(e) => setTxGross(e.target.value)}
                  placeholder="Gross $"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                />
                <input
                  type="number"
                  required
                  value={txFee}
                  onChange={(e) => setTxFee(e.target.value)}
                  placeholder="%"
                  className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                />
              </div>
              <input
                required
                value={txSummary}
                onChange={(e) => setTxSummary(e.target.value)}
                placeholder="Agreement terms summary..."
                className="sm:col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white"
              >
                Issue Receipt
              </button>
            </form>
          )}
        </section>

        {selectedTx && (
          <ReceiptModal
            transaction={selectedTx}
            canRecordPayment={
              currentUser.role === "broker" || currentUser.role === "admin"
            }
            onClose={() => setSelectedTx(null)}
            onUpdated={async (updated) => {
              setSelectedTx(updated);
              await onRefresh();
            }}
          />
        )}
      </div>
    );
  }

  // ADMIN & REPORTS VIEW
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BarChart3 className="h-5 w-5 text-slate-700" />
            Platform Reports, Analytics & Administration
          </h2>
          <p className="text-xs text-slate-500">
            System-wide user/broker counts, placement & property metrics, and
            account verification controls.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reset Demo Data
        </button>
      </div>

      {/* Analytics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {[
          { label: "Total Users", value: snapshot.users.length },
          { label: "Employers", value: reportStats.usersByRole.employers },
          { label: "Joiners", value: reportStats.usersByRole.joiners },
          { label: "Brokers", value: reportStats.usersByRole.brokers },
          { label: "Owners / Buyers", value: reportStats.usersByRole.owners + reportStats.usersByRole.buyers },
          { label: "Open / Filled Jobs", value: `${reportStats.openJobs} / ${reportStats.filledJobs}` },
          { label: "Avail. Properties", value: reportStats.availableProps },
          { label: "Sold / Rented", value: reportStats.closedProps },
          { label: "Worker Requests", value: snapshot.workerRequests.length },
          { label: "Transactions", value: snapshot.transactions.length },
          { label: "Total Commission", value: formatCurrency(reportStats.totalCommission) },
          { label: "Paid Commission", value: formatCurrency(reportStats.paidCommission) },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div className="text-[11px] font-medium text-slate-500">
              {stat.label}
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* User & Broker Verification Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <UserCheck className="h-4 w-4 text-indigo-600" />
          User, Employer & Broker Verification Console
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Email</th>
                <th className="px-3 py-2.5">Location</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {u.name}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        ROLE_META[u.role].badgeClass
                      }`}
                    >
                      {ROLE_META[u.role].label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{u.email}</td>
                  <td className="px-3 py-2.5 text-slate-600">{u.location}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        u.status === "verified"
                          ? "bg-emerald-50 text-emerald-700"
                          : u.status === "pending"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    {currentUser.role === "admin" ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUserStatus(u.id, "verified")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUserStatus(u.id, "suspended")}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700"
                        >
                          <XCircle className="h-3 w-3" />
                          Suspend
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Admin only
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Reported Listings Moderation */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShieldAlert className="h-4 w-4 text-rose-600" />
          Reported Properties & Complaints Monitor
        </h3>
        {snapshot.properties.filter((p) => p.reportedCount > 0).length === 0 ? (
          <p className="text-xs text-slate-500">
            No properties currently flagged by users.
          </p>
        ) : (
          <div className="space-y-2">
            {snapshot.properties
              .filter((p) => p.reportedCount > 0)
              .map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs"
                >
                  <div>
                    <strong>{p.title}</strong> ({p.ownerName}) —{" "}
                    <span className="font-semibold text-rose-700">
                      {p.reportedCount} report(s)
                    </span>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
