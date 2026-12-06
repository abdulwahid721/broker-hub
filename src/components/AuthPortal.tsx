"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Handshake,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { ROLE_META } from "@/lib/format";
import { ROLE_ROUTES, saveSessionUser } from "@/lib/session";
import type { SafeUser } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

interface AuthPortalProps {
  demoUsers: SafeUser[];
  storageBackend?: "neon_postgres" | "local_json";
}

export function AuthPortal({ demoUsers, storageBackend }: AuthPortalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "reset_password">(
    "login"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("broker");
  const [organization, setOrganization] = useState("");
  const [location, setLocation] = useState("Austin, TX");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          name,
          email,
          password,
          role,
          organization,
          location,
          bio,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }

      if (mode === "register") {
        setNotice(
          `Account created for ${data.user.name} (${ROLE_META[data.user.role as UserRole].label}). Your status is PENDING — an Administrator must approve your account in /admin before you can log in.`
        );
        setMode("login");
        setPassword("");
        return;
      }

      if (mode === "reset_password") {
        setNotice("Password updated! You can now sign in.");
        setMode("login");
        setPassword("");
        return;
      }

      const loggedUser = data.user as SafeUser;
      saveSessionUser(loggedUser);
      router.push(ROLE_ROUTES[loggedUser.role]);
    } catch {
      setError("Network error while connecting to authentication service.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-emerald-50/30 p-4">
      <div className="w-full max-w-md space-y-5">
        {/* Brand */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-md">
            <Handshake className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            NexusBroker Portal
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Sign in or register with your role to open your dedicated dashboard
          </p>
          <span
            className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
              storageBackend === "neon_postgres"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {storageBackend === "neon_postgres"
              ? "Connected: Neon Postgres"
              : "Connected: Local JSON"}
          </span>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 ${
                mode === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
                setNotice(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 ${
                mode === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("reset_password");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 ${
                mode === "reset_password"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Choose Your Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-indigo-500"
                  >
                    <option value="broker">Broker</option>
                    <option value="employer">Employer</option>
                    <option value="joiner">Joiner (Job Seeker)</option>
                    <option value="owner">Property Owner / Seller</option>
                    <option value="buyer">Buyer / Renter</option>
                    <option value="verifier">Property Verifier</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Location
                    </label>
                    <input
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <input
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Company / Organization (optional)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <input
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Short bio or specialty"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />

                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    New accounts require <strong>Administrator verification</strong>{" "}
                    before login access is granted.
                  </span>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {mode === "reset_password" ? "New Password" : "Password"}
              </label>
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busy
                ? "Please wait..."
                : mode === "login"
                ? "Sign In to Dashboard"
                : mode === "register"
                ? "Register & Request Verification"
                : "Update Password"}
            </button>
          </form>

          {mode === "login" && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Verified Demo Accounts (password: demo1234)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {demoUsers
                  .filter((u) => u.status === "verified")
                  .slice(0, 7)
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setEmail(u.email);
                        setPassword("demo1234");
                        setError(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                    >
                      {ROLE_META[u.role].label}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
