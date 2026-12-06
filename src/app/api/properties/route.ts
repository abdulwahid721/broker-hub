import { NextResponse } from "next/server";
import {
  createPropertyInquiry,
  createPropertyListing,
  deletePropertyListing,
  toggleFavoriteProperty,
  updatePropertyInquiryStatus,
  updatePropertyListing,
} from "@/lib/store";
import type { PropertyInquiry, PropertyListing, PropertyStatus, VerificationStatus } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    entity?: string;
    payload?: Record<string, unknown>;
  } | null;

  if (!body?.entity || !body.payload) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const p = body.payload;

  if (body.entity === "property") {
    const prop = await createPropertyListing({
      ownerId: String(p.ownerId || "usr-owner-1"),
      ownerName: String(p.ownerName || "Owner"),
      brokerId: p.brokerId ? String(p.brokerId) : undefined,
      brokerName: p.brokerName ? String(p.brokerName) : undefined,
      title: String(p.title || ""),
      listingType: (p.listingType as "sale" | "rent") || "rent",
      propertyType:
        (p.propertyType as PropertyListing["propertyType"]) || "Apartment",
      location: String(p.location || ""),
      mapX: Number(p.mapX) || Math.floor(20 + Math.random() * 60),
      mapY: Number(p.mapY) || Math.floor(20 + Math.random() * 60),
      price: Number(p.price) || 0,
      priceUnit: (p.priceUnit as PropertyListing["priceUnit"]) || "month",
      bedrooms: Number(p.bedrooms) || 0,
      bathrooms: Number(p.bathrooms) || 1,
      areaSqft: Number(p.areaSqft) || 900,
      imageUrls: Array.isArray(p.imageUrls) && p.imageUrls.length > 0
        ? (p.imageUrls as string[])
        : [
            "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80",
          ],
      videoUrl: p.videoUrl ? String(p.videoUrl) : undefined,
      verificationDoc: String(p.verificationDoc || "Ownership_Deed.pdf"),
      description: String(p.description || ""),
    });
    return NextResponse.json({ property: prop }, { status: 201 });
  }

  if (body.entity === "inquiry") {
    const inquiry = await createPropertyInquiry({
      propertyId: String(p.propertyId || ""),
      buyerId: String(p.buyerId || "usr-buyer-1"),
      buyerName: String(p.buyerName || "Customer"),
      offerPrice: Number(p.offerPrice) || 0,
      message: String(p.message || ""),
    });
    if (!inquiry) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }
    return NextResponse.json({ inquiry }, { status: 201 });
  }

  if (body.entity === "favorite") {
    const favorites = await toggleFavoriteProperty(
      String(p.userId || "usr-buyer-1"),
      String(p.propertyId || "")
    );
    return NextResponse.json({ favorites });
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
    return NextResponse.json({ error: "Invalid patch request." }, { status: 400 });
  }

  const p = body.payload;

  if (body.entity === "property") {
    const prop = await updatePropertyListing(body.id, {
      title: p.title as string | undefined,
      price: p.price !== undefined ? Number(p.price) : undefined,
      status: p.status as PropertyStatus | undefined,
      brokerId: p.brokerId as string | undefined,
      brokerName: p.brokerName as string | undefined,
      verificationStatus: p.verificationStatus as VerificationStatus | undefined,
      verificationNotes: p.verificationNotes as string | undefined,
      reportedCount: p.reportedCount !== undefined ? Number(p.reportedCount) : undefined,
    });
    if (!prop) return NextResponse.json({ error: "Property not found." }, { status: 404 });
    return NextResponse.json({ property: prop });
  }

  if (body.entity === "inquiry") {
    const res = await updatePropertyInquiryStatus(
      body.id,
      p.status as PropertyInquiry["status"]
    );
    if (!res) return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
    return NextResponse.json(res);
  }

  return NextResponse.json({ error: "Unsupported entity." }, { status: 400 });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });
  const ok = await deletePropertyListing(id);
  if (!ok) return NextResponse.json({ error: "Property not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
