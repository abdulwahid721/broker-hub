import { NextResponse } from "next/server";
import { getBrokerDatabase, resetBrokerDatabase } from "@/lib/store";

export async function GET() {
  const db = await getBrokerDatabase();
  return NextResponse.json(db);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action === "reset") {
    const db = await resetBrokerDatabase();
    return NextResponse.json(db);
  }
  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
