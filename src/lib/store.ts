import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { createSeedDatabase } from "./seed";
import type {
  BrokerDatabase,
  Deal,
  DealMessage,
  DealStatus,
  Listing,
  ListingKind,
  MarketType,
  UserRole,
} from "./types";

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
    if (!Array.isArray(parsed.listings) || !Array.isArray(parsed.deals)) {
      throw new Error("Invalid database structure");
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

export function calculateDealFinancials(
  proposedRate: number,
  rateUnit: Listing["rateUnit"],
  termCount: number,
  brokerFeePercent: number
): { grossValue: number; brokerCommission: number } {
  const safeRate = Math.max(0, Number(proposedRate) || 0);
  const safeTerm = Math.max(1, Number(termCount) || 1);
  const safeFee = Math.max(0, Math.min(50, Number(brokerFeePercent) || 0));

  // For hourly jobs, assume standard 160h/month * termCount (default 12 months if termCount is 1 year or treat termCount as hours/months clearly).
  // To keep numbers transparent for users, termCount represents units of rateUnit (except hourly defaults to 160 hrs/mo * termCount if >= 160 or direct hours).
  const grossValue =
    rateUnit === "hour" && safeTerm < 40
      ? safeRate * 160 * safeTerm
      : safeRate * safeTerm;

  const brokerCommission = Math.round((grossValue * safeFee) / 100);
  return { grossValue: Math.round(grossValue), brokerCommission };
}

export async function getBrokerDatabase(): Promise<BrokerDatabase> {
  return ensureDbFile();
}

export async function resetBrokerDatabase(): Promise<BrokerDatabase> {
  return withWriteLock(async () => {
    const seeded = createSeedDatabase();
    await saveDb(seeded);
    return seeded;
  });
}

export interface CreateListingInput {
  market: MarketType;
  kind: ListingKind;
  title: string;
  partyName: string;
  partyRole: Exclude<UserRole, "broker">;
  location: string;
  category: string;
  arrangement: string;
  rateAmount: number;
  rateUnit: Listing["rateUnit"];
  brokerFeePercent: number;
  tags: string[];
  description: string;
}

export async function addListing(input: CreateListingInput): Promise<Listing> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const listing: Listing = {
      id: `lst-${crypto.randomUUID().slice(0, 8)}`,
      market: input.market,
      kind: input.kind,
      title: input.title.trim(),
      partyName: input.partyName.trim(),
      partyRole: input.partyRole,
      location: input.location.trim(),
      category: input.category.trim(),
      arrangement: input.arrangement.trim(),
      rateAmount: Math.max(0, Number(input.rateAmount) || 0),
      rateUnit: input.rateUnit,
      brokerFeePercent: Math.max(0, Math.min(50, Number(input.brokerFeePercent) || 0)),
      tags: input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 6),
      description: input.description.trim(),
      status: "open",
      createdAt: new Date().toISOString(),
    };
    db.listings.unshift(listing);
    await saveDb(db);
    return listing;
  });
}

export async function updateListingStatus(
  listingId: string,
  status: Listing["status"]
): Promise<Listing | null> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const target = db.listings.find((item) => item.id === listingId);
    if (!target) return null;
    target.status = status;
    await saveDb(db);
    return target;
  });
}

export interface CreateDealInput {
  listingId: string;
  counterpartyName: string;
  initiatedByRole: Exclude<UserRole, "broker">;
  proposedRate: number;
  termCount: number;
  notes: string;
}

export async function createDeal(input: CreateDealInput): Promise<Deal | null> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const listing = db.listings.find((item) => item.id === input.listingId);
    if (!listing) return null;

    const isListingProvider =
      listing.partyRole === "employer" || listing.partyRole === "owner";

    const providerName = isListingProvider
      ? listing.partyName
      : input.counterpartyName.trim();
    const seekerName = isListingProvider
      ? input.counterpartyName.trim()
      : listing.partyName;

    const { grossValue, brokerCommission } = calculateDealFinancials(
      input.proposedRate,
      listing.rateUnit,
      input.termCount,
      listing.brokerFeePercent
    );

    const now = new Date().toISOString();
    const initialMsg: DealMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      senderName: input.counterpartyName.trim(),
      senderRole: input.initiatedByRole,
      text: input.notes.trim(),
      createdAt: now,
    };

    const deal: Deal = {
      id: `deal-${crypto.randomUUID().slice(0, 8)}`,
      market: listing.market,
      listingId: listing.id,
      listingTitle: listing.title,
      providerName,
      seekerName,
      initiatedByRole: input.initiatedByRole,
      proposedRate: Math.max(0, Number(input.proposedRate) || listing.rateAmount),
      rateUnit: listing.rateUnit,
      termCount: Math.max(1, Number(input.termCount) || 1),
      grossValue,
      brokerFeePercent: listing.brokerFeePercent,
      brokerCommission,
      status: "pending",
      notes: input.notes.trim(),
      messages: [initialMsg],
      createdAt: now,
      updatedAt: now,
    };

    db.deals.unshift(deal);
    await saveDb(db);
    return deal;
  });
}

export interface UpdateDealInput {
  status?: DealStatus;
  proposedRate?: number;
  termCount?: number;
  notes?: string;
}

export async function updateDeal(
  dealId: string,
  patch: UpdateDealInput
): Promise<Deal | null> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const deal = db.deals.find((item) => item.id === dealId);
    if (!deal) return null;

    if (patch.status) {
      deal.status = patch.status;
      if (patch.status === "approved") {
        const listing = db.listings.find((l) => l.id === deal.listingId);
        if (listing) {
          listing.status = "matched";
        }
      }
    }

    if (
      patch.proposedRate !== undefined ||
      patch.termCount !== undefined
    ) {
      const nextRate =
        patch.proposedRate !== undefined
          ? Math.max(0, Number(patch.proposedRate))
          : deal.proposedRate;
      const nextTerm =
        patch.termCount !== undefined
          ? Math.max(1, Number(patch.termCount))
          : deal.termCount;
      deal.proposedRate = nextRate;
      deal.termCount = nextTerm;
      const financials = calculateDealFinancials(
        nextRate,
        deal.rateUnit,
        nextTerm,
        deal.brokerFeePercent
      );
      deal.grossValue = financials.grossValue;
      deal.brokerCommission = financials.brokerCommission;
    }

    if (patch.notes !== undefined) {
      deal.notes = patch.notes.trim();
    }

    deal.updatedAt = new Date().toISOString();
    await saveDb(db);
    return deal;
  });
}

export async function addDealMessage(
  dealId: string,
  senderName: string,
  senderRole: UserRole,
  text: string
): Promise<Deal | null> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const deal = db.deals.find((item) => item.id === dealId);
    if (!deal) return null;

    const now = new Date().toISOString();
    deal.messages.push({
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      senderName: senderName.trim(),
      senderRole,
      text: text.trim(),
      createdAt: now,
    });
    deal.updatedAt = now;
    await saveDb(db);
    return deal;
  });
}
