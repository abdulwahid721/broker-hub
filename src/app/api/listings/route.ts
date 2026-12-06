import { NextResponse } from "next/server";
import { addListing, getBrokerDatabase } from "@/lib/store";
import type { Listing, ListingKind, MarketType, UserRole } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const market = searchParams.get("market");
  const kind = searchParams.get("kind");
  const db = await getBrokerDatabase();

  const filtered = db.listings.filter((item) => {
    if (market && item.market !== market) return false;
    if (kind && item.kind !== kind) return false;
    return true;
  });

  return NextResponse.json({ listings: filtered });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    market?: MarketType;
    kind?: ListingKind;
    title?: string;
    partyName?: string;
    partyRole?: Exclude<UserRole, "broker">;
    location?: string;
    category?: string;
    arrangement?: string;
    rateAmount?: number;
    rateUnit?: Listing["rateUnit"];
    brokerFeePercent?: number;
    tags?: string[];
    description?: string;
  } | null;

  if (
    !body ||
    !body.market ||
    !body.kind ||
    !body.title?.trim() ||
    !body.partyName?.trim() ||
    !body.partyRole ||
    !body.location?.trim() ||
    !body.description?.trim()
  ) {
    return NextResponse.json(
      { error: "Missing required listing fields." },
      { status: 400 }
    );
  }

  const created = await addListing({
    market: body.market,
    kind: body.kind,
    title: body.title,
    partyName: body.partyName,
    partyRole: body.partyRole,
    location: body.location,
    category: body.category || "General",
    arrangement: body.arrangement || "Standard",
    rateAmount: Number(body.rateAmount) || 0,
    rateUnit: body.rateUnit || (body.market === "jobs" ? "year" : "month"),
    brokerFeePercent: Number(body.brokerFeePercent) || 10,
    tags: Array.isArray(body.tags) ? body.tags : [],
    description: body.description,
  });

  return NextResponse.json({ listing: created }, { status: 201 });
}
