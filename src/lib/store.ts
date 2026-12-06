import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { hashPassword, sanitizeUser, verifyPassword, type SafeUser } from "./auth";
import { createSeedDatabase } from "./seed";
import {
  pgAddReview,
  pgApplyToJob,
  pgCreateAppointment,
  pgCreateCandidateMatch,
  pgCreateJobListing,
  pgCreatePropertyInquiry,
  pgCreatePropertyListing,
  pgCreateTransaction,
  pgCreateWorkerRequest,
  pgDeleteJobListing,
  pgDeletePropertyListing,
  pgGetSnapshot,
  pgLoginUser,
  pgMarkNotificationsRead,
  pgRegisterUser,
  pgResetDatabase,
  pgResetUserPassword,
  pgSendMessage,
  pgToggleFavoriteProperty,
  pgUpdateApplicationStatus,
  pgUpdateAppointmentStatus,
  pgUpdateCandidateMatchStatus,
  pgUpdateJobListing,
  pgUpdatePropertyInquiryStatus,
  pgUpdatePropertyListing,
  pgUpdateTransactionPayment,
  pgUpdateUserAccount,
  pgUpsertJoinerProfile,
} from "./pg-store";
import type {
  AccountStatus,
  ApplicationStatus,
  Appointment,
  BrokerDatabase,
  BrokerTransaction,
  CandidateMatch,
  CandidateMatchStatus,
  ChatMessage,
  JobApplication,
  JobListing,
  JobStatus,
  JoinerProfile,
  PaymentStatus,
  PropertyInquiry,
  PropertyListing,
  PropertyStatus,
  ReviewRecord,
  SystemNotification,
  UserAccount,
  UserRole,
  VerificationStatus,
  WorkerRequest,
} from "./types";

const isNeonConfigured = () => Boolean(process.env.DATABASE_URL?.trim());

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "broker-hub-data")
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "broker-db.json");

let memoryFallback: BrokerDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(fn, fn);
  writeQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

async function ensureDbFile(): Promise<BrokerDatabase> {
  if (memoryFallback) {
    return memoryFallback;
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as BrokerDatabase;
    if (
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.jobs) ||
      !Array.isArray(parsed.properties)
    ) {
      throw new Error("Legacy or invalid database schema");
    }
    return parsed;
  } catch {
    const seeded = createSeedDatabase();
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(DB_PATH, JSON.stringify(seeded, null, 2), "utf-8");
    } catch {
      memoryFallback = seeded;
    }
    return seeded;
  }
}

async function saveDb(db: BrokerDatabase): Promise<void> {
  if (memoryFallback) {
    memoryFallback = db;
    return;
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempPath = `${DB_PATH}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(db, null, 2), "utf-8");
    await fs.rename(tempPath, DB_PATH);
  } catch {
    memoryFallback = db;
  }
}

function pushNotification(
  db: BrokerDatabase,
  targetRole: SystemNotification["targetRole"],
  title: string,
  body: string
) {
  db.notifications.unshift({
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    targetRole,
    title,
    body,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

export interface SafeBrokerSnapshot {
  storageBackend?: "neon_postgres" | "local_json";
  users: SafeUser[];
  joinerProfiles: JoinerProfile[];
  jobs: JobListing[];
  workerRequests: WorkerRequest[];
  applications: JobApplication[];
  candidateMatches: CandidateMatch[];
  properties: PropertyListing[];
  propertyInquiries: PropertyInquiry[];
  favorites: Record<string, string[]>;
  appointments: Appointment[];
  transactions: BrokerTransaction[];
  messages: ChatMessage[];
  notifications: SystemNotification[];
  reviews: ReviewRecord[];
}

function toSafeSnapshot(db: BrokerDatabase): SafeBrokerSnapshot {
  return {
    storageBackend: "local_json",
    ...db,
    users: db.users.map(sanitizeUser),
  };
}

export async function getBrokerSnapshot(): Promise<SafeBrokerSnapshot> {
  if (isNeonConfigured()) {
    const snap = await pgGetSnapshot();
    return { storageBackend: "neon_postgres", ...snap };
  }
  const db = await ensureDbFile();
  return toSafeSnapshot(db);
}

export async function resetBrokerDatabase(): Promise<SafeBrokerSnapshot> {
  if (isNeonConfigured()) {
    const snap = await pgResetDatabase();
    return { storageBackend: "neon_postgres", ...snap };
  }
  return withWriteLock(async () => {
    const seeded = createSeedDatabase();
    await saveDb(seeded);
    return toSafeSnapshot(seeded);
  });
}

// --- AUTH & USERS ---
export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  organization?: string;
  location: string;
  bio: string;
}): Promise<{ user?: SafeUser; error?: string }> {
  if (isNeonConfigured()) return pgRegisterUser(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const email = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return { error: "An account with this email already exists." };
    }
    const newUser: UserAccount = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      email,
      passwordHash: hashPassword(input.password),
      role: input.role,
      organization: input.organization?.trim() || undefined,
      location: input.location.trim() || "Remote",
      bio: input.bio.trim() || "New NexusBroker member.",
      status: input.role === "admin" ? "verified" : "pending",
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(newUser);
    if (newUser.role === "joiner") {
      db.joinerProfiles.unshift({
        id: `jp-${crypto.randomUUID().slice(0, 8)}`,
        userId: newUser.id,
        name: newUser.name,
        headline: newUser.bio,
        location: newUser.location,
        education: "Add education in profile",
        experienceYears: 1,
        skills: ["Communication"],
        languages: ["English"],
        cvFileName: "Resume_Pending.pdf",
        expectedRate: 65000,
        rateUnit: "year",
        availability: "Immediate",
      });
    }
    if (newUser.status === "pending") {
      pushNotification(
        db,
        "admin",
        `New ${newUser.role} awaiting verification`,
        `${newUser.name} (${newUser.email}) registered and needs admin approval.`
      );
    }
    await saveDb(db);
    return { user: sanitizeUser(newUser) };
  });
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ user?: SafeUser; error?: string }> {
  if (isNeonConfigured()) return pgLoginUser(email, password);
  const db = await ensureDbFile();
  const target = db.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!target || !verifyPassword(password, target.passwordHash)) {
    return { error: "Invalid email or password." };
  }
  if (target.status === "pending") {
    return { error: "Your account is pending Administrator verification. Please wait for an admin to approve your account." };
  }
  if (target.status === "suspended") {
    return { error: "This account is currently suspended." };
  }
  return { user: sanitizeUser(target) };
}

export async function resetUserPassword(
  email: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  if (isNeonConfigured()) return pgResetUserPassword(email, newPassword);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const target = db.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!target) return { ok: false, error: "No account found for that email." };
    target.passwordHash = hashPassword(newPassword);
    await saveDb(db);
    return { ok: true };
  });
}

export async function updateUserAccount(
  userId: string,
  patch: Partial<Pick<UserAccount, "name" | "location" | "bio" | "phone" | "organization" | "status">>
): Promise<SafeUser | null> {
  if (isNeonConfigured()) return pgUpdateUserAccount(userId, patch);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const target = db.users.find((u) => u.id === userId);
    if (!target) return null;
    if (patch.name !== undefined) target.name = patch.name.trim();
    if (patch.location !== undefined) target.location = patch.location.trim();
    if (patch.bio !== undefined) target.bio = patch.bio.trim();
    if (patch.phone !== undefined) target.phone = patch.phone.trim();
    if (patch.organization !== undefined) target.organization = patch.organization.trim();
    if (patch.status !== undefined) {
      target.status = patch.status as AccountStatus;
      pushNotification(
        db,
        target.role,
        "Account Status Updated",
        `Your account (${target.name}) status is now ${patch.status}.`
      );
    }
    await saveDb(db);
    return sanitizeUser(target);
  });
}

// --- JOINER PROFILES ---
export async function upsertJoinerProfile(
  input: Omit<JoinerProfile, "id"> & { id?: string }
): Promise<JoinerProfile> {
  if (isNeonConfigured()) return pgUpsertJoinerProfile(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const existing = db.joinerProfiles.find(
      (p) => p.id === input.id || p.userId === input.userId
    );
    if (existing) {
      Object.assign(existing, {
        ...input,
        id: existing.id,
      });
      await saveDb(db);
      return existing;
    }
    const created: JoinerProfile = {
      ...input,
      id: `jp-${crypto.randomUUID().slice(0, 8)}`,
    };
    db.joinerProfiles.unshift(created);
    await saveDb(db);
    return created;
  });
}

// --- JOBS, WORKER REQUESTS, APPLICATIONS, CANDIDATE MATCHES ---
export async function createJobListing(
  input: Omit<JobListing, "id" | "status" | "createdAt">
): Promise<JobListing> {
  if (isNeonConfigured()) return pgCreateJobListing(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const job: JobListing = {
      ...input,
      id: `job-${crypto.randomUUID().slice(0, 8)}`,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    db.jobs.unshift(job);
    pushNotification(
      db,
      "joiner",
      "New Job Posted",
      `${job.companyName} posted ${job.title} in ${job.location}.`
    );
    await saveDb(db);
    return job;
  });
}

export async function updateJobListing(
  jobId: string,
  patch: Partial<Pick<JobListing, "title" | "status" | "salaryMin" | "salaryMax" | "location" | "description">>
): Promise<JobListing | null> {
  if (isNeonConfigured()) return pgUpdateJobListing(jobId, patch);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const job = db.jobs.find((j) => j.id === jobId);
    if (!job) return null;
    if (patch.title !== undefined) job.title = patch.title.trim();
    if (patch.status !== undefined) job.status = patch.status as JobStatus;
    if (patch.salaryMin !== undefined) job.salaryMin = Number(patch.salaryMin);
    if (patch.salaryMax !== undefined) job.salaryMax = Number(patch.salaryMax);
    if (patch.location !== undefined) job.location = patch.location.trim();
    if (patch.description !== undefined) job.description = patch.description.trim();
    await saveDb(db);
    return job;
  });
}

export async function deleteJobListing(jobId: string): Promise<boolean> {
  if (isNeonConfigured()) return pgDeleteJobListing(jobId);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const prevLen = db.jobs.length;
    db.jobs = db.jobs.filter((j) => j.id !== jobId);
    if (db.jobs.length === prevLen) return false;
    await saveDb(db);
    return true;
  });
}

export async function createWorkerRequest(
  input: Omit<WorkerRequest, "id" | "status" | "createdAt">
): Promise<WorkerRequest> {
  if (isNeonConfigured()) return pgCreateWorkerRequest(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const req: WorkerRequest = {
      ...input,
      id: `wr-${crypto.randomUUID().slice(0, 8)}`,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    db.workerRequests.unshift(req);
    pushNotification(
      db,
      "broker",
      "New Employer Worker Request",
      `${req.companyName} requested ${req.headcount} worker(s) for ${req.title}.`
    );
    await saveDb(db);
    return req;
  });
}

export async function applyToJob(input: {
  jobId: string;
  joinerId: string;
  joinerName: string;
  expectedRate: number;
  coverNote: string;
}): Promise<JobApplication | null> {
  if (isNeonConfigured()) return pgApplyToJob(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const job = db.jobs.find((j) => j.id === input.jobId);
    if (!job) return null;
    const app: JobApplication = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      jobId: job.id,
      jobTitle: job.title,
      employerId: job.employerId,
      companyName: job.companyName,
      joinerId: input.joinerId,
      joinerName: input.joinerName.trim(),
      expectedRate: Number(input.expectedRate) || job.salaryMin,
      coverNote: input.coverNote.trim(),
      status: "applied",
      createdAt: new Date().toISOString(),
    };
    db.applications.unshift(app);
    pushNotification(
      db,
      "employer",
      "New Job Application",
      `${app.joinerName} applied for ${app.jobTitle}.`
    );
    await saveDb(db);
    return app;
  });
}

export async function updateApplicationStatus(
  appId: string,
  status: ApplicationStatus
): Promise<JobApplication | null> {
  if (isNeonConfigured()) return pgUpdateApplicationStatus(appId, status);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const app = db.applications.find((a) => a.id === appId);
    if (!app) return null;
    app.status = status;
    if (status === "hired") {
      const job = db.jobs.find((j) => j.id === app.jobId);
      if (job) job.status = "filled";
      pushNotification(
        db,
        "joiner",
        "Congratulations — Offer Confirmed",
        `${app.companyName} confirmed your hire for ${app.jobTitle}!`
      );
    }
    await saveDb(db);
    return app;
  });
}

export async function createCandidateMatch(input: {
  workerRequestId: string;
  brokerId: string;
  brokerName: string;
  joinerId: string;
  matchScore: number;
  proposedRate: number;
  brokerNotes: string;
}): Promise<CandidateMatch | null> {
  if (isNeonConfigured()) return pgCreateCandidateMatch(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const wr = db.workerRequests.find((r) => r.id === input.workerRequestId);
    const joiner = db.joinerProfiles.find(
      (j) => j.id === input.joinerId || j.userId === input.joinerId
    );
    if (!wr || !joiner) return null;
    wr.status = "matching";
    wr.brokerId = input.brokerId;

    const match: CandidateMatch = {
      id: `cm-${crypto.randomUUID().slice(0, 8)}`,
      workerRequestId: wr.id,
      requestTitle: wr.title,
      brokerId: input.brokerId,
      brokerName: input.brokerName,
      employerId: wr.employerId,
      companyName: wr.companyName,
      joinerId: joiner.userId,
      joinerName: joiner.name,
      matchScore: Math.min(100, Math.max(1, Number(input.matchScore) || 90)),
      proposedRate: Number(input.proposedRate) || joiner.expectedRate,
      rateUnit: wr.rateUnit,
      brokerNotes: input.brokerNotes.trim(),
      status: "recommended",
      createdAt: new Date().toISOString(),
    };
    db.candidateMatches.unshift(match);
    pushNotification(
      db,
      "employer",
      "Broker Candidate Recommendation",
      `${match.brokerName} recommended ${match.joinerName} (${match.matchScore}% match) for ${wr.title}.`
    );
    await saveDb(db);
    return match;
  });
}

export async function updateCandidateMatchStatus(
  matchId: string,
  status: CandidateMatchStatus
): Promise<{ match: CandidateMatch; transaction?: BrokerTransaction } | null> {
  if (isNeonConfigured()) return pgUpdateCandidateMatchStatus(matchId, status);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const match = db.candidateMatches.find((m) => m.id === matchId);
    if (!match) return null;
    match.status = status;

    let transaction: BrokerTransaction | undefined;
    if (status === "hired") {
      const wr = db.workerRequests.find((r) => r.id === match.workerRequestId);
      if (wr) wr.status = "fulfilled";

      const annualGross =
        match.rateUnit === "hour"
          ? match.proposedRate * 160 * 12
          : match.rateUnit === "month"
          ? match.proposedRate * 12
          : match.proposedRate;
      const feePercent = 10;
      const commissionAmount = Math.round((annualGross * feePercent) / 100);

      transaction = {
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        receiptNumber: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        market: "jobs",
        referenceId: match.id,
        title: `Employment Placement — ${match.requestTitle}`,
        brokerId: match.brokerId,
        brokerName: match.brokerName,
        providerName: match.companyName,
        seekerName: match.joinerName,
        grossAmount: Math.round(annualGross),
        feePercent,
        commissionAmount,
        paidAmount: 0,
        paymentStatus: "unpaid",
        status: "active",
        agreementSummary: `Placement confirmed for ${match.joinerName} at ${match.companyName}.`,
        createdAt: new Date().toISOString(),
      };
      db.transactions.unshift(transaction);
      pushNotification(
        db,
        "broker",
        "Placement Confirmed & Commission Recorded",
        `${match.companyName} hired ${match.joinerName}. Commission ${commissionAmount} recorded.`
      );
    }
    await saveDb(db);
    return { match, transaction };
  });
}

// --- PROPERTIES, INQUIRIES, FAVORITES, VERIFICATION ---
export async function createPropertyListing(
  input: Omit<
    PropertyListing,
    "id" | "verificationStatus" | "status" | "reportedCount" | "createdAt"
  >
): Promise<PropertyListing> {
  if (isNeonConfigured()) return pgCreatePropertyListing(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const prop: PropertyListing = {
      ...input,
      id: `prop-${crypto.randomUUID().slice(0, 8)}`,
      verificationStatus: "pending",
      status: "pending",
      reportedCount: 0,
      createdAt: new Date().toISOString(),
    };
    db.properties.unshift(prop);
    pushNotification(
      db,
      "verifier",
      "New Property Needs Verification",
      `${prop.ownerName} listed "${prop.title}" with doc ${prop.verificationDoc}.`
    );
    await saveDb(db);
    return prop;
  });
}

export async function updatePropertyListing(
  propertyId: string,
  patch: Partial<
    Pick<
      PropertyListing,
      | "title"
      | "price"
      | "status"
      | "brokerId"
      | "brokerName"
      | "verificationStatus"
      | "verificationNotes"
      | "reportedCount"
    >
  >
): Promise<PropertyListing | null> {
  if (isNeonConfigured()) return pgUpdatePropertyListing(propertyId, patch);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const prop = db.properties.find((p) => p.id === propertyId);
    if (!prop) return null;
    if (patch.title !== undefined) prop.title = patch.title.trim();
    if (patch.price !== undefined) prop.price = Number(patch.price);
    if (patch.status !== undefined) prop.status = patch.status as PropertyStatus;
    if (patch.brokerId !== undefined) prop.brokerId = patch.brokerId;
    if (patch.brokerName !== undefined) prop.brokerName = patch.brokerName;
    if (patch.verificationNotes !== undefined) {
      prop.verificationNotes = patch.verificationNotes.trim();
    }
    if (patch.reportedCount !== undefined) {
      prop.reportedCount = Number(patch.reportedCount);
    }
    if (patch.verificationStatus !== undefined) {
      prop.verificationStatus = patch.verificationStatus as VerificationStatus;
      if (patch.verificationStatus === "verified" && prop.status === "pending") {
        prop.status = "available";
      }
      pushNotification(
        db,
        "owner",
        `Property ${patch.verificationStatus}`,
        `"${prop.title}" was marked ${patch.verificationStatus} by verification desk.`
      );
    }
    await saveDb(db);
    return prop;
  });
}

export async function deletePropertyListing(propertyId: string): Promise<boolean> {
  if (isNeonConfigured()) return pgDeletePropertyListing(propertyId);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const prev = db.properties.length;
    db.properties = db.properties.filter((p) => p.id !== propertyId);
    if (db.properties.length === prev) return false;
    await saveDb(db);
    return true;
  });
}

export async function toggleFavoriteProperty(
  userId: string,
  propertyId: string
): Promise<string[]> {
  if (isNeonConfigured()) return pgToggleFavoriteProperty(userId, propertyId);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const current = db.favorites[userId] || [];
    const exists = current.includes(propertyId);
    const next = exists
      ? current.filter((id) => id !== propertyId)
      : [...current, propertyId];
    db.favorites[userId] = next;
    await saveDb(db);
    return next;
  });
}

export async function createPropertyInquiry(input: {
  propertyId: string;
  buyerId: string;
  buyerName: string;
  offerPrice: number;
  message: string;
}): Promise<PropertyInquiry | null> {
  if (isNeonConfigured()) return pgCreatePropertyInquiry(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const prop = db.properties.find((p) => p.id === input.propertyId);
    if (!prop) return null;
    const inquiry: PropertyInquiry = {
      id: `inq-${crypto.randomUUID().slice(0, 8)}`,
      propertyId: prop.id,
      propertyTitle: prop.title,
      listingType: prop.listingType,
      ownerId: prop.ownerId,
      ownerName: prop.ownerName,
      brokerId: prop.brokerId,
      brokerName: prop.brokerName || "Gabby Maddox",
      buyerId: input.buyerId,
      buyerName: input.buyerName.trim(),
      offerPrice: Number(input.offerPrice) || prop.price,
      message: input.message.trim(),
      status: "new",
      createdAt: new Date().toISOString(),
    };
    db.propertyInquiries.unshift(inquiry);
    pushNotification(
      db,
      "broker",
      "New Property Inquiry",
      `${inquiry.buyerName} inquired about "${prop.title}".`
    );
    await saveDb(db);
    return inquiry;
  });
}

export async function updatePropertyInquiryStatus(
  inquiryId: string,
  status: PropertyInquiry["status"]
): Promise<{ inquiry: PropertyInquiry; transaction?: BrokerTransaction } | null> {
  if (isNeonConfigured()) return pgUpdatePropertyInquiryStatus(inquiryId, status);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const inquiry = db.propertyInquiries.find((i) => i.id === inquiryId);
    if (!inquiry) return null;
    inquiry.status = status;

    let transaction: BrokerTransaction | undefined;
    if (status === "accepted") {
      const prop = db.properties.find((p) => p.id === inquiry.propertyId);
      if (prop) {
        prop.status = prop.listingType === "rent" ? "rented" : "sold";
      }
      const grossAmount =
        inquiry.listingType === "rent"
          ? inquiry.offerPrice * 12
          : inquiry.offerPrice;
      const feePercent = inquiry.listingType === "rent" ? 8 : 3;
      const commissionAmount = Math.round((grossAmount * feePercent) / 100);

      transaction = {
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        receiptNumber: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        market: "properties",
        referenceId: inquiry.id,
        title: `${inquiry.listingType === "rent" ? "Lease Agreement" : "Property Sale"} — ${inquiry.propertyTitle}`,
        brokerId: inquiry.brokerId || "usr-broker-1",
        brokerName: inquiry.brokerName || "Gabby Maddox",
        providerName: inquiry.ownerName,
        seekerName: inquiry.buyerName,
        grossAmount: Math.round(grossAmount),
        feePercent,
        commissionAmount,
        paidAmount: 0,
        paymentStatus: "unpaid",
        status: "active",
        agreementSummary: `${inquiry.listingType === "rent" ? "12-month rental agreement" : "Purchase agreement"} accepted at $${inquiry.offerPrice.toLocaleString()}.`,
        createdAt: new Date().toISOString(),
      };
      db.transactions.unshift(transaction);
      pushNotification(
        db,
        "buyer",
        "Property Inquiry Accepted",
        `Your offer on "${inquiry.propertyTitle}" was accepted. Receipt ${transaction.receiptNumber} generated.`
      );
    }

    await saveDb(db);
    return { inquiry, transaction };
  });
}

// --- APPOINTMENTS, TRANSACTIONS, MESSAGES, NOTIFICATIONS, REVIEWS ---
export async function createAppointment(
  input: Omit<Appointment, "id" | "status">
): Promise<Appointment> {
  if (isNeonConfigured()) return pgCreateAppointment(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const apt: Appointment = {
      ...input,
      id: `apt-${crypto.randomUUID().slice(0, 8)}`,
      status: "scheduled",
    };
    db.appointments.unshift(apt);
    pushNotification(
      db,
      "all",
      apt.kind === "interview" ? "Interview Scheduled" : "Property Visit Scheduled",
      `${apt.title} on ${apt.scheduledAt} (${apt.partyAName} & ${apt.partyBName}).`
    );
    await saveDb(db);
    return apt;
  });
}

export async function updateAppointmentStatus(
  aptId: string,
  status: Appointment["status"]
): Promise<Appointment | null> {
  if (isNeonConfigured()) return pgUpdateAppointmentStatus(aptId, status);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const apt = db.appointments.find((a) => a.id === aptId);
    if (!apt) return null;
    apt.status = status;
    await saveDb(db);
    return apt;
  });
}

export async function createTransaction(
  input: Omit<
    BrokerTransaction,
    "id" | "receiptNumber" | "commissionAmount" | "createdAt"
  >
): Promise<BrokerTransaction> {
  if (isNeonConfigured()) return pgCreateTransaction(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const commissionAmount = Math.round(
      (input.grossAmount * input.feePercent) / 100
    );
    const tx: BrokerTransaction = {
      ...input,
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      receiptNumber: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      commissionAmount,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    await saveDb(db);
    return tx;
  });
}

export async function updateTransactionPayment(
  txId: string,
  patch: {
    paidAmount?: number;
    paymentStatus?: PaymentStatus;
    status?: BrokerTransaction["status"];
  }
): Promise<BrokerTransaction | null> {
  if (isNeonConfigured()) return pgUpdateTransactionPayment(txId, patch);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const tx = db.transactions.find((t) => t.id === txId);
    if (!tx) return null;
    if (patch.paidAmount !== undefined) {
      tx.paidAmount = Math.max(0, Number(patch.paidAmount));
      if (tx.paidAmount >= tx.commissionAmount) {
        tx.paymentStatus = "paid";
        tx.status = "completed";
      } else if (tx.paidAmount > 0) {
        tx.paymentStatus = "partial";
      } else {
        tx.paymentStatus = "unpaid";
      }
    }
    if (patch.paymentStatus !== undefined) tx.paymentStatus = patch.paymentStatus;
    if (patch.status !== undefined) tx.status = patch.status;
    await saveDb(db);
    return tx;
  });
}

export async function sendMessage(
  input: Omit<ChatMessage, "id" | "createdAt">
): Promise<ChatMessage> {
  if (isNeonConfigured()) return pgSendMessage(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const msg: ChatMessage = {
      ...input,
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    };
    db.messages.push(msg);
    await saveDb(db);
    return msg;
  });
}

export async function markNotificationsRead(role?: UserRole): Promise<SystemNotification[]> {
  if (isNeonConfigured()) return pgMarkNotificationsRead(role);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    db.notifications = db.notifications.map((n) => {
      if (!role || n.targetRole === "all" || n.targetRole === role) {
        return { ...n, read: true };
      }
      return n;
    });
    await saveDb(db);
    return db.notifications;
  });
}

export async function addReview(
  input: Omit<ReviewRecord, "id" | "createdAt">
): Promise<ReviewRecord> {
  if (isNeonConfigured()) return pgAddReview(input);
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const review: ReviewRecord = {
      ...input,
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    await saveDb(db);
    return review;
  });
}
