import { NextResponse } from "next/server";
import {
  loginUser,
  registerUser,
  resetUserPassword,
  updateUserAccount,
} from "@/lib/store";
import type { AccountStatus, UserRole } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    mode?: "register" | "login" | "reset_password";
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
    organization?: string;
    location?: string;
    bio?: string;
  } | null;

  if (!body?.mode) {
    return NextResponse.json({ error: "Missing auth mode." }, { status: 400 });
  }

  if (body.mode === "register") {
    if (!body.name?.trim() || !body.email?.trim() || !body.password || !body.role) {
      return NextResponse.json(
        { error: "Name, email, password, and role are required." },
        { status: 400 }
      );
    }
    const res = await registerUser({
      name: body.name,
      email: body.email,
      password: body.password,
      role: body.role,
      organization: body.organization,
      location: body.location || "Remote",
      bio: body.bio || "",
    });
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ user: res.user }, { status: 201 });
  }

  if (body.mode === "login") {
    if (!body.email?.trim() || !body.password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }
    const res = await loginUser(body.email, body.password);
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 401 });
    }
    return NextResponse.json({ user: res.user });
  }

  if (body.mode === "reset_password") {
    if (!body.email?.trim() || !body.password) {
      return NextResponse.json(
        { error: "Email and new password are required." },
        { status: 400 }
      );
    }
    const res = await resetUserPassword(body.email, body.password);
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid auth mode." }, { status: 400 });
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    name?: string;
    location?: string;
    bio?: string;
    phone?: string;
    organization?: string;
    status?: AccountStatus;
  } | null;

  if (!body?.userId) {
    return NextResponse.json({ error: "Missing userId." }, { status: 400 });
  }

  const updated = await updateUserAccount(body.userId, body);
  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  return NextResponse.json({ user: updated });
}
