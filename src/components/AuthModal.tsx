"use client";

import { useState } from "react";
import { X, KeyRound, UserPlus, LogIn } from "lucide-react";
import { ROLE_META } from "@/lib/format";
import type { SafeUser } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

interface AuthModalProps {
  users: SafeUser[];
  onClose: () => void;
  onAuthenticated: (user: SafeUser, isNew?: boolean) => void;
}

export function AuthModal({
  users,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register" | "reset_password">(
    "login"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("gabby@nexusbroker.io");
  const [password, setPassword] = useState("demo1234");
  const [role, setRole] = useState<UserRole>("broker");
  const [organization, setOrganization] = useState("");
  const [location, setLocation] = useState("Austin, TX");
  const [bio, setBio] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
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
      if (mode === "reset_password") {
        setMessage("Password updated! You can now log in with your new password.");
        setMode("login");
        return;
      }
      onAuthenticated(data.user, mode === "register");
      onClose();
    } catch {
      setError("Network error while authenticating.");
    } finally {
      setBusy(false);
    }
  }

  const demoAccounts = users.slice(0, 7);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Account Access & Role-Based Sign In
            </h2>
            <p className="text-xs text-slate-500">
              Register as Broker, Employer, Joiner, Owner, or Buyer/Renter (demo password: <code>demo1234</code>).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 ${
                mode === "login" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setEmail("");
                setPassword("");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 ${
                mode === "register" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 ${
                mode === "reset_password"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Reset Password
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 px-6 py-4 max-h-[70vh] overflow-y-auto">
          {mode === "register" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Account Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                  >
                    <option value="broker">Broker</option>
                    <option value="employer">Employer</option>
                    <option value="joiner">Joiner (Job Seeker)</option>
                    <option value="owner">Property Owner / Seller</option>
                    <option value="buyer">Buyer / Renter</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Company / Org (Optional)
                  </label>
                  <input
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Organization"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Location
                  </label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Short Bio / Specialty
                </label>
                <input
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="e.g. Licensed real estate & talent broker"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {busy
              ? "Working..."
              : mode === "login"
              ? "Sign In"
              : mode === "register"
              ? "Create Account"
              : "Update Password"}
          </button>

          {mode === "login" && (
            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Quick Fill Demo Accounts (password: demo1234)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {demoAccounts.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setEmail(u.email);
                      setPassword("demo1234");
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                  >
                    {u.name} ({ROLE_META[u.role].label})
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
