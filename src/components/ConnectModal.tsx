"use client";

import { useState } from "react";
import { X, Calculator } from "lucide-react";
import { LISTING_KIND_META, formatCurrency, formatRate } from "@/lib/format";
import type { Deal, Listing, UserRole } from "@/lib/types";

interface ConnectModalProps {
  listing: Listing;
  activeRole: UserRole;
  activePartyName: string;
  onClose: () => void;
  onCreated: (deal: Deal) => void;
}

export function ConnectModal({
  listing,
  activeRole,
  activePartyName,
  onClose,
  onCreated,
}: ConnectModalProps) {
  const kindMeta = LISTING_KIND_META[listing.kind];
  const actingRole: Exclude<UserRole, "broker"> =
    activeRole === "broker" ? kindMeta.responderRole : activeRole;

  const [counterpartyName, setCounterpartyName] = useState(
    activeRole === "broker" ? "" : activePartyName
  );
  const [proposedRate, setProposedRate] = useState(String(listing.rateAmount));
  const [termCount, setTermCount] = useState(
    listing.rateUnit === "month"
      ? "12"
      : listing.rateUnit === "day"
      ? "5"
      : "1"
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numericRate = Math.max(0, Number(proposedRate) || 0);
  const numericTerm = Math.max(1, Number(termCount) || 1);
  const grossPreview =
    listing.rateUnit === "hour" && numericTerm < 40
      ? numericRate * 160 * numericTerm
      : numericRate * numericTerm;
  const commissionPreview = Math.round(
    (grossPreview * listing.brokerFeePercent) / 100
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          counterpartyName: counterpartyName || activePartyName,
          initiatedByRole: actingRole,
          proposedRate: numericRate,
          termCount: numericTerm,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit connection request.");
        return;
      }
      onCreated(data.deal);
      onClose();
    } catch {
      setError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  const termLabel =
    listing.rateUnit === "year"
      ? "Contract Years"
      : listing.rateUnit === "month"
      ? "Lease / Rental Months"
      : listing.rateUnit === "day"
      ? "Rental Days"
      : "Contract Months (160h/mo)";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${kindMeta.pillClass}`}
            >
              {kindMeta.actionLabel}
            </span>
            <h2 className="mt-1 text-base font-semibold text-slate-900">
              {listing.title}
            </h2>
            <p className="text-xs text-slate-500">
              Posted by {listing.partyName} · Listed at{" "}
              {formatRate(listing.rateAmount, listing.rateUnit)}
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

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Your Name / Organization ({actingRole})
            </label>
            <input
              required
              value={counterpartyName}
              onChange={(e) => setCounterpartyName(e.target.value)}
              placeholder="Enter your name or company"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Proposed Rate (USD/{listing.rateUnit})
              </label>
              <input
                type="number"
                min={1}
                required
                value={proposedRate}
                onChange={(e) => setProposedRate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {termLabel}
              </label>
              <input
                type="number"
                min={1}
                required
                value={termCount}
                onChange={(e) => setTermCount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Calculator className="h-4 w-4 text-slate-500" />
              Live Broker Deal Estimate
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-slate-500">Gross Value</div>
                <div className="font-semibold text-slate-900">
                  {formatCurrency(grossPreview)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Broker Fee</div>
                <div className="font-semibold text-slate-900">
                  {listing.brokerFeePercent}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">Commission</div>
                <div className="font-semibold text-emerald-700">
                  {formatCurrency(commissionPreview)}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Pitch / Terms Message
            </label>
            <textarea
              required
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                listing.market === "jobs"
                  ? "Share relevant experience, availability, or interview times..."
                  : "Share move-in date, household/business info, or lease questions..."
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Create Broker Deal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
