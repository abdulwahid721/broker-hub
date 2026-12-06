import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { hashPassword, sanitizeUser, verifyPassword, type SafeUser } from "./auth";
import { createSeedDatabase } from "./seed";
import type { SafeBrokerSnapshot } from "./store";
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

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return neon(url);
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    organization TEXT,
    phone TEXT,
    location TEXT NOT NULL,
    bio TEXT NOT NULL,
    experience_years INTEGER,
    status TEXT NOT NULL DEFAULT 'verified',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS joiner_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    headline TEXT NOT NULL,
    location TEXT NOT NULL,
    education TEXT NOT NULL,
    experience_years INTEGER NOT NULL DEFAULT 0,
    skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    languages JSONB NOT NULL DEFAULT '[]'::jsonb,
    cv_file_name TEXT NOT NULL,
    expected_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
    rate_unit TEXT NOT NULL DEFAULT 'year',
    availability TEXT NOT NULL DEFAULT 'Immediate'
  )`,
  `CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    employer_id TEXT NOT NULL,
    company_name TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    location TEXT NOT NULL,
    arrangement TEXT NOT NULL,
    salary_min DOUBLE PRECISION NOT NULL DEFAULT 0,
    salary_max DOUBLE PRECISION NOT NULL DEFAULT 0,
    rate_unit TEXT NOT NULL DEFAULT 'year',
    vacancies INTEGER NOT NULL DEFAULT 1,
    requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS worker_requests (
    id TEXT PRIMARY KEY,
    employer_id TEXT NOT NULL,
    company_name TEXT NOT NULL,
    broker_id TEXT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    location TEXT NOT NULL,
    headcount INTEGER NOT NULL DEFAULT 1,
    budget_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
    rate_unit TEXT NOT NULL DEFAULT 'year',
    requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
    notes TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    job_title TEXT NOT NULL,
    employer_id TEXT NOT NULL,
    company_name TEXT NOT NULL,
    joiner_id TEXT NOT NULL,
    joiner_name TEXT NOT NULL,
    expected_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
    cover_note TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'applied',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS candidate_matches (
    id TEXT PRIMARY KEY,
    worker_request_id TEXT NOT NULL,
    request_title TEXT NOT NULL,
    broker_id TEXT NOT NULL,
    broker_name TEXT NOT NULL,
    employer_id TEXT NOT NULL,
    company_name TEXT NOT NULL,
    joiner_id TEXT NOT NULL,
    joiner_name TEXT NOT NULL,
    match_score INTEGER NOT NULL DEFAULT 90,
    proposed_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
    rate_unit TEXT NOT NULL DEFAULT 'year',
    broker_notes TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'recommended',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS properties (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    broker_id TEXT,
    broker_name TEXT,
    title TEXT NOT NULL,
    listing_type TEXT NOT NULL,
    property_type TEXT NOT NULL,
    location TEXT NOT NULL,
    map_x INTEGER NOT NULL DEFAULT 50,
    map_y INTEGER NOT NULL DEFAULT 50,
    price DOUBLE PRECISION NOT NULL DEFAULT 0,
    price_unit TEXT NOT NULL DEFAULT 'month',
    bedrooms INTEGER NOT NULL DEFAULT 0,
    bathrooms INTEGER NOT NULL DEFAULT 1,
    area_sqft INTEGER NOT NULL DEFAULT 900,
    image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    video_url TEXT,
    verification_doc TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'pending',
    verification_notes TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    reported_count INTEGER NOT NULL DEFAULT 0,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS property_inquiries (
    id TEXT PRIMARY KEY,
    property_id TEXT NOT NULL,
    property_title TEXT NOT NULL,
    listing_type TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    broker_id TEXT,
    broker_name TEXT,
    buyer_id TEXT NOT NULL,
    buyer_name TEXT NOT NULL,
    offer_price DOUBLE PRECISION NOT NULL DEFAULT 0,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS favorites (
    user_id TEXT NOT NULL,
    property_id TEXT NOT NULL,
    PRIMARY KEY (user_id, property_id)
  )`,
  `CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    reference_id TEXT NOT NULL,
    title TEXT NOT NULL,
    broker_id TEXT NOT NULL,
    broker_name TEXT NOT NULL,
    party_a_name TEXT NOT NULL,
    party_b_name TEXT NOT NULL,
    scheduled_at TEXT NOT NULL,
    location_or_link TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'scheduled',
    notes TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    receipt_number TEXT NOT NULL UNIQUE,
    market TEXT NOT NULL,
    reference_id TEXT NOT NULL,
    title TEXT NOT NULL,
    broker_id TEXT NOT NULL,
    broker_name TEXT NOT NULL,
    provider_name TEXT NOT NULL,
    seeker_name TEXT NOT NULL,
    gross_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    fee_percent DOUBLE PRECISION NOT NULL DEFAULT 10,
    commission_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    paid_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    status TEXT NOT NULL DEFAULT 'active',
    agreement_summary TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    channel_key TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    sender_role TEXT NOT NULL,
    recipient_label TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    target_role TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    target_name TEXT NOT NULL,
    target_role TEXT NOT NULL,
    author_name TEXT NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
];

let initPromise: Promise<void> | null = null;

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

async function seedAllTables(db: BrokerDatabase) {
  const sql = getSql();
  for (const u of db.users) {
    await sql`
      INSERT INTO users (id, name, email, password_hash, role, organization, phone, location, bio, experience_years, status, created_at)
      VALUES (${u.id}, ${u.name}, ${u.email}, ${u.passwordHash}, ${u.role}, ${u.organization ?? null}, ${u.phone ?? null}, ${u.location}, ${u.bio}, ${u.experienceYears ?? null}, ${u.status}, ${u.createdAt})
    `;
  }
  for (const jp of db.joinerProfiles) {
    await sql`
      INSERT INTO joiner_profiles (id, user_id, name, headline, location, education, experience_years, skills, languages, cv_file_name, expected_rate, rate_unit, availability)
      VALUES (${jp.id}, ${jp.userId}, ${jp.name}, ${jp.headline}, ${jp.location}, ${jp.education}, ${jp.experienceYears}, ${JSON.stringify(jp.skills)}::jsonb, ${JSON.stringify(jp.languages)}::jsonb, ${jp.cvFileName}, ${jp.expectedRate}, ${jp.rateUnit}, ${jp.availability})
    `;
  }
  for (const j of db.jobs) {
    await sql`
      INSERT INTO jobs (id, employer_id, company_name, title, category, location, arrangement, salary_min, salary_max, rate_unit, vacancies, requirements, description, status, created_at)
      VALUES (${j.id}, ${j.employerId}, ${j.companyName}, ${j.title}, ${j.category}, ${j.location}, ${j.arrangement}, ${j.salaryMin}, ${j.salaryMax}, ${j.rateUnit}, ${j.vacancies}, ${JSON.stringify(j.requirements)}::jsonb, ${j.description}, ${j.status}, ${j.createdAt})
    `;
  }
  for (const wr of db.workerRequests) {
    await sql`
      INSERT INTO worker_requests (id, employer_id, company_name, broker_id, title, category, location, headcount, budget_rate, rate_unit, requirements, notes, status, created_at)
      VALUES (${wr.id}, ${wr.employerId}, ${wr.companyName}, ${wr.brokerId ?? null}, ${wr.title}, ${wr.category}, ${wr.location}, ${wr.headcount}, ${wr.budgetRate}, ${wr.rateUnit}, ${JSON.stringify(wr.requirements)}::jsonb, ${wr.notes}, ${wr.status}, ${wr.createdAt})
    `;
  }
  for (const a of db.applications) {
    await sql`
      INSERT INTO applications (id, job_id, job_title, employer_id, company_name, joiner_id, joiner_name, expected_rate, cover_note, status, created_at)
      VALUES (${a.id}, ${a.jobId}, ${a.jobTitle}, ${a.employerId}, ${a.companyName}, ${a.joinerId}, ${a.joinerName}, ${a.expectedRate}, ${a.coverNote}, ${a.status}, ${a.createdAt})
    `;
  }
  for (const cm of db.candidateMatches) {
    await sql`
      INSERT INTO candidate_matches (id, worker_request_id, request_title, broker_id, broker_name, employer_id, company_name, joiner_id, joiner_name, match_score, proposed_rate, rate_unit, broker_notes, status, created_at)
      VALUES (${cm.id}, ${cm.workerRequestId}, ${cm.requestTitle}, ${cm.brokerId}, ${cm.brokerName}, ${cm.employerId}, ${cm.companyName}, ${cm.joinerId}, ${cm.joinerName}, ${cm.matchScore}, ${cm.proposedRate}, ${cm.rateUnit}, ${cm.brokerNotes}, ${cm.status}, ${cm.createdAt})
    `;
  }
  for (const p of db.properties) {
    await sql`
      INSERT INTO properties (id, owner_id, owner_name, broker_id, broker_name, title, listing_type, property_type, location, map_x, map_y, price, price_unit, bedrooms, bathrooms, area_sqft, image_urls, video_url, verification_doc, verification_status, verification_notes, status, reported_count, description, created_at)
      VALUES (${p.id}, ${p.ownerId}, ${p.ownerName}, ${p.brokerId ?? null}, ${p.brokerName ?? null}, ${p.title}, ${p.listingType}, ${p.propertyType}, ${p.location}, ${p.mapX}, ${p.mapY}, ${p.price}, ${p.priceUnit}, ${p.bedrooms}, ${p.bathrooms}, ${p.areaSqft}, ${JSON.stringify(p.imageUrls)}::jsonb, ${p.videoUrl ?? null}, ${p.verificationDoc}, ${p.verificationStatus}, ${p.verificationNotes ?? null}, ${p.status}, ${p.reportedCount}, ${p.description}, ${p.createdAt})
    `;
  }
  for (const inq of db.propertyInquiries) {
    await sql`
      INSERT INTO property_inquiries (id, property_id, property_title, listing_type, owner_id, owner_name, broker_id, broker_name, buyer_id, buyer_name, offer_price, message, status, created_at)
      VALUES (${inq.id}, ${inq.propertyId}, ${inq.propertyTitle}, ${inq.listingType}, ${inq.ownerId}, ${inq.ownerName}, ${inq.brokerId ?? null}, ${inq.brokerName ?? null}, ${inq.buyerId}, ${inq.buyerName}, ${inq.offerPrice}, ${inq.message}, ${inq.status}, ${inq.createdAt})
    `;
  }
  for (const [userId, propIds] of Object.entries(db.favorites)) {
    for (const propertyId of propIds) {
      await sql`
        INSERT INTO favorites (user_id, property_id) VALUES (${userId}, ${propertyId})
        ON CONFLICT DO NOTHING
      `;
    }
  }
  for (const apt of db.appointments) {
    await sql`
      INSERT INTO appointments (id, kind, reference_id, title, broker_id, broker_name, party_a_name, party_b_name, scheduled_at, location_or_link, status, notes)
      VALUES (${apt.id}, ${apt.kind}, ${apt.referenceId}, ${apt.title}, ${apt.brokerId}, ${apt.brokerName}, ${apt.partyAName}, ${apt.partyBName}, ${apt.scheduledAt}, ${apt.locationOrLink}, ${apt.status}, ${apt.notes})
    `;
  }
  for (const tx of db.transactions) {
    await sql`
      INSERT INTO transactions (id, receipt_number, market, reference_id, title, broker_id, broker_name, provider_name, seeker_name, gross_amount, fee_percent, commission_amount, paid_amount, payment_status, status, agreement_summary, created_at)
      VALUES (${tx.id}, ${tx.receiptNumber}, ${tx.market}, ${tx.referenceId}, ${tx.title}, ${tx.brokerId}, ${tx.brokerName}, ${tx.providerName}, ${tx.seekerName}, ${tx.grossAmount}, ${tx.feePercent}, ${tx.commissionAmount}, ${tx.paidAmount}, ${tx.paymentStatus}, ${tx.status}, ${tx.agreementSummary}, ${tx.createdAt})
    `;
  }
  for (const m of db.messages) {
    await sql`
      INSERT INTO messages (id, channel_key, sender_id, sender_name, sender_role, recipient_label, text, created_at)
      VALUES (${m.id}, ${m.channelKey}, ${m.senderId}, ${m.senderName}, ${m.senderRole}, ${m.recipientLabel}, ${m.text}, ${m.createdAt})
    `;
  }
  for (const n of db.notifications) {
    await sql`
      INSERT INTO notifications (id, target_role, title, body, read, created_at)
      VALUES (${n.id}, ${n.targetRole}, ${n.title}, ${n.body}, ${n.read}, ${n.createdAt})
    `;
  }
  for (const r of db.reviews) {
    await sql`
      INSERT INTO reviews (id, target_name, target_role, author_name, rating, comment, created_at)
      VALUES (${r.id}, ${r.targetName}, ${r.targetRole}, ${r.authorName}, ${r.rating}, ${r.comment}, ${r.createdAt})
    `;
  }
}

export async function ensurePgReady(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const sql = getSql();
      for (const stmt of SCHEMA_STATEMENTS) {
        await sql.query(stmt);
      }
      const existing = await sql`SELECT COUNT(*)::int AS cnt FROM users`;
      const count = Number(existing[0]?.cnt ?? 0);
      if (count === 0) {
        await seedAllTables(createSeedDatabase());
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function addPgNotification(
  targetRole: SystemNotification["targetRole"],
  title: string,
  body: string
) {
  const sql = getSql();
  await sql`
    INSERT INTO notifications (id, target_role, title, body, read, created_at)
    VALUES (${`notif-${crypto.randomUUID().slice(0, 8)}`}, ${targetRole}, ${title}, ${body}, false, ${new Date().toISOString()})
  `;
}

function mapUserRow(r: Record<string, unknown>): UserAccount {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    passwordHash: String(r.password_hash),
    role: r.role as UserRole,
    organization: r.organization ? String(r.organization) : undefined,
    phone: r.phone ? String(r.phone) : undefined,
    location: String(r.location),
    bio: String(r.bio),
    experienceYears: r.experience_years != null ? Number(r.experience_years) : undefined,
    status: r.status as AccountStatus,
    createdAt: toIso(r.created_at),
  };
}

export async function pgGetSnapshot(): Promise<SafeBrokerSnapshot> {
  await ensurePgReady();
  const sql = getSql();
  const [
    userRows,
    jpRows,
    jobRows,
    wrRows,
    appRows,
    cmRows,
    propRows,
    inqRows,
    favRows,
    aptRows,
    txRows,
    msgRows,
    notifRows,
    revRows,
  ] = await Promise.all([
    sql`SELECT * FROM users ORDER BY created_at DESC`,
    sql`SELECT * FROM joiner_profiles`,
    sql`SELECT * FROM jobs ORDER BY created_at DESC`,
    sql`SELECT * FROM worker_requests ORDER BY created_at DESC`,
    sql`SELECT * FROM applications ORDER BY created_at DESC`,
    sql`SELECT * FROM candidate_matches ORDER BY created_at DESC`,
    sql`SELECT * FROM properties ORDER BY created_at DESC`,
    sql`SELECT * FROM property_inquiries ORDER BY created_at DESC`,
    sql`SELECT * FROM favorites`,
    sql`SELECT * FROM appointments ORDER BY scheduled_at ASC`,
    sql`SELECT * FROM transactions ORDER BY created_at DESC`,
    sql`SELECT * FROM messages ORDER BY created_at ASC`,
    sql`SELECT * FROM notifications ORDER BY created_at DESC`,
    sql`SELECT * FROM reviews ORDER BY created_at DESC`,
  ]);

  const favorites: Record<string, string[]> = {};
  for (const row of favRows) {
    const uid = String(row.user_id);
    const pid = String(row.property_id);
    favorites[uid] = favorites[uid] || [];
    favorites[uid].push(pid);
  }

  return {
    users: userRows.map(mapUserRow).map(sanitizeUser),
    joinerProfiles: jpRows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      name: String(r.name),
      headline: String(r.headline),
      location: String(r.location),
      education: String(r.education),
      experienceYears: Number(r.experience_years),
      skills: parseJsonArray(r.skills),
      languages: parseJsonArray(r.languages),
      cvFileName: String(r.cv_file_name),
      expectedRate: Number(r.expected_rate),
      rateUnit: r.rate_unit as JoinerProfile["rateUnit"],
      availability: String(r.availability),
    })),
    jobs: jobRows.map((r) => ({
      id: String(r.id),
      employerId: String(r.employer_id),
      companyName: String(r.company_name),
      title: String(r.title),
      category: String(r.category),
      location: String(r.location),
      arrangement: String(r.arrangement),
      salaryMin: Number(r.salary_min),
      salaryMax: Number(r.salary_max),
      rateUnit: r.rate_unit as JobListing["rateUnit"],
      vacancies: Number(r.vacancies),
      requirements: parseJsonArray(r.requirements),
      description: String(r.description),
      status: r.status as JobStatus,
      createdAt: toIso(r.created_at),
    })),
    workerRequests: wrRows.map((r) => ({
      id: String(r.id),
      employerId: String(r.employer_id),
      companyName: String(r.company_name),
      brokerId: r.broker_id ? String(r.broker_id) : undefined,
      title: String(r.title),
      category: String(r.category),
      location: String(r.location),
      headcount: Number(r.headcount),
      budgetRate: Number(r.budget_rate),
      rateUnit: r.rate_unit as WorkerRequest["rateUnit"],
      requirements: parseJsonArray(r.requirements),
      notes: String(r.notes),
      status: r.status as WorkerRequest["status"],
      createdAt: toIso(r.created_at),
    })),
    applications: appRows.map((r) => ({
      id: String(r.id),
      jobId: String(r.job_id),
      jobTitle: String(r.job_title),
      employerId: String(r.employer_id),
      companyName: String(r.company_name),
      joinerId: String(r.joiner_id),
      joinerName: String(r.joiner_name),
      expectedRate: Number(r.expected_rate),
      coverNote: String(r.cover_note),
      status: r.status as ApplicationStatus,
      createdAt: toIso(r.created_at),
    })),
    candidateMatches: cmRows.map((r) => ({
      id: String(r.id),
      workerRequestId: String(r.worker_request_id),
      requestTitle: String(r.request_title),
      brokerId: String(r.broker_id),
      brokerName: String(r.broker_name),
      employerId: String(r.employer_id),
      companyName: String(r.company_name),
      joinerId: String(r.joiner_id),
      joinerName: String(r.joiner_name),
      matchScore: Number(r.match_score),
      proposedRate: Number(r.proposed_rate),
      rateUnit: r.rate_unit as CandidateMatch["rateUnit"],
      brokerNotes: String(r.broker_notes),
      status: r.status as CandidateMatchStatus,
      createdAt: toIso(r.created_at),
    })),
    properties: propRows.map((r) => ({
      id: String(r.id),
      ownerId: String(r.owner_id),
      ownerName: String(r.owner_name),
      brokerId: r.broker_id ? String(r.broker_id) : undefined,
      brokerName: r.broker_name ? String(r.broker_name) : undefined,
      title: String(r.title),
      listingType: r.listing_type as PropertyListing["listingType"],
      propertyType: r.property_type as PropertyListing["propertyType"],
      location: String(r.location),
      mapX: Number(r.map_x),
      mapY: Number(r.map_y),
      price: Number(r.price),
      priceUnit: r.price_unit as PropertyListing["priceUnit"],
      bedrooms: Number(r.bedrooms),
      bathrooms: Number(r.bathrooms),
      areaSqft: Number(r.area_sqft),
      imageUrls: parseJsonArray(r.image_urls),
      videoUrl: r.video_url ? String(r.video_url) : undefined,
      verificationDoc: String(r.verification_doc),
      verificationStatus: r.verification_status as VerificationStatus,
      verificationNotes: r.verification_notes ? String(r.verification_notes) : undefined,
      status: r.status as PropertyStatus,
      reportedCount: Number(r.reported_count),
      description: String(r.description),
      createdAt: toIso(r.created_at),
    })),
    propertyInquiries: inqRows.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      propertyTitle: String(r.property_title),
      listingType: r.listing_type as PropertyInquiry["listingType"],
      ownerId: String(r.owner_id),
      ownerName: String(r.owner_name),
      brokerId: r.broker_id ? String(r.broker_id) : undefined,
      brokerName: r.broker_name ? String(r.broker_name) : undefined,
      buyerId: String(r.buyer_id),
      buyerName: String(r.buyer_name),
      offerPrice: Number(r.offer_price),
      message: String(r.message),
      status: r.status as PropertyInquiry["status"],
      createdAt: toIso(r.created_at),
    })),
    favorites,
    appointments: aptRows.map((r) => ({
      id: String(r.id),
      kind: r.kind as Appointment["kind"],
      referenceId: String(r.reference_id),
      title: String(r.title),
      brokerId: String(r.broker_id),
      brokerName: String(r.broker_name),
      partyAName: String(r.party_a_name),
      partyBName: String(r.party_b_name),
      scheduledAt: String(r.scheduled_at),
      locationOrLink: String(r.location_or_link),
      status: r.status as Appointment["status"],
      notes: String(r.notes),
    })),
    transactions: txRows.map((r) => ({
      id: String(r.id),
      receiptNumber: String(r.receipt_number),
      market: r.market as BrokerTransaction["market"],
      referenceId: String(r.reference_id),
      title: String(r.title),
      brokerId: String(r.broker_id),
      brokerName: String(r.broker_name),
      providerName: String(r.provider_name),
      seekerName: String(r.seeker_name),
      grossAmount: Number(r.gross_amount),
      feePercent: Number(r.fee_percent),
      commissionAmount: Number(r.commission_amount),
      paidAmount: Number(r.paid_amount),
      paymentStatus: r.payment_status as PaymentStatus,
      status: r.status as BrokerTransaction["status"],
      agreementSummary: String(r.agreement_summary),
      createdAt: toIso(r.created_at),
    })),
    messages: msgRows.map((r) => ({
      id: String(r.id),
      channelKey: String(r.channel_key),
      senderId: String(r.sender_id),
      senderName: String(r.sender_name),
      senderRole: r.sender_role as UserRole,
      recipientLabel: String(r.recipient_label),
      text: String(r.text),
      createdAt: toIso(r.created_at),
    })),
    notifications: notifRows.map((r) => ({
      id: String(r.id),
      targetRole: r.target_role as SystemNotification["targetRole"],
      title: String(r.title),
      body: String(r.body),
      read: Boolean(r.read),
      createdAt: toIso(r.created_at),
    })),
    reviews: revRows.map((r) => ({
      id: String(r.id),
      targetName: String(r.target_name),
      targetRole: r.target_role as UserRole,
      authorName: String(r.author_name),
      rating: Number(r.rating),
      comment: String(r.comment),
      createdAt: toIso(r.created_at),
    })),
  };
}

export async function pgResetDatabase(): Promise<SafeBrokerSnapshot> {
  await ensurePgReady();
  const sql = getSql();
  const tables = [
    "reviews",
    "notifications",
    "messages",
    "transactions",
    "appointments",
    "favorites",
    "property_inquiries",
    "properties",
    "candidate_matches",
    "applications",
    "worker_requests",
    "jobs",
    "joiner_profiles",
    "users",
  ];
  for (const t of tables) {
    await sql.query(`TRUNCATE TABLE ${t} CASCADE`);
  }
  await seedAllTables(createSeedDatabase());
  return pgGetSnapshot();
}

export async function pgRegisterUser(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  organization?: string;
  location: string;
  bio: string;
}): Promise<{ user?: SafeUser; error?: string }> {
  await ensurePgReady();
  const sql = getSql();
  const email = input.email.trim().toLowerCase();
  const dup = await sql`SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1`;
  if (dup.length > 0) {
    return { error: "An account with this email already exists." };
  }
  const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const status: AccountStatus = input.role === "admin" ? "verified" : "pending";
  const createdAt = new Date().toISOString();
  const passwordHash = hashPassword(input.password);

  await sql`
    INSERT INTO users (id, name, email, password_hash, role, organization, location, bio, status, created_at)
    VALUES (${id}, ${input.name.trim()}, ${email}, ${passwordHash}, ${input.role}, ${input.organization?.trim() || null}, ${input.location.trim() || "Remote"}, ${input.bio.trim() || "New NexusBroker member."}, ${status}, ${createdAt})
  `;

  if (input.role === "joiner") {
    await sql`
      INSERT INTO joiner_profiles (id, user_id, name, headline, location, education, experience_years, skills, languages, cv_file_name, expected_rate, rate_unit, availability)
      VALUES (${`jp-${crypto.randomUUID().slice(0, 8)}`}, ${id}, ${input.name.trim()}, ${input.bio.trim() || "Available Joiner"}, ${input.location.trim() || "Remote"}, ${"Add education in profile"}, 1, ${JSON.stringify(["Communication"])}::jsonb, ${JSON.stringify(["English"])}::jsonb, ${"Resume_Pending.pdf"}, 65000, ${"year"}, ${"Immediate"})
    `;
  }
  if (status === "pending") {
    await addPgNotification(
      "admin",
      `New ${input.role} awaiting verification`,
      `${input.name.trim()} (${email}) registered and needs admin approval.`
    );
  }
  const rows = await sql`SELECT * FROM users WHERE id = ${id}`;
  return { user: sanitizeUser(mapUserRow(rows[0])) };
}

export async function pgLoginUser(
  email: string,
  password: string
): Promise<{ user?: SafeUser; error?: string }> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM users WHERE LOWER(email) = ${email.trim().toLowerCase()} LIMIT 1`;
  if (rows.length === 0) return { error: "Invalid email or password." };
  const user = mapUserRow(rows[0]);
  if (!verifyPassword(password, user.passwordHash)) {
    return { error: "Invalid email or password." };
  }
  if (user.status === "pending") {
    return { error: "Your account is pending Administrator verification. Please wait for an admin to approve your account." };
  }
  if (user.status === "suspended") {
    return { error: "This account is currently suspended." };
  }
  return { user: sanitizeUser(user) };
}

export async function pgResetUserPassword(
  email: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`SELECT id FROM users WHERE LOWER(email) = ${email.trim().toLowerCase()} LIMIT 1`;
  if (rows.length === 0) return { ok: false, error: "No account found for that email." };
  await sql`UPDATE users SET password_hash = ${hashPassword(newPassword)} WHERE id = ${String(rows[0].id)}`;
  return { ok: true };
}

export async function pgUpdateUserAccount(
  userId: string,
  patch: Partial<Pick<UserAccount, "name" | "location" | "bio" | "phone" | "organization" | "status">>
): Promise<SafeUser | null> {
  await ensurePgReady();
  const sql = getSql();
  const existing = await sql`SELECT * FROM users WHERE id = ${userId}`;
  if (existing.length === 0) return null;
  const cur = mapUserRow(existing[0]);

  const nextName = patch.name !== undefined ? patch.name.trim() : cur.name;
  const nextLoc = patch.location !== undefined ? patch.location.trim() : cur.location;
  const nextBio = patch.bio !== undefined ? patch.bio.trim() : cur.bio;
  const nextPhone = patch.phone !== undefined ? patch.phone.trim() : cur.phone ?? null;
  const nextOrg = patch.organization !== undefined ? patch.organization.trim() : cur.organization ?? null;
  const nextStatus = patch.status ?? cur.status;

  await sql`
    UPDATE users
    SET name = ${nextName}, location = ${nextLoc}, bio = ${nextBio}, phone = ${nextPhone}, organization = ${nextOrg}, status = ${nextStatus}
    WHERE id = ${userId}
  `;
  if (patch.status !== undefined) {
    await addPgNotification(
      cur.role,
      "Account Status Updated",
      `Your account (${nextName}) status is now ${patch.status}.`
    );
  }
  const updated = await sql`SELECT * FROM users WHERE id = ${userId}`;
  return sanitizeUser(mapUserRow(updated[0]));
}

export async function pgUpsertJoinerProfile(
  input: Omit<JoinerProfile, "id"> & { id?: string }
): Promise<JoinerProfile> {
  await ensurePgReady();
  const sql = getSql();
  const existing = await sql`
    SELECT id FROM joiner_profiles WHERE id = ${input.id ?? ""} OR user_id = ${input.userId} LIMIT 1
  `;
  const id = existing.length > 0 ? String(existing[0].id) : `jp-${crypto.randomUUID().slice(0, 8)}`;
  if (existing.length > 0) {
    await sql`
      UPDATE joiner_profiles
      SET name = ${input.name}, headline = ${input.headline}, location = ${input.location},
          education = ${input.education}, experience_years = ${input.experienceYears},
          skills = ${JSON.stringify(input.skills)}::jsonb, languages = ${JSON.stringify(input.languages)}::jsonb,
          cv_file_name = ${input.cvFileName}, expected_rate = ${input.expectedRate},
          rate_unit = ${input.rateUnit}, availability = ${input.availability}
      WHERE id = ${id}
    `;
  } else {
    await sql`
      INSERT INTO joiner_profiles (id, user_id, name, headline, location, education, experience_years, skills, languages, cv_file_name, expected_rate, rate_unit, availability)
      VALUES (${id}, ${input.userId}, ${input.name}, ${input.headline}, ${input.location}, ${input.education}, ${input.experienceYears}, ${JSON.stringify(input.skills)}::jsonb, ${JSON.stringify(input.languages)}::jsonb, ${input.cvFileName}, ${input.expectedRate}, ${input.rateUnit}, ${input.availability})
    `;
  }
  return { ...input, id };
}

export async function pgCreateJobListing(
  input: Omit<JobListing, "id" | "status" | "createdAt">
): Promise<JobListing> {
  await ensurePgReady();
  const sql = getSql();
  const job: JobListing = {
    ...input,
    id: `job-${crypto.randomUUID().slice(0, 8)}`,
    status: "open",
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO jobs (id, employer_id, company_name, title, category, location, arrangement, salary_min, salary_max, rate_unit, vacancies, requirements, description, status, created_at)
    VALUES (${job.id}, ${job.employerId}, ${job.companyName}, ${job.title}, ${job.category}, ${job.location}, ${job.arrangement}, ${job.salaryMin}, ${job.salaryMax}, ${job.rateUnit}, ${job.vacancies}, ${JSON.stringify(job.requirements)}::jsonb, ${job.description}, ${job.status}, ${job.createdAt})
  `;
  await addPgNotification("joiner", "New Job Posted", `${job.companyName} posted ${job.title} in ${job.location}.`);
  return job;
}

export async function pgUpdateJobListing(
  jobId: string,
  patch: Partial<Pick<JobListing, "title" | "status" | "salaryMin" | "salaryMax" | "location" | "description">>
): Promise<JobListing | null> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM jobs WHERE id = ${jobId}`;
  if (rows.length === 0) return null;
  const r = rows[0];
  const next = {
    title: patch.title !== undefined ? patch.title.trim() : String(r.title),
    status: (patch.status ?? r.status) as JobStatus,
    salaryMin: patch.salaryMin !== undefined ? Number(patch.salaryMin) : Number(r.salary_min),
    salaryMax: patch.salaryMax !== undefined ? Number(patch.salaryMax) : Number(r.salary_max),
    location: patch.location !== undefined ? patch.location.trim() : String(r.location),
    description: patch.description !== undefined ? patch.description.trim() : String(r.description),
  };
  await sql`
    UPDATE jobs SET title = ${next.title}, status = ${next.status}, salary_min = ${next.salaryMin}, salary_max = ${next.salaryMax}, location = ${next.location}, description = ${next.description}
    WHERE id = ${jobId}
  `;
  return {
    id: String(r.id),
    employerId: String(r.employer_id),
    companyName: String(r.company_name),
    category: String(r.category),
    arrangement: String(r.arrangement),
    rateUnit: r.rate_unit as JobListing["rateUnit"],
    vacancies: Number(r.vacancies),
    requirements: parseJsonArray(r.requirements),
    createdAt: toIso(r.created_at),
    ...next,
  };
}

export async function pgDeleteJobListing(jobId: string): Promise<boolean> {
  await ensurePgReady();
  const sql = getSql();
  const deleted = await sql`DELETE FROM jobs WHERE id = ${jobId} RETURNING id`;
  return deleted.length > 0;
}

export async function pgCreateWorkerRequest(
  input: Omit<WorkerRequest, "id" | "status" | "createdAt">
): Promise<WorkerRequest> {
  await ensurePgReady();
  const sql = getSql();
  const req: WorkerRequest = {
    ...input,
    id: `wr-${crypto.randomUUID().slice(0, 8)}`,
    status: "open",
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO worker_requests (id, employer_id, company_name, broker_id, title, category, location, headcount, budget_rate, rate_unit, requirements, notes, status, created_at)
    VALUES (${req.id}, ${req.employerId}, ${req.companyName}, ${req.brokerId ?? null}, ${req.title}, ${req.category}, ${req.location}, ${req.headcount}, ${req.budgetRate}, ${req.rateUnit}, ${JSON.stringify(req.requirements)}::jsonb, ${req.notes}, ${req.status}, ${req.createdAt})
  `;
  await addPgNotification("broker", "New Employer Worker Request", `${req.companyName} requested ${req.headcount} worker(s) for ${req.title}.`);
  return req;
}

export async function pgApplyToJob(input: {
  jobId: string;
  joinerId: string;
  joinerName: string;
  expectedRate: number;
  coverNote: string;
}): Promise<JobApplication | null> {
  await ensurePgReady();
  const sql = getSql();
  const jobRows = await sql`SELECT * FROM jobs WHERE id = ${input.jobId}`;
  if (jobRows.length === 0) return null;
  const job = jobRows[0];
  const app: JobApplication = {
    id: `app-${crypto.randomUUID().slice(0, 8)}`,
    jobId: String(job.id),
    jobTitle: String(job.title),
    employerId: String(job.employer_id),
    companyName: String(job.company_name),
    joinerId: input.joinerId,
    joinerName: input.joinerName.trim(),
    expectedRate: Number(input.expectedRate) || Number(job.salary_min),
    coverNote: input.coverNote.trim(),
    status: "applied",
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO applications (id, job_id, job_title, employer_id, company_name, joiner_id, joiner_name, expected_rate, cover_note, status, created_at)
    VALUES (${app.id}, ${app.jobId}, ${app.jobTitle}, ${app.employerId}, ${app.companyName}, ${app.joinerId}, ${app.joinerName}, ${app.expectedRate}, ${app.coverNote}, ${app.status}, ${app.createdAt})
  `;
  await addPgNotification("employer", "New Job Application", `${app.joinerName} applied for ${app.jobTitle}.`);
  return app;
}

export async function pgUpdateApplicationStatus(
  appId: string,
  status: ApplicationStatus
): Promise<JobApplication | null> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`UPDATE applications SET status = ${status} WHERE id = ${appId} RETURNING *`;
  if (rows.length === 0) return null;
  const r = rows[0];
  if (status === "hired") {
    await sql`UPDATE jobs SET status = 'filled' WHERE id = ${String(r.job_id)}`;
    await addPgNotification("joiner", "Congratulations — Offer Confirmed", `${String(r.company_name)} confirmed your hire for ${String(r.job_title)}!`);
  }
  return {
    id: String(r.id),
    jobId: String(r.job_id),
    jobTitle: String(r.job_title),
    employerId: String(r.employer_id),
    companyName: String(r.company_name),
    joinerId: String(r.joiner_id),
    joinerName: String(r.joiner_name),
    expectedRate: Number(r.expected_rate),
    coverNote: String(r.cover_note),
    status: r.status as ApplicationStatus,
    createdAt: toIso(r.created_at),
  };
}

export async function pgCreateCandidateMatch(input: {
  workerRequestId: string;
  brokerId: string;
  brokerName: string;
  joinerId: string;
  matchScore: number;
  proposedRate: number;
  brokerNotes: string;
}): Promise<CandidateMatch | null> {
  await ensurePgReady();
  const sql = getSql();
  const wrRows = await sql`SELECT * FROM worker_requests WHERE id = ${input.workerRequestId}`;
  const jpRows = await sql`SELECT * FROM joiner_profiles WHERE id = ${input.joinerId} OR user_id = ${input.joinerId} LIMIT 1`;
  if (wrRows.length === 0 || jpRows.length === 0) return null;

  const wr = wrRows[0];
  const jp = jpRows[0];
  await sql`UPDATE worker_requests SET status = 'matching', broker_id = ${input.brokerId} WHERE id = ${String(wr.id)}`;

  const match: CandidateMatch = {
    id: `cm-${crypto.randomUUID().slice(0, 8)}`,
    workerRequestId: String(wr.id),
    requestTitle: String(wr.title),
    brokerId: input.brokerId,
    brokerName: input.brokerName,
    employerId: String(wr.employer_id),
    companyName: String(wr.company_name),
    joinerId: String(jp.user_id),
    joinerName: String(jp.name),
    matchScore: Math.min(100, Math.max(1, Number(input.matchScore) || 90)),
    proposedRate: Number(input.proposedRate) || Number(jp.expected_rate),
    rateUnit: wr.rate_unit as CandidateMatch["rateUnit"],
    brokerNotes: input.brokerNotes.trim(),
    status: "recommended",
    createdAt: new Date().toISOString(),
  };

  await sql`
    INSERT INTO candidate_matches (id, worker_request_id, request_title, broker_id, broker_name, employer_id, company_name, joiner_id, joiner_name, match_score, proposed_rate, rate_unit, broker_notes, status, created_at)
    VALUES (${match.id}, ${match.workerRequestId}, ${match.requestTitle}, ${match.brokerId}, ${match.brokerName}, ${match.employerId}, ${match.companyName}, ${match.joinerId}, ${match.joinerName}, ${match.matchScore}, ${match.proposedRate}, ${match.rateUnit}, ${match.brokerNotes}, ${match.status}, ${match.createdAt})
  `;
  await addPgNotification(
    "employer",
    "Broker Candidate Recommendation",
    `${match.brokerName} recommended ${match.joinerName} (${match.matchScore}% match) for ${match.requestTitle}.`
  );
  return match;
}

export async function pgUpdateCandidateMatchStatus(
  matchId: string,
  status: CandidateMatchStatus
): Promise<{ match: CandidateMatch; transaction?: BrokerTransaction } | null> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`UPDATE candidate_matches SET status = ${status} WHERE id = ${matchId} RETURNING *`;
  if (rows.length === 0) return null;
  const r = rows[0];
  const match: CandidateMatch = {
    id: String(r.id),
    workerRequestId: String(r.worker_request_id),
    requestTitle: String(r.request_title),
    brokerId: String(r.broker_id),
    brokerName: String(r.broker_name),
    employerId: String(r.employer_id),
    companyName: String(r.company_name),
    joinerId: String(r.joiner_id),
    joinerName: String(r.joiner_name),
    matchScore: Number(r.match_score),
    proposedRate: Number(r.proposed_rate),
    rateUnit: r.rate_unit as CandidateMatch["rateUnit"],
    brokerNotes: String(r.broker_notes),
    status: r.status as CandidateMatchStatus,
    createdAt: toIso(r.created_at),
  };

  let transaction: BrokerTransaction | undefined;
  if (status === "hired") {
    await sql`UPDATE worker_requests SET status = 'fulfilled' WHERE id = ${match.workerRequestId}`;
    const annualGross =
      match.rateUnit === "hour"
        ? match.proposedRate * 160 * 12
        : match.rateUnit === "month"
        ? match.proposedRate * 12
        : match.proposedRate;
    const feePercent = 10;
    const commissionAmount = Math.round((annualGross * feePercent) / 100);
    transaction = await pgCreateTransaction({
      market: "jobs",
      referenceId: match.id,
      title: `Employment Placement — ${match.requestTitle}`,
      brokerId: match.brokerId,
      brokerName: match.brokerName,
      providerName: match.companyName,
      seekerName: match.joinerName,
      grossAmount: Math.round(annualGross),
      feePercent,
      paidAmount: 0,
      paymentStatus: "unpaid",
      status: "active",
      agreementSummary: `Placement confirmed for ${match.joinerName} at ${match.companyName}.`,
    });
    await addPgNotification(
      "broker",
      "Placement Confirmed & Commission Recorded",
      `${match.companyName} hired ${match.joinerName}. Commission ${commissionAmount} recorded.`
    );
  }
  return { match, transaction };
}

export async function pgCreatePropertyListing(
  input: Omit<
    PropertyListing,
    "id" | "verificationStatus" | "status" | "reportedCount" | "createdAt"
  >
): Promise<PropertyListing> {
  await ensurePgReady();
  const sql = getSql();
  const prop: PropertyListing = {
    ...input,
    id: `prop-${crypto.randomUUID().slice(0, 8)}`,
    verificationStatus: "pending",
    status: "pending",
    reportedCount: 0,
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO properties (id, owner_id, owner_name, broker_id, broker_name, title, listing_type, property_type, location, map_x, map_y, price, price_unit, bedrooms, bathrooms, area_sqft, image_urls, video_url, verification_doc, verification_status, verification_notes, status, reported_count, description, created_at)
    VALUES (${prop.id}, ${prop.ownerId}, ${prop.ownerName}, ${prop.brokerId ?? null}, ${prop.brokerName ?? null}, ${prop.title}, ${prop.listingType}, ${prop.propertyType}, ${prop.location}, ${prop.mapX}, ${prop.mapY}, ${prop.price}, ${prop.priceUnit}, ${prop.bedrooms}, ${prop.bathrooms}, ${prop.areaSqft}, ${JSON.stringify(prop.imageUrls)}::jsonb, ${prop.videoUrl ?? null}, ${prop.verificationDoc}, ${prop.verificationStatus}, ${prop.verificationNotes ?? null}, ${prop.status}, ${prop.reportedCount}, ${prop.description}, ${prop.createdAt})
  `;
  await addPgNotification("verifier", "New Property Needs Verification", `${prop.ownerName} listed "${prop.title}" with doc ${prop.verificationDoc}.`);
  return prop;
}

export async function pgUpdatePropertyListing(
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
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM properties WHERE id = ${propertyId}`;
  if (rows.length === 0) return null;
  const r = rows[0];
  let nextStatus = (patch.status ?? r.status) as PropertyStatus;
  const nextVer = (patch.verificationStatus ?? r.verification_status) as VerificationStatus;
  if (patch.verificationStatus === "verified" && nextStatus === "pending") {
    nextStatus = "available";
  }

  const updatedRows = await sql`
    UPDATE properties
    SET title = ${patch.title !== undefined ? patch.title.trim() : String(r.title)},
        price = ${patch.price !== undefined ? Number(patch.price) : Number(r.price)},
        status = ${nextStatus},
        broker_id = ${patch.brokerId !== undefined ? patch.brokerId : r.broker_id ? String(r.broker_id) : null},
        broker_name = ${patch.brokerName !== undefined ? patch.brokerName : r.broker_name ? String(r.broker_name) : null},
        verification_status = ${nextVer},
        verification_notes = ${patch.verificationNotes !== undefined ? patch.verificationNotes.trim() : r.verification_notes ? String(r.verification_notes) : null},
        reported_count = ${patch.reportedCount !== undefined ? Number(patch.reportedCount) : Number(r.reported_count)}
    WHERE id = ${propertyId}
    RETURNING *
  `;
  const u = updatedRows[0];
  if (patch.verificationStatus !== undefined) {
    await addPgNotification(
      "owner",
      `Property ${patch.verificationStatus}`,
      `"${String(u.title)}" was marked ${patch.verificationStatus} by verification desk.`
    );
  }
  return {
    id: String(u.id),
    ownerId: String(u.owner_id),
    ownerName: String(u.owner_name),
    brokerId: u.broker_id ? String(u.broker_id) : undefined,
    brokerName: u.broker_name ? String(u.broker_name) : undefined,
    title: String(u.title),
    listingType: u.listing_type as PropertyListing["listingType"],
    propertyType: u.property_type as PropertyListing["propertyType"],
    location: String(u.location),
    mapX: Number(u.map_x),
    mapY: Number(u.map_y),
    price: Number(u.price),
    priceUnit: u.price_unit as PropertyListing["priceUnit"],
    bedrooms: Number(u.bedrooms),
    bathrooms: Number(u.bathrooms),
    areaSqft: Number(u.area_sqft),
    imageUrls: parseJsonArray(u.image_urls),
    videoUrl: u.video_url ? String(u.video_url) : undefined,
    verificationDoc: String(u.verification_doc),
    verificationStatus: u.verification_status as VerificationStatus,
    verificationNotes: u.verification_notes ? String(u.verification_notes) : undefined,
    status: u.status as PropertyStatus,
    reportedCount: Number(u.reported_count),
    description: String(u.description),
    createdAt: toIso(u.created_at),
  };
}

export async function pgDeletePropertyListing(propertyId: string): Promise<boolean> {
  await ensurePgReady();
  const sql = getSql();
  const deleted = await sql`DELETE FROM properties WHERE id = ${propertyId} RETURNING id`;
  return deleted.length > 0;
}

export async function pgToggleFavoriteProperty(
  userId: string,
  propertyId: string
): Promise<string[]> {
  await ensurePgReady();
  const sql = getSql();
  const existing = await sql`SELECT 1 FROM favorites WHERE user_id = ${userId} AND property_id = ${propertyId}`;
  if (existing.length > 0) {
    await sql`DELETE FROM favorites WHERE user_id = ${userId} AND property_id = ${propertyId}`;
  } else {
    await sql`INSERT INTO favorites (user_id, property_id) VALUES (${userId}, ${propertyId}) ON CONFLICT DO NOTHING`;
  }
  const rows = await sql`SELECT property_id FROM favorites WHERE user_id = ${userId}`;
  return rows.map((r) => String(r.property_id));
}

export async function pgCreatePropertyInquiry(input: {
  propertyId: string;
  buyerId: string;
  buyerName: string;
  offerPrice: number;
  message: string;
}): Promise<PropertyInquiry | null> {
  await ensurePgReady();
  const sql = getSql();
  const propRows = await sql`SELECT * FROM properties WHERE id = ${input.propertyId}`;
  if (propRows.length === 0) return null;
  const p = propRows[0];
  const inquiry: PropertyInquiry = {
    id: `inq-${crypto.randomUUID().slice(0, 8)}`,
    propertyId: String(p.id),
    propertyTitle: String(p.title),
    listingType: p.listing_type as PropertyInquiry["listingType"],
    ownerId: String(p.owner_id),
    ownerName: String(p.owner_name),
    brokerId: p.broker_id ? String(p.broker_id) : undefined,
    brokerName: p.broker_name ? String(p.broker_name) : "Gabby Maddox",
    buyerId: input.buyerId,
    buyerName: input.buyerName.trim(),
    offerPrice: Number(input.offerPrice) || Number(p.price),
    message: input.message.trim(),
    status: "new",
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO property_inquiries (id, property_id, property_title, listing_type, owner_id, owner_name, broker_id, broker_name, buyer_id, buyer_name, offer_price, message, status, created_at)
    VALUES (${inquiry.id}, ${inquiry.propertyId}, ${inquiry.propertyTitle}, ${inquiry.listingType}, ${inquiry.ownerId}, ${inquiry.ownerName}, ${inquiry.brokerId ?? null}, ${inquiry.brokerName ?? null}, ${inquiry.buyerId}, ${inquiry.buyerName}, ${inquiry.offerPrice}, ${inquiry.message}, ${inquiry.status}, ${inquiry.createdAt})
  `;
  await addPgNotification("broker", "New Property Inquiry", `${inquiry.buyerName} inquired about "${inquiry.propertyTitle}".`);
  return inquiry;
}

export async function pgUpdatePropertyInquiryStatus(
  inquiryId: string,
  status: PropertyInquiry["status"]
): Promise<{ inquiry: PropertyInquiry; transaction?: BrokerTransaction } | null> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`UPDATE property_inquiries SET status = ${status} WHERE id = ${inquiryId} RETURNING *`;
  if (rows.length === 0) return null;
  const r = rows[0];
  const inquiry: PropertyInquiry = {
    id: String(r.id),
    propertyId: String(r.property_id),
    propertyTitle: String(r.property_title),
    listingType: r.listing_type as PropertyInquiry["listingType"],
    ownerId: String(r.owner_id),
    ownerName: String(r.owner_name),
    brokerId: r.broker_id ? String(r.broker_id) : undefined,
    brokerName: r.broker_name ? String(r.broker_name) : undefined,
    buyerId: String(r.buyer_id),
    buyerName: String(r.buyer_name),
    offerPrice: Number(r.offer_price),
    message: String(r.message),
    status: r.status as PropertyInquiry["status"],
    createdAt: toIso(r.created_at),
  };

  let transaction: BrokerTransaction | undefined;
  if (status === "accepted") {
    const nextPropStatus = inquiry.listingType === "rent" ? "rented" : "sold";
    await sql`UPDATE properties SET status = ${nextPropStatus} WHERE id = ${inquiry.propertyId}`;
    const grossAmount =
      inquiry.listingType === "rent" ? inquiry.offerPrice * 12 : inquiry.offerPrice;
    const feePercent = inquiry.listingType === "rent" ? 8 : 3;
    transaction = await pgCreateTransaction({
      market: "properties",
      referenceId: inquiry.id,
      title: `${inquiry.listingType === "rent" ? "Lease Agreement" : "Property Sale"} — ${inquiry.propertyTitle}`,
      brokerId: inquiry.brokerId || "usr-broker-1",
      brokerName: inquiry.brokerName || "Gabby Maddox",
      providerName: inquiry.ownerName,
      seekerName: inquiry.buyerName,
      grossAmount: Math.round(grossAmount),
      feePercent,
      paidAmount: 0,
      paymentStatus: "unpaid",
      status: "active",
      agreementSummary: `${inquiry.listingType === "rent" ? "12-month rental agreement" : "Purchase agreement"} accepted at $${inquiry.offerPrice.toLocaleString()}.`,
    });
    await addPgNotification(
      "buyer",
      "Property Inquiry Accepted",
      `Your offer on "${inquiry.propertyTitle}" was accepted. Receipt ${transaction.receiptNumber} generated.`
    );
  }
  return { inquiry, transaction };
}

export async function pgCreateAppointment(
  input: Omit<Appointment, "id" | "status">
): Promise<Appointment> {
  await ensurePgReady();
  const sql = getSql();
  const apt: Appointment = {
    ...input,
    id: `apt-${crypto.randomUUID().slice(0, 8)}`,
    status: "scheduled",
  };
  await sql`
    INSERT INTO appointments (id, kind, reference_id, title, broker_id, broker_name, party_a_name, party_b_name, scheduled_at, location_or_link, status, notes)
    VALUES (${apt.id}, ${apt.kind}, ${apt.referenceId}, ${apt.title}, ${apt.brokerId}, ${apt.brokerName}, ${apt.partyAName}, ${apt.partyBName}, ${apt.scheduledAt}, ${apt.locationOrLink}, ${apt.status}, ${apt.notes})
  `;
  await addPgNotification(
    "all",
    apt.kind === "interview" ? "Interview Scheduled" : "Property Visit Scheduled",
    `${apt.title} on ${apt.scheduledAt} (${apt.partyAName} & ${apt.partyBName}).`
  );
  return apt;
}

export async function pgUpdateAppointmentStatus(
  aptId: string,
  status: Appointment["status"]
): Promise<Appointment | null> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`UPDATE appointments SET status = ${status} WHERE id = ${aptId} RETURNING *`;
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: String(r.id),
    kind: r.kind as Appointment["kind"],
    referenceId: String(r.reference_id),
    title: String(r.title),
    brokerId: String(r.broker_id),
    brokerName: String(r.broker_name),
    partyAName: String(r.party_a_name),
    partyBName: String(r.party_b_name),
    scheduledAt: String(r.scheduled_at),
    locationOrLink: String(r.location_or_link),
    status: r.status as Appointment["status"],
    notes: String(r.notes),
  };
}

export async function pgCreateTransaction(
  input: Omit<
    BrokerTransaction,
    "id" | "receiptNumber" | "commissionAmount" | "createdAt"
  >
): Promise<BrokerTransaction> {
  await ensurePgReady();
  const sql = getSql();
  const commissionAmount = Math.round((input.grossAmount * input.feePercent) / 100);
  const tx: BrokerTransaction = {
    ...input,
    id: `tx-${crypto.randomUUID().slice(0, 8)}`,
    receiptNumber: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    commissionAmount,
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO transactions (id, receipt_number, market, reference_id, title, broker_id, broker_name, provider_name, seeker_name, gross_amount, fee_percent, commission_amount, paid_amount, payment_status, status, agreement_summary, created_at)
    VALUES (${tx.id}, ${tx.receiptNumber}, ${tx.market}, ${tx.referenceId}, ${tx.title}, ${tx.brokerId}, ${tx.brokerName}, ${tx.providerName}, ${tx.seekerName}, ${tx.grossAmount}, ${tx.feePercent}, ${tx.commissionAmount}, ${tx.paidAmount}, ${tx.paymentStatus}, ${tx.status}, ${tx.agreementSummary}, ${tx.createdAt})
  `;
  return tx;
}

export async function pgUpdateTransactionPayment(
  txId: string,
  patch: {
    paidAmount?: number;
    paymentStatus?: PaymentStatus;
    status?: BrokerTransaction["status"];
  }
): Promise<BrokerTransaction | null> {
  await ensurePgReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM transactions WHERE id = ${txId}`;
  if (rows.length === 0) return null;
  const r = rows[0];
  let paidAmount = Number(r.paid_amount);
  const commissionAmount = Number(r.commission_amount);
  let paymentStatus = r.payment_status as PaymentStatus;
  let status = r.status as BrokerTransaction["status"];

  if (patch.paidAmount !== undefined) {
    paidAmount = Math.max(0, Number(patch.paidAmount));
    if (paidAmount >= commissionAmount) {
      paymentStatus = "paid";
      status = "completed";
    } else if (paidAmount > 0) {
      paymentStatus = "partial";
    } else {
      paymentStatus = "unpaid";
    }
  }
  if (patch.paymentStatus !== undefined) paymentStatus = patch.paymentStatus;
  if (patch.status !== undefined) status = patch.status;

  const updated = await sql`
    UPDATE transactions SET paid_amount = ${paidAmount}, payment_status = ${paymentStatus}, status = ${status}
    WHERE id = ${txId} RETURNING *
  `;
  const u = updated[0];
  return {
    id: String(u.id),
    receiptNumber: String(u.receipt_number),
    market: u.market as BrokerTransaction["market"],
    referenceId: String(u.reference_id),
    title: String(u.title),
    brokerId: String(u.broker_id),
    brokerName: String(u.broker_name),
    providerName: String(u.provider_name),
    seekerName: String(u.seeker_name),
    grossAmount: Number(u.gross_amount),
    feePercent: Number(u.fee_percent),
    commissionAmount: Number(u.commission_amount),
    paidAmount: Number(u.paid_amount),
    paymentStatus: u.payment_status as PaymentStatus,
    status: u.status as BrokerTransaction["status"],
    agreementSummary: String(u.agreement_summary),
    createdAt: toIso(u.created_at),
  };
}

export async function pgSendMessage(
  input: Omit<ChatMessage, "id" | "createdAt">
): Promise<ChatMessage> {
  await ensurePgReady();
  const sql = getSql();
  const msg: ChatMessage = {
    ...input,
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO messages (id, channel_key, sender_id, sender_name, sender_role, recipient_label, text, created_at)
    VALUES (${msg.id}, ${msg.channelKey}, ${msg.senderId}, ${msg.senderName}, ${msg.senderRole}, ${msg.recipientLabel}, ${msg.text}, ${msg.createdAt})
  `;
  return msg;
}

export async function pgMarkNotificationsRead(
  role?: UserRole
): Promise<SystemNotification[]> {
  await ensurePgReady();
  const sql = getSql();
  if (!role) {
    await sql`UPDATE notifications SET read = true`;
  } else {
    await sql`UPDATE notifications SET read = true WHERE target_role = 'all' OR target_role = ${role}`;
  }
  const rows = await sql`SELECT * FROM notifications ORDER BY created_at DESC`;
  return rows.map((r) => ({
    id: String(r.id),
    targetRole: r.target_role as SystemNotification["targetRole"],
    title: String(r.title),
    body: String(r.body),
    read: Boolean(r.read),
    createdAt: toIso(r.created_at),
  }));
}

export async function pgAddReview(
  input: Omit<ReviewRecord, "id" | "createdAt">
): Promise<ReviewRecord> {
  await ensurePgReady();
  const sql = getSql();
  const review: ReviewRecord = {
    ...input,
    id: `rev-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
  };
  await sql`
    INSERT INTO reviews (id, target_name, target_role, author_name, rating, comment, created_at)
    VALUES (${review.id}, ${review.targetName}, ${review.targetRole}, ${review.authorName}, ${review.rating}, ${review.comment}, ${review.createdAt})
  `;
  return review;
}
