import type { DealStatus, Listing, ListingKind, MarketType, UserRole } from "./types";

export const ROLE_CONFIG: Record<
  UserRole,
  {
    label: string;
    shortDesc: string;
    defaultName: string;
    marketHint: MarketType | "all";
    badgeClass: string;
  }
> = {
  broker: {
    label: "Broker Admin",
    shortDesc: "Oversee all matches, mediate deals & track commissions",
    defaultName: "Broker Desk",
    marketHint: "all",
    badgeClass: "bg-slate-900 text-white border-slate-900",
  },
  employer: {
    label: "Employer",
    shortDesc: "Post job openings & invite joiners",
    defaultName: "Northstar Labs",
    marketHint: "jobs",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  joiner: {
    label: "Joiner (Candidate)",
    shortDesc: "Apply to jobs & publish talent availability",
    defaultName: "Daniel Park",
    marketHint: "jobs",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  owner: {
    label: "Owner (Landlord)",
    shortDesc: "List rentals & match with verified renters",
    defaultName: "Crestview Properties",
    marketHint: "rentals",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  renter: {
    label: "Renter",
    shortDesc: "Request rentals & post what you need to rent",
    defaultName: "Liam Patel",
    marketHint: "rentals",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
  },
};

export const LISTING_KIND_META: Record<
  ListingKind,
  {
    label: string;
    market: MarketType;
    posterRole: Exclude<UserRole, "broker">;
    responderRole: Exclude<UserRole, "broker">;
    actionLabel: string;
    pillClass: string;
  }
> = {
  job_opening: {
    label: "Job Opening",
    market: "jobs",
    posterRole: "employer",
    responderRole: "joiner",
    actionLabel: "Apply as Joiner",
    pillClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  talent_profile: {
    label: "Joiner Available",
    market: "jobs",
    posterRole: "joiner",
    responderRole: "employer",
    actionLabel: "Invite to Role",
    pillClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  rental_property: {
    label: "For Rent",
    market: "rentals",
    posterRole: "owner",
    responderRole: "renter",
    actionLabel: "Request Rental",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  renter_request: {
    label: "Seeking Rental",
    market: "rentals",
    posterRole: "renter",
    responderRole: "owner",
    actionLabel: "Offer Property",
    pillClass: "bg-teal-50 text-teal-700 border-teal-200",
  },
};

export const DEAL_STATUS_META: Record<
  DealStatus,
  { label: string; pillClass: string; stepIndex: number }
> = {
  pending: {
    label: "Pending Review",
    pillClass: "bg-amber-50 text-amber-700 border-amber-200",
    stepIndex: 0,
  },
  reviewing: {
    label: "Broker Screening",
    pillClass: "bg-sky-50 text-sky-700 border-sky-200",
    stepIndex: 1,
  },
  negotiating: {
    label: "Negotiating Terms",
    pillClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    stepIndex: 2,
  },
  approved: {
    label: "Deal Closed",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    stepIndex: 3,
  },
  declined: {
    label: "Declined",
    pillClass: "bg-rose-50 text-rose-700 border-rose-200",
    stepIndex: -1,
  },
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRate(amount: number, unit: Listing["rateUnit"]): string {
  const unitSuffix: Record<Listing["rateUnit"], string> = {
    year: "/yr",
    month: "/mo",
    day: "/day",
    hour: "/hr",
  };
  return `${formatCurrency(amount)}${unitSuffix[unit]}`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
