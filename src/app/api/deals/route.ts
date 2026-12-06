import { NextResponse } from "next/server";
import { createDeal, getBrokerDatabase } from "@/lib/store";
import type { UserRole } from "@/lib/types";

export async function GET() {
  const db = await getBrokerDatabase();
  return NextResponse.json({ deals: db.deals });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    listingId?: string;
    counterpartyName?: string;
    initiatedByRole?: Exclude<UserRole, "broker">;
    proposedRate?: number;
    termCount?: number;
    notes?: string;
  } | null;

  if (
    !body ||
    !body.listingId ||
    !body.counterpartyName?.trim() ||
    !body.initiatedByRole ||
    !body.notes?.trim()
  ) {
    return NextResponse.json(
      { error: "Missing required deal fields." },
      { status: 400 }
    );
  }

  const created = await createDeal({
    listingId: body.listingId,
    counterpartyName: body.counterpartyName,
    initiatedByRole: body.initiatedByRole,
    proposedRate: Number(body.proposedRate) || 0,
    termCount: Number(body.termCount) || 1,
    notes: body.notes,
  });

  if (!created) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  return NextResponse.json({ deal: created }, { status: 201 });
}
