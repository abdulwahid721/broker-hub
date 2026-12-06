"use client";

import { useState } from "react";
import {
  X,
  Send,
  CheckCircle2,
  XCircle,
  ArrowRight,
  MessageSquare,
} from "lucide-react";
import {
  DEAL_STATUS_META,
  ROLE_CONFIG,
  formatCurrency,
  formatRate,
  formatShortDate,
} from "@/lib/format";
import type { Deal, DealStatus, UserRole } from "@/lib/types";

interface DealDrawerProps {
  deal: Deal;
  activeRole: UserRole;
  activePartyName: string;
  onClose: () => void;
  onUpdated: (deal: Deal) => void;
}

const PIPELINE_STEPS: DealStatus[] = [
  "pending",
  "reviewing",
  "negotiating",
  "approved",
];

export function DealDrawer({
  deal,
  activeRole,
  activePartyName,
  onClose,
  onUpdated,
}: DealDrawerProps) {
  const [messageText, setMessageText] = useState("");
  const [counterRate, setCounterRate] = useState(String(deal.proposedRate));
  const [counterTerm, setCounterTerm] = useState(String(deal.termCount));
  const [busy, setBusy] = useState(false);

  const statusMeta = DEAL_STATUS_META[deal.status];

  async function patchDeal(payload: {
    status?: DealStatus;
    proposedRate?: number;
    termCount?: number;
  }) {
    setBusy(true);
    try {
      const res = await fetch(`/api/deals/${deal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated(data.deal);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!messageText.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/deals/${deal.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName: activePartyName,
          senderRole: activeRole,
          text: messageText,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onUpdated(data.deal);
        setMessageText("");
      }
    } finally {
      setBusy(false);
    }
  }

  const nextStage: Record<DealStatus, DealStatus | null> = {
    pending: "reviewing",
    reviewing: "negotiating",
    negotiating: "approved",
    approved: null,
    declined: null,
  };

  const upcoming = nextStage[deal.status];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.pillClass}`}
              >
                {statusMeta.label}
              </span>
              <span className="text-xs text-slate-400">#{deal.id}</span>
            </div>
            <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
              {deal.listingTitle}
            </h2>
            <p className="text-xs text-slate-500">
              {deal.market === "jobs" ? "Employer" : "Owner"}:{" "}
              <strong className="text-slate-800">{deal.providerName}</strong> ↔{" "}
              {deal.market === "jobs" ? "Joiner" : "Renter"}:{" "}
              <strong className="text-slate-800">{deal.seekerName}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Progress Stepper */}
          <div className="grid grid-cols-4 gap-2">
            {PIPELINE_STEPS.map((step, idx) => {
              const active =
                deal.status !== "declined" && statusMeta.stepIndex >= idx;
              return (
                <div
                  key={step}
                  className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-medium ${
                    active
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                  }`}
                >
                  {DEAL_STATUS_META[step].label}
                </div>
              );
            })}
          </div>

          {/* Financials */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
            <div>
              <div className="text-[11px] text-slate-500">Agreed Rate</div>
              <div className="text-sm font-semibold text-slate-900">
                {formatRate(deal.proposedRate, deal.rateUnit)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Term</div>
              <div className="text-sm font-semibold text-slate-900">
                {deal.termCount} {deal.rateUnit}(s)
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Gross Value</div>
              <div className="text-sm font-semibold text-slate-900">
                {formatCurrency(deal.grossValue)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">
                Commission ({deal.brokerFeePercent}%)
              </div>
              <div className="text-sm font-bold text-emerald-700">
                {formatCurrency(deal.brokerCommission)}
              </div>
            </div>
          </div>

          {/* Update Terms */}
          {deal.status !== "approved" && deal.status !== "declined" && (
            <div className="rounded-2xl border border-slate-200 p-4">
              <div className="mb-2.5 text-xs font-semibold text-slate-800">
                Counter-Offer / Update Terms
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[120px]">
                  <label className="mb-1 block text-[11px] text-slate-500">
                    Rate (USD/{deal.rateUnit})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={counterRate}
                    onChange={(e) => setCounterRate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div className="w-28">
                  <label className="mb-1 block text-[11px] text-slate-500">
                    Term ({deal.rateUnit}s)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={counterTerm}
                    onChange={(e) => setCounterTerm(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    patchDeal({
                      proposedRate: Number(counterRate),
                      termCount: Number(counterTerm),
                      status: "negotiating",
                    })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  Apply Terms
                </button>
              </div>
            </div>
          )}

          {/* Stage Actions */}
          {deal.status !== "approved" && deal.status !== "declined" && (
            <div className="flex flex-wrap gap-2">
              {upcoming && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => patchDeal({ status: upcoming })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  Move to {DEAL_STATUS_META[upcoming].label}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
              {deal.status !== "negotiating" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => patchDeal({ status: "approved" })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve & Close Deal
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => patchDeal({ status: "declined" })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Decline
              </button>
            </div>
          )}

          {/* Deal Negotiation Thread */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <MessageSquare className="h-4 w-4 text-slate-500" />
              Broker & Counterparty Thread ({deal.messages.length})
            </div>
            <div className="space-y-2.5">
              {deal.messages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {msg.senderName}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          ROLE_CONFIG[msg.senderRole].badgeClass
                        }`}
                      >
                        {ROLE_CONFIG[msg.senderRole].label}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatShortDate(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    {msg.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSendMessage}
          className="flex items-center gap-2 border-t border-slate-100 px-6 py-3.5"
        >
          <input
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder={`Message as ${activePartyName} (${ROLE_CONFIG[activeRole].label})...`}
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-slate-900"
          />
          <button
            type="submit"
            disabled={busy || !messageText.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
