import { NextResponse } from "next/server";
import { addDealMessage, updateDeal } from "@/lib/store";
import type { DealStatus, UserRole } from "@/lib/types";

const VALID_STATUSES: DealStatus[] = [
  "pending",
  "reviewing",
  "negotiating",
  "approved",
  "declined",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    status?: DealStatus;
    proposedRate?: number;
    termCount?: number;
    notes?: string;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (body.status && !VALID_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: "Invalid deal status." }, { status: 400 });
  }

  const updated = await updateDeal(id, body);
  if (!updated) {
    return NextResponse.json({ error: "Deal not found." }, { status: 404 });
  }

  return NextResponse.json({ deal: updated });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    senderName?: string;
    senderRole?: UserRole;
    text?: string;
  } | null;

  if (!body?.senderName?.trim() || !body.senderRole || !body.text?.trim()) {
    return NextResponse.json(
      { error: "Missing message fields." },
      { status: 400 }
    );
  }

  const updated = await addDealMessage(
    id,
    body.senderName,
    body.senderRole,
    body.text
  );
  if (!updated) {
    return NextResponse.json({ error: "Deal not found." }, { status: 404 });
  }

  return NextResponse.json({ deal: updated });
}
