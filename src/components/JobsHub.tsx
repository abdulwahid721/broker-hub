"use client";

import { useMemo, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  FileText,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { SafeUser } from "@/lib/auth";
import type { SafeBrokerSnapshot } from "@/lib/store";
import type {
  ApplicationStatus,
  CandidateMatchStatus,
  JobListing,
  JobStatus,
  JoinerProfile,
} from "@/lib/types";

interface JobsHubProps {
  snapshot: SafeBrokerSnapshot;
  currentUser: SafeUser;
  onRefresh: () => Promise<void>;
}

export function JobsHub({ snapshot, currentUser, onRefresh }: JobsHubProps) {
  const [subTab, setSubTab] = useState<
    "jobs" | "joiners" | "requests" | "applications"
  >("jobs");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | JobStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Post job modal
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [jobCategory, setJobCategory] = useState("Engineering");
  const [jobLocation, setJobLocation] = useState("Austin, TX (Hybrid)");
  const [jobArrangement, setJobArrangement] = useState("Full-time · Hybrid");
  const [salaryMin, setSalaryMin] = useState("90000");
  const [salaryMax, setSalaryMax] = useState("125000");
  const [rateUnit, setRateUnit] = useState<"year" | "month" | "hour">("year");
  const [vacancies, setVacancies] = useState("1");
  const [jobReqs, setJobReqs] = useState("TypeScript, Teamwork");
  const [jobDesc, setJobDesc] = useState("");

  // Worker request modal
  const [showReqForm, setShowReqForm] = useState(false);
  const [reqTitle, setReqTitle] = useState("");
  const [reqCategory, setReqCategory] = useState("Operations");
  const [reqLocation, setReqLocation] = useState("Austin, TX");
  const [reqHeadcount, setReqHeadcount] = useState("1");
  const [reqBudget, setReqBudget] = useState("85000");
  const [reqNotes, setReqNotes] = useState("");

  // Apply modal
  const [applyJob, setApplyJob] = useState<JobListing | null>(null);
  const [applyRate, setApplyRate] = useState("");
  const [applyNote, setApplyNote] = useState("");

  // Matchmaker state
  const [matchRequestId, setMatchRequestId] = useState("");
  const [matchJoinerId, setMatchJoinerId] = useState("");
  const [matchScore, setMatchScore] = useState("92");
  const [matchRate, setMatchRate] = useState("110000");
  const [matchNotes, setMatchNotes] = useState("");

  // Joiner CV editor
  const existingProfile = snapshot.joinerProfiles.find(
    (p) => p.userId === currentUser.id
  ) || snapshot.joinerProfiles[0];
  const [editingProfile, setEditingProfile] = useState<JoinerProfile | null>(null);

  const [busy, setBusy] = useState(false);

  const canPostJob =
    currentUser.role === "employer" ||
    currentUser.role === "admin" ||
    currentUser.role === "broker";

  const categories = useMemo(() => {
    const set = new Set(snapshot.jobs.map((j) => j.category));
    return ["all", ...Array.from(set)];
  }, [snapshot.jobs]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.jobs.filter((job) => {
      if (statusFilter !== "all" && job.status !== statusFilter) return false;
      if (categoryFilter !== "all" && job.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return [
        job.title,
        job.companyName,
        job.location,
        job.category,
        ...job.requirements,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.jobs, search, statusFilter, categoryFilter]);

  const filteredJoiners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.joinerProfiles.filter((jp) => {
      if (!q) return true;
      return [
        jp.name,
        jp.headline,
        jp.location,
        jp.education,
        ...jp.skills,
        ...jp.languages,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.joinerProfiles, search]);

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "job",
          payload: {
            employerId: currentUser.id,
            companyName: currentUser.organization || currentUser.name,
            title: jobTitle,
            category: jobCategory,
            location: jobLocation,
            arrangement: jobArrangement,
            salaryMin: Number(salaryMin),
            salaryMax: Number(salaryMax),
            rateUnit,
            vacancies: Number(vacancies),
            requirements: jobReqs
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            description: jobDesc,
          },
        }),
      });
      setShowJobForm(false);
      setJobTitle("");
      setJobDesc("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateWorkerRequest(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "worker_request",
          payload: {
            employerId: currentUser.id,
            companyName: currentUser.organization || currentUser.name,
            title: reqTitle,
            category: reqCategory,
            location: reqLocation,
            headcount: Number(reqHeadcount),
            budgetRate: Number(reqBudget),
            rateUnit: "year",
            requirements: ["Broker Vetted"],
            notes: reqNotes,
          },
        }),
      });
      setShowReqForm(false);
      setReqTitle("");
      setReqNotes("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!applyJob) return;
    setBusy(true);
    try {
      await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "application",
          payload: {
            jobId: applyJob.id,
            joinerId: currentUser.id,
            joinerName: currentUser.name,
            expectedRate: Number(applyRate) || applyJob.salaryMin,
            coverNote: applyNote,
          },
        }),
      });
      setApplyJob(null);
      setApplyNote("");
      setSubTab("applications");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleJobStatus(jobId: string, status: JobStatus) {
    await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "job", id: jobId, payload: { status } }),
    });
    await onRefresh();
  }

  async function handleDeleteJob(jobId: string) {
    await fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, {
      method: "DELETE",
    });
    await onRefresh();
  }

  async function handleApplicationStatus(appId: string, status: ApplicationStatus) {
    await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "application",
        id: appId,
        payload: { status },
      }),
    });
    await onRefresh();
  }

  async function handleCreateMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!matchRequestId || !matchJoinerId) return;
    setBusy(true);
    try {
      await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "candidate_match",
          payload: {
            workerRequestId: matchRequestId,
            brokerId: currentUser.id,
            brokerName: currentUser.name,
            joinerId: matchJoinerId,
            matchScore: Number(matchScore),
            proposedRate: Number(matchRate),
            brokerNotes: matchNotes,
          },
        }),
      });
      setMatchNotes("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleMatchStatus(matchId: string, status: CandidateMatchStatus) {
    await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "candidate_match",
        id: matchId,
        payload: { status },
      }),
    });
    await onRefresh();
  }

  async function handleSaveJoinerProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProfile) return;
    setBusy(true);
    try {
      await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "joiner_profile",
          payload: editingProfile,
        }),
      });
      setEditingProfile(null);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Sub-navigation & actions */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "jobs", label: `Job Listings (${snapshot.jobs.length})` },
            {
              id: "joiners",
              label: `Joiner CVs & Talent (${snapshot.joinerProfiles.length})`,
            },
            {
              id: "requests",
              label: `Worker Requests & Matches (${snapshot.workerRequests.length})`,
            },
            {
              id: "applications",
              label: `Applications (${snapshot.applications.length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                subTab === tab.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPostJob && (
            <>
              <button
                type="button"
                onClick={() => setShowJobForm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Post Job
              </button>
              <button
                type="button"
                onClick={() => setShowReqForm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Request Broker Workers
              </button>
            </>
          )}
          {currentUser.role === "joiner" && existingProfile && (
            <button
              type="button"
              onClick={() => setEditingProfile({ ...existingProfile })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              <FileText className="h-3.5 w-3.5" />
              Edit My CV Profile
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter */}
      {(subTab === "jobs" || subTab === "joiners") && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                subTab === "jobs"
                  ? "Search job titles, companies, skills, locations..."
                  : "Search joiners by skills, languages, location..."
              }
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
            />
          </div>

          {subTab === "jobs" && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "all" ? "All Categories" : cat}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | JobStatus)
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="filled">Filled</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* TAB: JOBS */}
      {subTab === "jobs" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredJobs.map((job) => (
            <article
              key={job.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {job.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        job.status === "open"
                          ? "bg-emerald-50 text-emerald-700"
                          : job.status === "filled"
                          ? "bg-sky-50 text-sky-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {job.status}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {job.vacancies} vacancy(ies)
                    </span>
                  </div>
                  <div className="text-right text-sm font-bold text-slate-900">
                    {formatCurrency(job.salaryMin)}–{formatCurrency(job.salaryMax)}
                    <span className="text-xs font-normal text-slate-500">
                      /{job.rateUnit}
                    </span>
                  </div>
                </div>

                <h3 className="mt-2.5 text-base font-semibold text-slate-900">
                  {job.title}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">
                    {job.companyName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.location}
                  </span>
                  <span>{job.arrangement}</span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  {job.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {job.requirements.map((r) => (
                    <span
                      key={r}
                      className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400">
                  Posted {formatShortDate(job.createdAt)}
                </span>
                <div className="flex items-center gap-2">
                  {(currentUser.role === "employer" ||
                    currentUser.role === "admin") && (
                    <>
                      <select
                        value={job.status}
                        onChange={(e) =>
                          handleJobStatus(job.id, e.target.value as JobStatus)
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700"
                      >
                        <option value="open">Open</option>
                        <option value="filled">Filled</option>
                        <option value="closed">Closed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteJob(job.id)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete job"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={job.status !== "open"}
                    onClick={() => {
                      setApplyJob(job);
                      setApplyRate(String(job.salaryMin));
                    }}
                    className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {job.status === "open" ? "Apply for Job" : job.status.toUpperCase()}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TAB: JOINERS DIRECTORY & CVs */}
      {subTab === "joiners" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredJoiners.map((jp) => (
            <article
              key={jp.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {jp.name}
                    </h3>
                    <p className="text-xs font-medium text-sky-700">
                      {jp.headline}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {jp.availability}
                  </span>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  <div>
                    <strong>Location:</strong> {jp.location}
                  </div>
                  <div>
                    <strong>Education:</strong> {jp.education}
                  </div>
                  <div>
                    <strong>Experience:</strong> {jp.experienceYears} years ·{" "}
                    <strong>Languages:</strong> {jp.languages.join(", ")}
                  </div>
                  <div>
                    <strong>Expected:</strong> {formatCurrency(jp.expectedRate)}/
                    {jp.rateUnit}
                  </div>
                  <div className="inline-flex items-center gap-1 text-indigo-700 font-medium pt-1">
                    <FileText className="h-3.5 w-3.5" />
                    {jp.cvFileName}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {jp.skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              {(currentUser.role === "broker" ||
                currentUser.role === "admin") && (
                <button
                  type="button"
                  onClick={() => {
                    setMatchJoinerId(jp.userId);
                    setMatchRate(String(jp.expectedRate));
                    setSubTab("requests");
                  }}
                  className="mt-4 w-full rounded-xl border border-slate-900 bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Match to Worker Request
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {/* TAB: WORKER REQUESTS & BROKER CANDIDATE MATCHES */}
      {subTab === "requests" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Employer Worker Requests ({snapshot.workerRequests.length})
            </h3>
            {snapshot.workerRequests.map((wr) => (
              <div
                key={wr.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {wr.status.toUpperCase()}
                    </span>
                    <h4 className="mt-1.5 text-sm font-semibold text-slate-900">
                      {wr.title}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {wr.companyName} · {wr.location} · {wr.headcount} worker(s) ·
                      Budget {formatCurrency(wr.budgetRate)}/{wr.rateUnit}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600">{wr.notes}</p>
              </div>
            ))}

            {(currentUser.role === "broker" || currentUser.role === "admin") && (
              <form
                onSubmit={handleCreateMatch}
                className="space-y-3 rounded-2xl border border-violet-200 bg-violet-50/50 p-4"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-violet-900">
                  <UserCheck className="h-4 w-4" />
                  Broker Matchmaker — Recommend Joiner to Employer
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    required
                    value={matchRequestId}
                    onChange={(e) => setMatchRequestId(e.target.value)}
                    className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs outline-none"
                  >
                    <option value="">Select Worker Request...</option>
                    {snapshot.workerRequests.map((wr) => (
                      <option key={wr.id} value={wr.id}>
                        {wr.title} ({wr.companyName})
                      </option>
                    ))}
                  </select>
                  <select
                    required
                    value={matchJoinerId}
                    onChange={(e) => setMatchJoinerId(e.target.value)}
                    className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs outline-none"
                  >
                    <option value="">Select Joiner...</option>
                    {snapshot.joinerProfiles.map((jp) => (
                      <option key={jp.id} value={jp.userId}>
                        {jp.name} ({jp.headline})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={matchScore}
                    onChange={(e) => setMatchScore(e.target.value)}
                    placeholder="Match %"
                    className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={matchRate}
                    onChange={(e) => setMatchRate(e.target.value)}
                    placeholder="Proposed Rate"
                    className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs outline-none"
                  />
                </div>
                <input
                  required
                  value={matchNotes}
                  onChange={(e) => setMatchNotes(e.target.value)}
                  placeholder="Why this joiner fits the role..."
                  className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                >
                  Submit Candidate Recommendation
                </button>
              </form>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Broker Candidate Recommendations ({snapshot.candidateMatches.length})
            </h3>
            {snapshot.candidateMatches.map((cm) => (
              <div
                key={cm.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                        {cm.matchScore}% Match
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                        {cm.status}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-sm font-semibold text-slate-900">
                      {cm.joinerName} → {cm.requestTitle}
                    </h4>
                    <p className="text-xs text-slate-500">
                      Broker: {cm.brokerName} · Employer: {cm.companyName} ·{" "}
                      {formatCurrency(cm.proposedRate)}/{cm.rateUnit}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600">{cm.brokerNotes}</p>

                {cm.status !== "hired" && cm.status !== "rejected" && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleMatchStatus(cm.id, "accepted")}
                      className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Employer Shortlist
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMatchStatus(cm.id, "hired")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Hire & Record Commission
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMatchStatus(cm.id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: APPLICATIONS */}
      {subTab === "applications" && (
        <div className="space-y-3">
          {snapshot.applications.map((app) => (
            <div
              key={app.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-sky-700">
                    {app.status}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatShortDate(app.createdAt)}
                  </span>
                </div>
                <h4 className="mt-1 text-sm font-semibold text-slate-900">
                  {app.joinerName} → {app.jobTitle} ({app.companyName})
                </h4>
                <p className="text-xs text-slate-500">
                  Expected: {formatCurrency(app.expectedRate)} · {app.coverNote}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    "shortlisted",
                    "interview",
                    "offered",
                    "hired",
                    "rejected",
                  ] as ApplicationStatus[]
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleApplicationStatus(app.id, st)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize ${
                      app.status === st
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* POST JOB MODAL */}
      {showJobForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateJob}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                <Briefcase className="mr-1.5 inline h-4 w-4" />
                Post Job Advertisement
              </h3>
              <button
                type="button"
                onClick={() => setShowJobForm(false)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>
            <input
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job Title"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={jobCategory}
                onChange={(e) => setJobCategory(e.target.value)}
                placeholder="Category"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                value={jobLocation}
                onChange={(e) => setJobLocation(e.target.value)}
                placeholder="Location"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
                placeholder="Min Salary"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                value={salaryMax}
                onChange={(e) => setSalaryMax(e.target.value)}
                placeholder="Max Salary"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={rateUnit}
                onChange={(e) =>
                  setRateUnit(e.target.value as "year" | "month" | "hour")
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="year">/year</option>
                <option value="month">/month</option>
                <option value="hour">/hour</option>
              </select>
              <input
                type="number"
                min={1}
                value={vacancies}
                onChange={(e) => setVacancies(e.target.value)}
                placeholder="Vacancies"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <input
              value={jobArrangement}
              onChange={(e) => setJobArrangement(e.target.value)}
              placeholder="Arrangement (e.g. Full-time · Hybrid)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={jobReqs}
              onChange={(e) => setJobReqs(e.target.value)}
              placeholder="Requirements (comma-separated)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Job responsibilities & details..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white"
            >
              Publish Job
            </button>
          </form>
        </div>
      )}

      {/* WORKER REQUEST MODAL */}
      {showReqForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateWorkerRequest}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Request Broker to Find Workers
              </h3>
              <button
                type="button"
                onClick={() => setShowReqForm(false)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>
            <input
              required
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder="Request Title (e.g. Need 2 Warehouse Leads)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value)}
                placeholder="Category"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                value={reqLocation}
                onChange={(e) => setReqLocation(e.target.value)}
                placeholder="Location"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                value={reqHeadcount}
                onChange={(e) => setReqHeadcount(e.target.value)}
                placeholder="Headcount"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                value={reqBudget}
                onChange={(e) => setReqBudget(e.target.value)}
                placeholder="Annual Budget"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              required
              rows={3}
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              placeholder="Describe ideal joiner skills & timeline..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white"
            >
              Submit Worker Request
            </button>
          </form>
        </div>
      )}

      {/* APPLY MODAL */}
      {applyJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleApply}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Apply to {applyJob.title}
              </h3>
              <button
                type="button"
                onClick={() => setApplyJob(null)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Applying as <strong>{currentUser.name}</strong>
            </p>
            <input
              type="number"
              required
              value={applyRate}
              onChange={(e) => setApplyRate(e.target.value)}
              placeholder="Expected Compensation"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={applyNote}
              onChange={(e) => setApplyNote(e.target.value)}
              placeholder="Cover note & availability..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white"
            >
              Submit Application
            </button>
          </form>
        </div>
      )}

      {/* EDIT JOINER CV MODAL */}
      {editingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveJoinerProfile}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Update Joiner CV & Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>
            <input
              required
              value={editingProfile.headline}
              onChange={(e) =>
                setEditingProfile({ ...editingProfile, headline: e.target.value })
              }
              placeholder="Headline"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={editingProfile.education}
                onChange={(e) =>
                  setEditingProfile({
                    ...editingProfile,
                    education: e.target.value,
                  })
                }
                placeholder="Education"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={editingProfile.cvFileName}
                onChange={(e) =>
                  setEditingProfile({
                    ...editingProfile,
                    cvFileName: e.target.value,
                  })
                }
                placeholder="CV Document Filename"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={editingProfile.skills.join(", ")}
                onChange={(e) =>
                  setEditingProfile({
                    ...editingProfile,
                    skills: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Skills (comma-separated)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={editingProfile.languages.join(", ")}
                onChange={(e) =>
                  setEditingProfile({
                    ...editingProfile,
                    languages: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Languages (comma-separated)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-sky-700 py-2.5 text-sm font-semibold text-white"
            >
              Save CV Profile
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
