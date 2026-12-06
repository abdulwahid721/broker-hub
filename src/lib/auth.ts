import crypto from "node:crypto";
import type { UserAccount } from "./types";

export type SafeUser = Omit<UserAccount, "passwordHash">;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(12).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 32);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function sanitizeUser(user: UserAccount): SafeUser {
  const { passwordHash: _removed, ...safe } = user;
  void _removed;
  return safe;
}
