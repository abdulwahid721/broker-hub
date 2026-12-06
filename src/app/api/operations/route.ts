import { NextResponse } from "next/server";
import {
  addReview,
  createAppointment,
  createTransaction,
  markNotificationsRead,
  sendMessage,
  updateAppointmentStatus,
  updateTransactionPayment,
} from "@/lib/store";
import type { Appointment, BrokerTransaction, PaymentStatus, UserRole } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    entity?: string;
    payload?: Record<string, unknown>;
  } | null;

  if (!body?.entity || !body.payload) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const p = body.payload;

  if (body.entity === "appointment") {
    const apt = await createAppointment({
      kind: (p.kind as Appointment["kind"]) || "property_visit",
      referenceId: String(p.referenceId || "general"),
      title: String(p.title || "Scheduled Meeting"),
      brokerId: String(p.brokerId || "usr-broker-1"),
      brokerName: String(p.brokerName || "Gabby Maddox"),
      partyAName: String(p.partyAName || "Provider"),
      partyBName: String(p.partyBName || "Client"),
      scheduledAt: String(p.scheduledAt || "2026-12-10T10:00"),
      locationOrLink: String(p.locationOrLink || "Online / On-site"),
      notes: String(p.notes || ""),
    });
    return NextResponse.json({ appointment: apt }, { status: 201 });
  }

  if (body.entity === "transaction") {
    const tx = await createTransaction({
      market: (p.market as "jobs" | "properties") || "properties",
      referenceId: String(p.referenceId || "manual"),
      title: String(p.title || "Brokered Transaction"),
      brokerId: String(p.brokerId || "usr-broker-1"),
      brokerName: String(p.brokerName || "Gabby Maddox"),
      providerName: String(p.providerName || "Provider"),
      seekerName: String(p.seekerName || "Client"),
      grossAmount: Number(p.grossAmount) || 0,
      feePercent: Number(p.feePercent) || 10,
      paidAmount: Number(p.paidAmount) || 0,
      paymentStatus: (p.paymentStatus as PaymentStatus) || "unpaid",
      status: (p.status as BrokerTransaction["status"]) || "active",
      agreementSummary: String(p.agreementSummary || ""),
    });
    return NextResponse.json({ transaction: tx }, { status: 201 });
  }

  if (body.entity === "message") {
    const msg = await sendMessage({
      channelKey: String(p.channelKey || "general"),
      senderId: String(p.senderId || "usr-broker-1"),
      senderName: String(p.senderName || "User"),
      senderRole: (p.senderRole as UserRole) || "broker",
      recipientLabel: String(p.recipientLabel || "All Parties"),
      text: String(p.text || ""),
    });
    return NextResponse.json({ message: msg }, { status: 201 });
  }

  if (body.entity === "notifications_read") {
    const notifications = await markNotificationsRead(
      p.role as UserRole | undefined
    );
    return NextResponse.json({ notifications });
  }

  if (body.entity === "review") {
    const review = await addReview({
      targetName: String(p.targetName || "Gabby Maddox"),
      targetRole: (p.targetRole as UserRole) || "broker",
      authorName: String(p.authorName || "Client"),
      rating: Math.min(5, Math.max(1, Number(p.rating) || 5)),
      comment: String(p.comment || ""),
    });
    return NextResponse.json({ review }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported entity." }, { status: 400 });
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    entity?: string;
    id?: string;
    payload?: Record<string, unknown>;
  } | null;

  if (!body?.entity || !body.id || !body.payload) {
    return NextResponse.json({ error: "Invalid patch." }, { status: 400 });
  }

  const p = body.payload;

  if (body.entity === "appointment") {
    const apt = await updateAppointmentStatus(
      body.id,
      p.status as Appointment["status"]
    );
    if (!apt) return NextResponse.json({ error: "Appointment not found." }, { status: 404 });
    return NextResponse.json({ appointment: apt });
  }

  if (body.entity === "transaction") {
    const tx = await updateTransactionPayment(body.id, {
      paidAmount: p.paidAmount !== undefined ? Number(p.paidAmount) : undefined,
      paymentStatus: p.paymentStatus as PaymentStatus | undefined,
      status: p.status as BrokerTransaction["status"] | undefined,
    });
    if (!tx) return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    return NextResponse.json({ transaction: tx });
  }

  return NextResponse.json({ error: "Unsupported entity." }, { status: 400 });
}
