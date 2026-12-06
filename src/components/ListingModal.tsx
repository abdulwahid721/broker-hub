"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { LISTING_KIND_META } from "@/lib/format";
import type { Listing, ListingKind, UserRole } from "@/lib/types";

interface ListingModalProps {
  activeRole: UserRole;
  activePartyName: string;
  onClose: () => void;
  onCreated: (listing: Listing) => void;
}

const DEFAULT_KIND_FOR_ROLE: Record<UserRole, ListingKind> = {
  broker: "job_opening",
  employer: "job_opening",
  joiner: "talent_profile",
  owner: "rental_property",
  renter: "renter_request",
};

export function ListingModal({
  activeRole,
  activePartyName,
  onClose,
  onCreated,
}: ListingModalProps) {
  const [kind, setKind] = useState<ListingKind>(DEFAULT_KIND_FOR_ROLE[activeRole]);
  const meta = LISTING_KIND_META[kind];

  const [title, setTitle] = useState("");
  const [partyName, setPartyName] = useState(
    activeRole === "broker" ? "" : activePartyName
  );
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState(
    meta.market === "jobs" ? "Engineering" : "Apartment"
  );
  const [arrangement, setArrangement] = useState(
    meta.market === "jobs" ? "Full-time · Hybrid" : "12-Month Lease"
  );
  const [rateAmount, setRateAmount] = useState(
    meta.market === "jobs" ? "95000" : "2400"
  );
  const [rateUnit, setRateUnit] = useState<Listing["rateUnit"]>(
    meta.market === "jobs" ? "year" : "month"
  );
  const [brokerFeePercent, setBrokerFeePercent] = useState("10");
  const [tagsText, setTagsText] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleKindChange(nextKind: ListingKind) {
    setKind(nextKind);
    const nextMeta = LISTING_KIND_META[nextKind];
    if (nextMeta.market === "jobs") {
      setCategory("Engineering");
      setArrangement("Full-time · Hybrid");
      setRateAmount("95000");
      setRateUnit("year");
    } else {
      setCategory("Apartment");
      setArrangement("12-Month Lease");
      setRateAmount("2400");
      setRateUnit("month");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          market: meta.market,
          kind,
          title,
          partyName: partyName || activePartyName,
          partyRole: meta.posterRole,
          location,
          category,
          arrangement,
          rateAmount: Number(rateAmount),
          rateUnit,
          brokerFeePercent: Number(brokerFeePercent),
          tags: tagsText
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to publish listing.");
        return;
      }
      onCreated(data.listing);
      onClose();
    } catch {
      setError("Network error while creating listing.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Publish to Broker Marketplace
            </h2>
            <p className="text-xs text-slate-500">
              Post supply or demand so counterparties can match through the broker desk.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5 max-h-[80vh] overflow-y-auto">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500">
              Listing Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(LISTING_KIND_META) as ListingKind[]).map((k) => {
                const item = LISTING_KIND_META[k];
                const selected = kind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleKindChange(k)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      selected
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <div className="font-semibold">{item.label}</div>
                    <div className={selected ? "text-slate-300" : "text-slate-500"}>
                      {item.market === "jobs" ? "Jobs Hub" : "Rentals Hub"} · Posted by{" "}
                      {item.posterRole}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Title
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  meta.market === "jobs"
                    ? "e.g. Backend Engineer or Warehouse Supervisor"
                    : "e.g. Sunny 2BR Apartment or Studio Workspace"
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Party / Account Name
              </label>
              <input
                required
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Company or Full Name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Location
              </label>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, State or Remote"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Category
              </label>
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Arrangement / Term
              </label>
              <input
                required
                value={arrangement}
                onChange={(e) => setArrangement(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Rate / Budget (USD)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={rateAmount}
                  onChange={(e) => setRateAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
                <select
                  value={rateUnit}
                  onChange={(e) =>
                    setRateUnit(e.target.value as Listing["rateUnit"])
                  }
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                >
                  <option value="year">/year</option>
                  <option value="month">/month</option>
                  <option value="day">/day</option>
                  <option value="hour">/hour</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Broker Fee (%)
              </label>
              <input
                type="number"
                min={1}
                max={40}
                required
                value={brokerFeePercent}
                onChange={(e) => setBrokerFeePercent(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Skills / Highlights (comma-separated)
              </label>
              <input
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="e.g. TypeScript, Immediate Start, Furnished, Parking"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Details & Expectations
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe responsibilities, qualifications, property specs, or rental requirements..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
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
              {submitting ? "Publishing..." : "Publish Listing"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
