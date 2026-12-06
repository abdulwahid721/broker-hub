"use client";

import { useMemo, useState } from "react";
import {
  BedDouble,
  CheckCircle2,
  Flag,
  Heart,
  LayoutGrid,
  MapPin,
  Map as MapIcon,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { SafeUser } from "@/lib/auth";
import type { SafeBrokerSnapshot } from "@/lib/store";
import type {
  PropertyInquiry,
  PropertyListing,
  PropertyListingType,
  PropertyStatus,
} from "@/lib/types";

interface PropertiesHubProps {
  snapshot: SafeBrokerSnapshot;
  currentUser: SafeUser;
  onRefresh: () => Promise<void>;
}

export function PropertiesHub({
  snapshot,
  currentUser,
  onRefresh,
}: PropertiesHubProps) {
  const [viewMode, setViewMode] = useState<"grid" | "map" | "inquiries" | "verifier">(
    currentUser.role === "verifier" ? "verifier" : "grid"
  );
  const [search, setSearch] = useState("");
  const [listingTypeFilter, setListingTypeFilter] = useState<
    "all" | PropertyListingType
  >("all");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("all");
  const [minBedrooms, setMinBedrooms] = useState("0");
  const [maxPrice, setMaxPrice] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [selectedMapProp, setSelectedMapProp] =
    useState<PropertyListing | null>(snapshot.properties[0] || null);

  // Add property modal
  const [showAddProp, setShowAddProp] = useState(false);
  const [title, setTitle] = useState("");
  const [listingType, setListingType] = useState<PropertyListingType>("rent");
  const [propertyType, setPropertyType] =
    useState<PropertyListing["propertyType"]>("Apartment");
  const [location, setLocation] = useState("Austin, TX");
  const [price, setPrice] = useState("2500");
  const [bedrooms, setBedrooms] = useState("2");
  const [bathrooms, setBathrooms] = useState("2");
  const [areaSqft, setAreaSqft] = useState("1150");
  const [imageUrl, setImageUrl] = useState("");
  const [verificationDoc, setVerificationDoc] = useState("Property_Deed_2026.pdf");
  const [description, setDescription] = useState("");

  // Inquiry modal
  const [inquireProp, setInquireProp] = useState<PropertyListing | null>(null);
  const [offerPrice, setOfferPrice] = useState("");
  const [inquiryMsg, setInquiryMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const userFavorites = useMemo(
    () => new Set(snapshot.favorites[currentUser.id] || []),
    [snapshot.favorites, currentUser.id]
  );

  const filteredProperties = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minBeds = Number(minBedrooms) || 0;
    const maxP = maxPrice ? Number(maxPrice) : Infinity;

    return snapshot.properties.filter((p) => {
      if (listingTypeFilter !== "all" && p.listingType !== listingTypeFilter) {
        return false;
      }
      if (propertyTypeFilter !== "all" && p.propertyType !== propertyTypeFilter) {
        return false;
      }
      if (p.bedrooms < minBeds) return false;
      if (p.price > maxP) return false;
      if (availableOnly && p.status !== "available") return false;
      if (favoritesOnly && !userFavorites.has(p.id)) return false;
      if (!q) return true;
      return [p.title, p.location, p.propertyType, p.ownerName, p.description]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    snapshot.properties,
    search,
    listingTypeFilter,
    propertyTypeFilter,
    minBedrooms,
    maxPrice,
    availableOnly,
    favoritesOnly,
    userFavorites,
  ]);

  const canAddProperty =
    currentUser.role === "owner" ||
    currentUser.role === "broker" ||
    currentUser.role === "admin";

  const canVerify =
    currentUser.role === "verifier" || currentUser.role === "admin";

  async function handleAddProperty(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "property",
          payload: {
            ownerId: currentUser.id,
            ownerName: currentUser.organization || currentUser.name,
            brokerId: currentUser.role === "broker" ? currentUser.id : "usr-broker-1",
            brokerName:
              currentUser.role === "broker" ? currentUser.name : "Gabby Maddox",
            title,
            listingType,
            propertyType,
            location,
            price: Number(price),
            priceUnit: listingType === "rent" ? "month" : "total",
            bedrooms: Number(bedrooms),
            bathrooms: Number(bathrooms),
            areaSqft: Number(areaSqft),
            imageUrls: imageUrl.trim() ? [imageUrl.trim()] : [],
            verificationDoc,
            description,
          },
        }),
      });
      setShowAddProp(false);
      setTitle("");
      setDescription("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleFavorite(propertyId: string) {
    await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "favorite",
        payload: { userId: currentUser.id, propertyId },
      }),
    });
    await onRefresh();
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!inquireProp) return;
    setBusy(true);
    try {
      await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "inquiry",
          payload: {
            propertyId: inquireProp.id,
            buyerId: currentUser.id,
            buyerName: currentUser.name,
            offerPrice: Number(offerPrice) || inquireProp.price,
            message: inquiryMsg,
          },
        }),
      });
      setInquireProp(null);
      setInquiryMsg("");
      setViewMode("inquiries");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePropertyPatch(
    propertyId: string,
    payload: Record<string, unknown>
  ) {
    await fetch("/api/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "property", id: propertyId, payload }),
    });
    await onRefresh();
  }

  async function handleDeleteProperty(propertyId: string) {
    await fetch(`/api/properties?id=${encodeURIComponent(propertyId)}`, {
      method: "DELETE",
    });
    await onRefresh();
  }

  async function handleInquiryStatus(
    inquiryId: string,
    status: PropertyInquiry["status"]
  ) {
    await fetch("/api/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "inquiry",
        id: inquiryId,
        payload: { status },
      }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              viewMode === "grid"
                ? "bg-emerald-700 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Listings ({filteredProperties.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("map")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              viewMode === "map"
                ? "bg-emerald-700 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Map View
          </button>
          <button
            type="button"
            onClick={() => setViewMode("inquiries")}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              viewMode === "inquiries"
                ? "bg-emerald-700 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Customer Inquiries ({snapshot.propertyInquiries.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("verifier")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              viewMode === "verifier"
                ? "bg-amber-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Verification Desk (
            {
              snapshot.properties.filter(
                (p) => p.verificationStatus === "pending"
              ).length
            }
            )
          </button>
        </div>

        {canAddProperty && (
          <button
            type="button"
            onClick={() => setShowAddProp(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Register Property
          </button>
        )}
      </div>

      {/* Filters */}
      {(viewMode === "grid" || viewMode === "map") && (
        <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Location, title, neighborhood..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={listingTypeFilter}
            onChange={(e) =>
              setListingTypeFilter(e.target.value as "all" | PropertyListingType)
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">Sale & Rent</option>
            <option value="rent">For Rent</option>
            <option value="sale">For Sale</option>
          </select>

          <select
            value={propertyTypeFilter}
            onChange={(e) => setPropertyTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">All Property Types</option>
            <option value="Apartment">Apartment</option>
            <option value="House">House</option>
            <option value="Villa">Villa</option>
            <option value="Office">Office</option>
            <option value="Commercial">Commercial</option>
          </select>

          <select
            value={minBedrooms}
            onChange={(e) => setMinBedrooms(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="0">Any Bedrooms</option>
            <option value="1">1+ Bedrooms</option>
            <option value="2">2+ Bedrooms</option>
            <option value="3">3+ Bedrooms</option>
            <option value="4">4+ Bedrooms</option>
          </select>

          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max Price ($)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-slate-900"
          />

          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-6 pt-1">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              Available Only
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={favoritesOnly}
                onChange={(e) => setFavoritesOnly(e.target.checked)}
              />
              Saved Favorites ({userFavorites.size})
            </label>
          </div>
        </div>
      )}

      {/* GRID VIEW */}
      {viewMode === "grid" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredProperties.map((prop) => {
            const isFav = userFavorites.has(prop.id);
            return (
              <article
                key={prop.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 w-full bg-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={prop.imageUrls[0]}
                      alt={prop.title}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-white">
                        {prop.listingType === "rent" ? "For Rent" : "For Sale"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          prop.status === "available"
                            ? "bg-emerald-600 text-white"
                            : prop.status === "pending"
                            ? "bg-amber-500 text-white"
                            : "bg-slate-700 text-white"
                        }`}
                      >
                        {prop.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(prop.id)}
                      className="absolute right-3 top-3 rounded-full bg-white/90 p-2 shadow-sm hover:bg-white"
                      aria-label="Save favorite"
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          isFav
                            ? "fill-rose-500 text-rose-500"
                            : "text-slate-600"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900">
                        {prop.title}
                      </h3>
                      <div className="text-right text-sm font-bold text-emerald-700 whitespace-nowrap">
                        {formatCurrency(prop.price)}
                        {prop.priceUnit !== "total" && (
                          <span className="text-xs font-normal text-slate-500">
                            /{prop.priceUnit}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {prop.location}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BedDouble className="h-3.5 w-3.5" />
                        {prop.bedrooms} bd · {prop.bathrooms} ba ·{" "}
                        {prop.areaSqft.toLocaleString()} sqft
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs text-slate-600">
                      {prop.description}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-slate-500">
                        Owner: <strong className="text-slate-800">{prop.ownerName}</strong>
                      </span>
                      {prop.brokerName && (
                        <span className="text-slate-500">
                          Broker:{" "}
                          <strong className="text-slate-800">{prop.brokerName}</strong>
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          prop.verificationStatus === "verified"
                            ? "bg-emerald-50 text-emerald-700"
                            : prop.verificationStatus === "rejected"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        Doc: {prop.verificationStatus}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handlePropertyPatch(prop.id, {
                          reportedCount: prop.reportedCount + 1,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-50"
                      title="Report listing"
                    >
                      <Flag className="h-3 w-3" />
                      Report
                    </button>
                    {(currentUser.role === "owner" ||
                      currentUser.role === "broker" ||
                      currentUser.role === "admin") && (
                      <>
                        <select
                          value={prop.status}
                          onChange={(e) =>
                            handlePropertyPatch(prop.id, {
                              status: e.target.value as PropertyStatus,
                            })
                          }
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-700"
                        >
                          <option value="available">Available</option>
                          <option value="pending">Pending</option>
                          <option value="rented">Rented</option>
                          <option value="sold">Sold</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDeleteProperty(prop.id)}
                          className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={prop.status !== "available"}
                    onClick={() => {
                      setInquireProp(prop);
                      setOfferPrice(String(prop.price));
                    }}
                    className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {prop.status === "available"
                      ? "Contact Broker / Inquire"
                      : prop.status.toUpperCase()}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* INTERACTIVE MAP VIEW */}
      {viewMode === "map" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="relative h-96 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-emerald-50 via-sky-50 to-slate-100 lg:col-span-2">
            {/* Subtle coordinate grid */}
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #cbd5e1 1px, transparent 1px), linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)",
                backgroundSize: "40px 40px",
              }}
            />
            <div className="absolute left-4 top-4 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs">
              Interactive Property Pin Map ({filteredProperties.length} properties)
            </div>

            {filteredProperties.map((prop) => {
              const active = selectedMapProp?.id === prop.id;
              return (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => setSelectedMapProp(prop)}
                  style={{ left: `${prop.mapX}%`, top: `${prop.mapY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-3 py-1 text-xs font-bold shadow-md transition ${
                    active
                      ? "z-20 scale-110 border-slate-900 bg-slate-900 text-white"
                      : prop.status === "available"
                      ? "z-10 border-emerald-600 bg-white text-emerald-800 hover:scale-105"
                      : "border-slate-300 bg-slate-100 text-slate-500"
                  }`}
                >
                  {formatCurrency(prop.price)}
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            {selectedMapProp ? (
              <div className="space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedMapProp.imageUrls[0]}
                  alt={selectedMapProp.title}
                  className="h-40 w-full rounded-xl object-cover"
                />
                <div className="text-xs font-semibold uppercase text-emerald-700">
                  {selectedMapProp.listingType} · {selectedMapProp.status}
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedMapProp.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedMapProp.location} · {selectedMapProp.bedrooms} bed ·{" "}
                  {selectedMapProp.areaSqft} sqft
                </p>
                <p className="text-xs text-slate-600">
                  {selectedMapProp.description}
                </p>
                <button
                  type="button"
                  disabled={selectedMapProp.status !== "available"}
                  onClick={() => {
                    setInquireProp(selectedMapProp);
                    setOfferPrice(String(selectedMapProp.price));
                  }}
                  className="w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white disabled:bg-slate-200 disabled:text-slate-500"
                >
                  Inquire About This Property
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Select a pin on the map to inspect property details.
              </p>
            )}
          </div>
        </div>
      )}

      {/* CUSTOMER INQUIRIES */}
      {viewMode === "inquiries" && (
        <div className="space-y-3">
          {snapshot.propertyInquiries.map((inq) => (
            <div
              key={inq.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-emerald-700">
                    {inq.status}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatShortDate(inq.createdAt)}
                  </span>
                </div>
                <h4 className="mt-1 text-sm font-semibold text-slate-900">
                  {inq.buyerName} → {inq.propertyTitle}
                </h4>
                <p className="text-xs text-slate-500">
                  Offer: {formatCurrency(inq.offerPrice)} · Owner: {inq.ownerName}{" "}
                  · Broker: {inq.brokerName || "Unassigned"}
                </p>
                <p className="mt-1 text-xs text-slate-600">{inq.message}</p>
              </div>
              {inq.status !== "accepted" && inq.status !== "declined" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleInquiryStatus(inq.id, "in_progress")}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Mark In Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInquiryStatus(inq.id, "accepted")}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Accept & Generate Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInquiryStatus(inq.id, "declined")}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* PROPERTY VERIFIER QUEUE */}
      {viewMode === "verifier" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <strong>Property Verification Desk:</strong> Inspect ownership deeds
            and compliance certificates before approving properties for public
            listings.
          </div>
          {snapshot.properties.map((prop) => (
            <div
              key={prop.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                      prop.verificationStatus === "verified"
                        ? "bg-emerald-50 text-emerald-700"
                        : prop.verificationStatus === "rejected"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {prop.verificationStatus}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {prop.verificationDoc}
                  </span>
                </div>
                <h4 className="mt-1 text-sm font-semibold text-slate-900">
                  {prop.title}
                </h4>
                <p className="text-xs text-slate-500">
                  Owner: {prop.ownerName} · {prop.location} ·{" "}
                  {formatCurrency(prop.price)}
                </p>
              </div>
              {canVerify ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePropertyPatch(prop.id, {
                        verificationStatus: "verified",
                        verificationNotes: "Verified by compliance desk.",
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve Deed
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handlePropertyPatch(prop.id, {
                        verificationStatus: "rejected",
                        status: "pending",
                        verificationNotes: "Document mismatch; resubmission required.",
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-400">
                  Switch to Verifier or Admin role to approve
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ADD PROPERTY MODAL */}
      {showAddProp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddProperty}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Register New Property Listing
              </h3>
              <button
                type="button"
                onClick={() => setShowAddProp(false)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Property Title"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={listingType}
                onChange={(e) =>
                  setListingType(e.target.value as PropertyListingType)
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="rent">For Rent</option>
                <option value="sale">For Sale</option>
              </select>
              <select
                value={propertyType}
                onChange={(e) =>
                  setPropertyType(
                    e.target.value as PropertyListing["propertyType"]
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="Apartment">Apartment</option>
                <option value="House">House</option>
                <option value="Villa">Villa</option>
                <option value="Office">Office</option>
                <option value="Commercial">Commercial</option>
              </select>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Price (USD)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                placeholder="Bedrooms"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                value={bathrooms}
                onChange={(e) => setBathrooms(e.target.value)}
                placeholder="Bathrooms"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={100}
                value={areaSqft}
                onChange={(e) => setAreaSqft(e.target.value)}
                placeholder="Area (sq ft)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                value={verificationDoc}
                onChange={(e) => setVerificationDoc(e.target.value)}
                placeholder="Ownership Deed Filename"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <input
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Photo URL (optional — uses default if blank)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Property highlights & amenities..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white"
            >
              Submit Property for Verification
            </button>
          </form>
        </div>
      )}

      {/* INQUIRY MODAL */}
      {inquireProp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleInquirySubmit}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Inquire: {inquireProp.title}
              </h3>
              <button
                type="button"
                onClick={() => setInquireProp(null)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Broker: {inquireProp.brokerName || "Gabby Maddox"} · Listed at{" "}
              {formatCurrency(inquireProp.price)}
            </p>
            <input
              type="number"
              required
              value={offerPrice}
              onChange={(e) => setOfferPrice(e.target.value)}
              placeholder="Your Offer / Monthly Budget"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={inquiryMsg}
              onChange={(e) => setInquiryMsg(e.target.value)}
              placeholder="Preferred move-in date or tour request..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white"
            >
              Send Inquiry to Broker
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
