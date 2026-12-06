export type MarketType = "jobs" | "rentals";

export type UserRole =
  | "broker"
  | "employer"
  | "joiner"
  | "owner"
  | "renter";

export type ListingKind =
  | "job_opening"      // Posted by Employer -> Joiners apply
  | "talent_profile"   // Posted by Joiner -> Employers invite
  | "rental_property"  // Posted by Owner -> Renters request
  | "renter_request";  // Posted by Renter -> Owners offer

export type DealStatus =
  | "pending"
  | "reviewing"
  | "negotiating"
  | "approved"
  | "declined";

export interface Listing {
  id: string;
  market: MarketType;
  kind: ListingKind;
  title: string;
  partyName: string;
  partyRole: Exclude<UserRole, "broker">;
  location: string;
  category: string; // e.g., "Engineering", "Operations", "Apartment", "Commercial", "Equipment"
  arrangement: string; // e.g., "Full-time · Hybrid", "Monthly Lease", "Daily Rental"
  rateAmount: number;
  rateUnit: "year" | "month" | "day" | "hour";
  brokerFeePercent: number;
  tags: string[];
  description: string;
  status: "open" | "matched" | "paused";
  createdAt: string;
}

export interface DealMessage {
  id: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  createdAt: string;
}

export interface Deal {
  id: string;
  market: MarketType;
  listingId: string;
  listingTitle: string;
  providerName: string; // Employer or Owner
  seekerName: string;   // Joiner or Renter
  initiatedByRole: Exclude<UserRole, "broker">;
  proposedRate: number;
  rateUnit: "year" | "month" | "day" | "hour";
  termCount: number; // e.g. 12 months, 1 year, 5 days
  grossValue: number;
  brokerFeePercent: number;
  brokerCommission: number;
  status: DealStatus;
  notes: string;
  messages: DealMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface BrokerDatabase {
  listings: Listing[];
  deals: Deal[];
}
