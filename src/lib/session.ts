import type { SafeUser } from "./auth";
import type { UserRole } from "./types";

export const ROLE_ROUTES: Record<UserRole, string> = {
  admin: "/admin",
  broker: "/broker",
  employer: "/employer",
  joiner: "/joiner",
  owner: "/owner",
  buyer: "/buyer",
  verifier: "/verifier",
};

const SESSION_KEY = "nexusbroker_session_user";

export function saveSessionUser(user: SafeUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function getSessionUser(): SafeUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SafeUser;
  } catch {
    return null;
  }
}

export function clearSessionUser(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
}
