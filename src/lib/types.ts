export type UserRole =
  | "admin"
  | "broker"
  | "employer"
  | "joiner"
  | "owner"
  | "buyer"
  | "verifier";

export type AccountStatus = "pending" | "verified" | "suspended";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  organization?: string;
  phone?: string;
  location: string;
  bio: string;
  experienceYears?: number;
  status: AccountStatus;
  createdAt: string;
}

export interface JoinerProfile {
  id: string;
  userId: string;
  name: string;
  headline: string;
  location: string;
  education: string;
  experienceYears: number;
  skills: string[];
  languages: string[];
  cvFileName: string;
  expectedRate: number;
  rateUnit: "year" | "month" | "hour";
  availability: string;
}

export type JobStatus = "open" | "closed" | "filled";

export interface JobListing {
  id: string;
  employerId: string;
  companyName: string;
  title: string;
  category: string;
  location: string;
  arrangement: string;
  salaryMin: number;
  salaryMax: number;
  rateUnit: "year" | "month" | "hour";
  vacancies: number;
  requirements: string[];
  description: string;
  status: JobStatus;
  createdAt: string;
}

export type WorkerRequestStatus = "open" | "matching" | "fulfilled" | "closed";

export interface WorkerRequest {
  id: string;
  employerId: string;
  companyName: string;
  brokerId?: string;
  title: string;
  category: string;
  location: string;
  headcount: number;
  budgetRate: number;
  rateUnit: "year" | "month" | "hour";
  requirements: string[];
  notes: string;
  status: WorkerRequestStatus;
  createdAt: string;
}

export type ApplicationStatus =
  | "applied"
  | "shortlisted"
  | "interview"
  | "offered"
  | "hired"
  | "rejected";

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  employerId: string;
  companyName: string;
  joinerId: string;
  joinerName: string;
  expectedRate: number;
  coverNote: string;
  status: ApplicationStatus;
  createdAt: string;
}

export type CandidateMatchStatus =
  | "recommended"
  | "reviewing"
  | "accepted"
  | "rejected"
  | "hired";

export interface CandidateMatch {
  id: string;
  workerRequestId: string;
  requestTitle: string;
  brokerId: string;
  brokerName: string;
  employerId: string;
  companyName: string;
  joinerId: string;
  joinerName: string;
  matchScore: number;
  proposedRate: number;
  rateUnit: "year" | "month" | "hour";
  brokerNotes: string;
  status: CandidateMatchStatus;
  createdAt: string;
}

export type PropertyListingType = "sale" | "rent";
export type PropertyStatus = "available" | "pending" | "rented" | "sold";
export type VerificationStatus = "pending" | "verified" | "rejected";

export interface PropertyListing {
  id: string;
  ownerId: string;
  ownerName: string;
  brokerId?: string;
  brokerName?: string;
  title: string;
  listingType: PropertyListingType;
  propertyType: "Apartment" | "House" | "Villa" | "Office" | "Commercial" | "Land";
  location: string;
  mapX: number; // 10-90 coordinate on map canvas
  mapY: number; // 10-90 coordinate on map canvas
  price: number;
  priceUnit: "total" | "month" | "day";
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  imageUrls: string[];
  videoUrl?: string;
  verificationDoc: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  status: PropertyStatus;
  reportedCount: number;
  description: string;
  createdAt: string;
}

export interface PropertyInquiry {
  id: string;
  propertyId: string;
  propertyTitle: string;
  listingType: PropertyListingType;
  ownerId: string;
  ownerName: string;
  brokerId?: string;
  brokerName?: string;
  buyerId: string;
  buyerName: string;
  offerPrice: number;
  message: string;
  status: "new" | "in_progress" | "accepted" | "declined";
  createdAt: string;
}

export interface Appointment {
  id: string;
  kind: "interview" | "property_visit";
  referenceId: string;
  title: string;
  brokerId: string;
  brokerName: string;
  partyAName: string;
  partyBName: string;
  scheduledAt: string;
  locationOrLink: string;
  status: "scheduled" | "completed" | "cancelled";
  notes: string;
}

export type TransactionMarket = "jobs" | "properties";
export type PaymentStatus = "unpaid" | "partial" | "paid";

export interface BrokerTransaction {
  id: string;
  receiptNumber: string;
  market: TransactionMarket;
  referenceId: string;
  title: string;
  brokerId: string;
  brokerName: string;
  providerName: string; // Employer or Owner
  seekerName: string;   // Joiner or Buyer/Renter
  grossAmount: number;
  feePercent: number;
  commissionAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  status: "pending" | "active" | "completed" | "cancelled";
  agreementSummary: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  channelKey: string; // e.g. "match-1", "inq-1", "tx-1", or "general"
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientLabel: string;
  text: string;
  createdAt: string;
}

export interface SystemNotification {
  id: string;
  targetRole: UserRole | "all";
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  targetName: string;
  targetRole: UserRole;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BrokerDatabase {
  users: UserAccount[];
  joinerProfiles: JoinerProfile[];
  jobs: JobListing[];
  workerRequests: WorkerRequest[];
  applications: JobApplication[];
  candidateMatches: CandidateMatch[];
  properties: PropertyListing[];
  propertyInquiries: PropertyInquiry[];
  favorites: Record<string, string[]>; // userId -> propertyId[]
  appointments: Appointment[];
  transactions: BrokerTransaction[];
  messages: ChatMessage[];
  notifications: SystemNotification[];
  reviews: ReviewRecord[];
}
