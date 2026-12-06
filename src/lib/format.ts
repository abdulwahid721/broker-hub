import type { UserRole } from "./types";

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortDesc: string;
    badgeClass: string;
    defaultDemoUserId: string;
  }
> = {
  admin: {
    label: "Administrator",
    shortDesc: "Verify users/brokers, moderate listings & generate system reports",
    badgeClass: "bg-slate-900 text-white border-slate-900",
    defaultDemoUserId: "usr-admin-1",
  },
  broker: {
    label: "Broker",
    shortDesc: "Connect employers/joiners & owners/buyers, schedule & record fees",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
    defaultDemoUserId: "usr-broker-1",
  },
  employer: {
    label: "Employer",
    shortDesc: "Post jobs, request workers from brokers & hire joiners",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    defaultDemoUserId: "usr-employer-1",
  },
  joiner: {
    label: "Joiner",
    shortDesc: "Build CV profile, search jobs, apply & accept offers",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    defaultDemoUserId: "usr-joiner-1",
  },
  owner: {
    label: "Property Owner",
    shortDesc: "Register sale/rental properties, attach deeds & manage inquiries",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    defaultDemoUserId: "usr-owner-1",
  },
  buyer: {
    label: "Buyer / Renter",
    shortDesc: "Search & filter properties, map view, save favorites & book tours",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    defaultDemoUserId: "usr-buyer-1",
  },
  verifier: {
    label: "Property Verifier",
    shortDesc: "Inspect ownership documents and approve or reject properties",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    defaultDemoUserId: "usr-verifier-1",
  },
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
