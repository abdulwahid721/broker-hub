import { NextResponse } from "next/server";
import { updateListingStatus } from "@/lib/store";
import type { Listing } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    status?: Listing["status"];
  } | null;

  if (!body?.status || !["open", "matched", "paused"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid listing status." }, { status: 400 });
  }

  const updated = await updateListingStatus(id, body.status);
  if (!updated) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  return NextResponse.json({ listing: updated });
}
