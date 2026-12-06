"use client";

import { useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Handshake,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import {
  DEAL_STATUS_META,
  LISTING_KIND_META,
  ROLE_CONFIG,
  formatCurrency,
  formatRate,
  formatShortDate,
} from "@/lib/format";
import type {
  BrokerDatabase,
  Deal,
  DealStatus,
  Listing,
  MarketType,
  UserRole,
} from "@/lib/types";
import { ListingModal } from "./ListingModal";
import { ConnectModal } from "./ConnectModal";
import { DealDrawer } from "./DealDrawer";

interface BrokerWorkspaceProps {
  initialData: BrokerDatabase;
}

type ActiveTab = "marketplace" | "pipeline" | "ledger";
type MarketFilter = "all" | MarketType;
type SupplyDemandFilter = "all" | "supply" | "demand";

export function BrokerWorkspace({ initialData }: BrokerWorkspaceProps) {
  const [listings, setListings] = useState<Listing[]>(initialData.listings);
  const [deals, setDeals] = useState<Deal[]>(initialData.deals);

  const [activeRole, setActiveRole] = useState<UserRole>("broker");
  const [activePartyName, setActivePartyName] = useState<string>(
    ROLE_CONFIG.broker.defaultName
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("marketplace");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("all");
  const [directionFilter, setDirectionFilter] =
    useState<SupplyDemandFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dealStatusFilter, setDealStatusFilter] = useState<"all" | DealStatus>(
    "all"
  );

  const [showListingModal, setShowListingModal] = useState(false);
  const [connectTarget, setConnectTarget] = useState<Listing | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [resetting, setResetting] = useState(false);

  function handleRoleSelect(role: UserRole) {
    setActiveRole(role);
    setActivePartyName(ROLE_CONFIG[role].defaultName);
    const hint = ROLE_CONFIG[role].marketHint;
    if (hint !== "all") {
      setMarketFilter(hint);
    } else {
      setMarketFilter("all");
    }
  }

  const metrics = useMemo(() => {
    const openJobs = listings.filter(
      (l) => l.market === "jobs" && l.status === "open"
    ).length;
    const openRentals = listings.filter(
      (l) => l.market === "rentals" && l.status === "open"
    ).length;
    const activeDeals = deals.filter(
      (d) => d.status !== "approved" && d.status !== "declined"
    );
    const closedDeals = deals.filter((d) => d.status === "approved");
    const closedCommission = closedDeals.reduce(
      (sum, d) => sum + d.brokerCommission,
      0
    );
    const pipelineCommission = activeDeals.reduce(
      (sum, d) => sum + d.brokerCommission,
      0
    );
    return {
      openJobs,
      openRentals,
      activeDealCount: activeDeals.length,
      closedDealCount: closedDeals.length,
      closedCommission,
      pipelineCommission,
    };
  }, [listings, deals]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((item) => {
      if (marketFilter !== "all" && item.market !== marketFilter) return false;
      if (directionFilter === "supply") {
        if (item.kind !== "job_opening" && item.kind !== "rental_property") {
          return false;
        }
      }
      if (directionFilter === "demand") {
        if (item.kind !== "talent_profile" && item.kind !== "renter_request") {
          return false;
        }
      }
      if (!q) return true;
      const haystack = [
        item.title,
        item.partyName,
        item.location,
        item.category,
        item.description,
        ...item.tags,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [listings, marketFilter, directionFilter, searchQuery]);

  const filteredDeals = useMemo(() => {
    return deals.filter((deal) => {
      if (marketFilter !== "all" && deal.market !== marketFilter) return false;
      if (dealStatusFilter !== "all" && deal.status !== dealStatusFilter) {
        return false;
      }
      return true;
    });
  }, [deals, marketFilter, dealStatusFilter]);

  async function handleListingStatusToggle(listing: Listing) {
    const nextStatus = listing.status === "open" ? "paused" : "open";
    const res = await fetch(`/api/listings/${listing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setListings((prev) =>
        prev.map((item) => (item.id === listing.id ? data.listing : item))
      );
    }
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
        const data = (await res.json()) as BrokerDatabase;
        setListings(data.listings);
        setDeals(data.deals);
        setSelectedDeal(null);
      }
    } finally {
      setResetting(false);
    }
  }

  function handleDealUpdated(updated: Deal) {
    setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setSelectedDeal(updated);
    if (updated.status === "approved") {
      setListings((prev) =>
        prev.map((l) =>
          l.id === updated.listingId ? { ...l, status: "matched" } : l
        )
      );
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
                <Handshake className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight text-slate-900">
                    NexusBroker
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                    Dual Marketplace
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Employer ↔ Joiner · Owner ↔ Renter
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowListingModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 lg:hidden"
            >
              <Plus className="h-4 w-4" />
              Post
            </button>
          </div>

          {/* Role Switcher & Active Party */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(Object.keys(ROLE_CONFIG) as UserRole[]).map((role) => {
                const isSelected = activeRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleRoleSelect(role)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? "bg-slate-900 text-white shadow-xs"
                        : "text-slate-600 hover:bg-white hover:text-slate-900"
                    }`}
                    title={ROLE_CONFIG[role].shortDesc}
                  >
                    {ROLE_CONFIG[role].label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
              <UserCheck className="h-3.5 w-3.5 text-slate-400" />
              <input
                value={activePartyName}
                onChange={(e) => setActivePartyName(e.target.value)}
                aria-label="Acting party name"
                className="w-32 bg-transparent text-xs font-medium text-slate-800 outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowListingModal(true)}
              className="hidden items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 lg:inline-flex"
            >
              <Plus className="h-4 w-4" />
              Post Listing
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Role Banner + KPI Strip */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Jobs Hub (Open)</span>
              <Briefcase className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {metrics.openJobs}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Roles & joiner profiles ready to match
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Rentals Hub (Open)</span>
              <Building2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {metrics.openRentals}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Properties & renter requests available
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Active Deal Pipeline</span>
              <TrendingUp className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {metrics.activeDealCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {formatCurrency(metrics.pipelineCommission)} projected broker fee
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Closed Commissions</span>
              <Wallet className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-700">
              {formatCurrency(metrics.closedCommission)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Across {metrics.closedDealCount} completed deal(s)
            </p>
          </div>
        </section>

        {/* Workspace Navigation & Market Filters */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("marketplace")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "marketplace"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Marketplace ({filteredListings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("pipeline")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "pipeline"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Deal Pipeline ({filteredDeals.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("ledger")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === "ledger"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Broker Ledger
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "jobs", "rentals"] as MarketFilter[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMarketFilter(m)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  marketFilter === m
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {m === "all"
                  ? "All Markets"
                  : m === "jobs"
                  ? "Jobs (Employer ↔ Joiner)"
                  : "Rentals (Owner ↔ Renter)"}
              </button>
            ))}
          </div>
        </section>

        {/* TAB 1: MARKETPLACE */}
        {activeTab === "marketplace" && (
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search roles, rentals, skills, locations..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All Sides" },
                    { id: "supply", label: "Supply (Openings & Units)" },
                    { id: "demand", label: "Demand (Joiners & Renters)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDirectionFilter(opt.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      directionFilter === opt.id
                        ? "border-slate-900 bg-white text-slate-900 shadow-2xs"
                        : "border-transparent bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredListings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No listings match your current filters.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Try switching markets or publish a new listing.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredListings.map((item) => {
                  const kindMeta = LISTING_KIND_META[item.kind];
                  const isMatched = item.status === "matched";
                  const isPaused = item.status === "paused";

                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${kindMeta.pillClass}`}
                            >
                              {kindMeta.label}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                              {item.category}
                            </span>
                            {item.status !== "open" && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  isMatched
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {item.status.toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold text-slate-900">
                              {formatRate(item.rateAmount, item.rateUnit)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {item.brokerFeePercent}% broker fee
                            </div>
                          </div>
                        </div>

                        <h3 className="mt-3 text-base font-semibold text-slate-900">
                          {item.title}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">
                            {item.partyName}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {item.location}
                          </span>
                          <span>{item.arrangement}</span>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-slate-600">
                          {item.description}
                        </p>

                        {item.tags.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {item.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                        <span className="text-[11px] text-slate-400">
                          Posted {formatShortDate(item.createdAt)}
                        </span>

                        <div className="flex items-center gap-2">
                          {(activeRole === "broker" ||
                            activeRole === item.partyRole) &&
                            !isMatched && (
                              <button
                                type="button"
                                onClick={() => handleListingStatusToggle(item)}
                                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                {isPaused ? "Reopen" : "Pause"}
                              </button>
                            )}

                          <button
                            type="button"
                            disabled={isMatched || isPaused}
                            onClick={() => setConnectTarget(item)}
                            className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                          >
                            {isMatched
                              ? "Matched"
                              : isPaused
                              ? "Paused"
                              : kindMeta.actionLabel}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: DEAL PIPELINE */}
        {activeTab === "pipeline" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  "all",
                  "pending",
                  "reviewing",
                  "negotiating",
                  "approved",
                  "declined",
                ] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDealStatusFilter(st)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    dealStatusFilter === st
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {st === "all" ? "All Stages" : DEAL_STATUS_META[st].label}
                </button>
              ))}
            </div>

            {filteredDeals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No deals in this view yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Open any listing in the Marketplace and connect two parties to
                  start a broker deal.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5">
                {filteredDeals.map((deal) => {
                  const stMeta = DEAL_STATUS_META[deal.status];
                  return (
                    <div
                      key={deal.id}
                      onClick={() => setSelectedDeal(deal)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          setSelectedDeal(deal);
                        }
                      }}
                      className="flex cursor-pointer flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-400 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${stMeta.pillClass}`}
                          >
                            {stMeta.label}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              deal.market === "jobs"
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {deal.market === "jobs" ? "Jobs Hub" : "Rentals Hub"}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Updated {formatShortDate(deal.updatedAt)}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {deal.listingTitle}
                        </h3>
                        <p className="text-xs text-slate-600">
                          {deal.market === "jobs" ? "Employer" : "Owner"}:{" "}
                          <strong className="text-slate-900">
                            {deal.providerName}
                          </strong>{" "}
                          ↔ {deal.market === "jobs" ? "Joiner" : "Renter"}:{" "}
                          <strong className="text-slate-900">
                            {deal.seekerName}
                          </strong>
                        </p>
                        <p className="line-clamp-1 text-xs text-slate-500">
                          {deal.notes}
                        </p>
                      </div>

                      <div className="flex items-center gap-6 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                        <div>
                          <div className="text-[11px] text-slate-400">
                            Terms
                          </div>
                          <div className="text-sm font-semibold text-slate-900">
                            {formatRate(deal.proposedRate, deal.rateUnit)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {deal.termCount} {deal.rateUnit}(s)
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-400">
                            Broker Fee ({deal.brokerFeePercent}%)
                          </div>
                          <div className="text-sm font-bold text-emerald-700">
                            {formatCurrency(deal.brokerCommission)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {deal.messages.length} msg(s)
                          </div>
                        </div>
                        <span className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800">
                          Inspect
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: BROKER LEDGER */}
        {activeTab === "ledger" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Brokerage Commission Ledger
                </h2>
                <p className="text-xs text-slate-500">
                  Every match across Employers/Joiners and Owners/Renters
                  tracked with transparent fee splits.
                </p>
              </div>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {resetting ? "Resetting..." : "Reset Demo Data"}
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-3 font-semibold">Deal</th>
                    <th className="px-4 py-3 font-semibold">Market</th>
                    <th className="px-4 py-3 font-semibold">Parties</th>
                    <th className="px-4 py-3 font-semibold">Gross Value</th>
                    <th className="px-4 py-3 font-semibold">Fee %</th>
                    <th className="px-4 py-3 font-semibold">Commission</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDeals.map((deal) => (
                    <tr
                      key={deal.id}
                      onClick={() => setSelectedDeal(deal)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {deal.listingTitle}
                      </td>
                      <td className="px-4 py-3 capitalize text-slate-600">
                        {deal.market}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {deal.providerName} ↔ {deal.seekerName}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {formatCurrency(deal.grossValue)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {deal.brokerFeePercent}%
                      </td>
                      <td className="px-4 py-3 font-bold text-emerald-700">
                        {formatCurrency(deal.brokerCommission)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            DEAL_STATUS_META[deal.status].pillClass
                          }`}
                        >
                          {DEAL_STATUS_META[deal.status].label}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {showListingModal && (
        <ListingModal
          activeRole={activeRole}
          activePartyName={activePartyName}
          onClose={() => setShowListingModal(false)}
          onCreated={(created) => {
            setListings((prev) => [created, ...prev]);
            setActiveTab("marketplace");
          }}
        />
      )}

      {connectTarget && (
        <ConnectModal
          listing={connectTarget}
          activeRole={activeRole}
          activePartyName={activePartyName}
          onClose={() => setConnectTarget(null)}
          onCreated={(created) => {
            setDeals((prev) => [created, ...prev]);
            setSelectedDeal(created);
            setActiveTab("pipeline");
          }}
        />
      )}

      {selectedDeal && (
        <DealDrawer
          deal={selectedDeal}
          activeRole={activeRole}
          activePartyName={activePartyName}
          onClose={() => setSelectedDeal(null)}
          onUpdated={handleDealUpdated}
        />
      )}
    </div>
  );
}
