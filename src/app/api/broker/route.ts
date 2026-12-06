import { NextResponse } from "next/server";
import { getBrokerSnapshot, resetBrokerDatabase } from "@/lib/store";

export async function GET() {
  const snapshot = await getBrokerSnapshot();
  return NextResponse.json(snapshot);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action === "reset") {
    const snapshot = await resetBrokerDatabase();
    return NextResponse.json(snapshot);
  }
  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
