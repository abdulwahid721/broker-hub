import { NextResponse } from "next/server";
import {
  applyToJob,
  createCandidateMatch,
  createJobListing,
  createWorkerRequest,
  deleteJobListing,
  updateApplicationStatus,
  updateCandidateMatchStatus,
  updateJobListing,
  upsertJoinerProfile,
} from "@/lib/store";
import type { ApplicationStatus, CandidateMatchStatus, JobStatus } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    entity?: string;
    payload?: Record<string, unknown>;
  } | null;

  if (!body?.entity || !body.payload) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const p = body.payload;

  if (body.entity === "job") {
    const job = await createJobListing({
      employerId: String(p.employerId || "usr-employer-1"),
      companyName: String(p.companyName || "Employer"),
      title: String(p.title || ""),
      category: String(p.category || "General"),
      location: String(p.location || "Remote"),
      arrangement: String(p.arrangement || "Full-time"),
      salaryMin: Number(p.salaryMin) || 0,
      salaryMax: Number(p.salaryMax) || 0,
      rateUnit: (p.rateUnit as "year" | "month" | "hour") || "year",
      vacancies: Math.max(1, Number(p.vacancies) || 1),
      requirements: Array.isArray(p.requirements) ? (p.requirements as string[]) : [],
      description: String(p.description || ""),
    });
    return NextResponse.json({ job }, { status: 201 });
  }

  if (body.entity === "worker_request") {
    const req = await createWorkerRequest({
      employerId: String(p.employerId || "usr-employer-1"),
      companyName: String(p.companyName || "Employer"),
      title: String(p.title || ""),
      category: String(p.category || "General"),
      location: String(p.location || "Remote"),
      headcount: Math.max(1, Number(p.headcount) || 1),
      budgetRate: Number(p.budgetRate) || 0,
      rateUnit: (p.rateUnit as "year" | "month" | "hour") || "year",
      requirements: Array.isArray(p.requirements) ? (p.requirements as string[]) : [],
      notes: String(p.notes || ""),
    });
    return NextResponse.json({ workerRequest: req }, { status: 201 });
  }

  if (body.entity === "application") {
    const app = await applyToJob({
      jobId: String(p.jobId || ""),
      joinerId: String(p.joinerId || "usr-joiner-1"),
      joinerName: String(p.joinerName || "Joiner"),
      expectedRate: Number(p.expectedRate) || 0,
      coverNote: String(p.coverNote || ""),
    });
    if (!app) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    return NextResponse.json({ application: app }, { status: 201 });
  }

  if (body.entity === "candidate_match") {
    const match = await createCandidateMatch({
      workerRequestId: String(p.workerRequestId || ""),
      brokerId: String(p.brokerId || "usr-broker-1"),
      brokerName: String(p.brokerName || "Gabby Maddox"),
      joinerId: String(p.joinerId || ""),
      matchScore: Number(p.matchScore) || 90,
      proposedRate: Number(p.proposedRate) || 0,
      brokerNotes: String(p.brokerNotes || ""),
    });
    if (!match) {
      return NextResponse.json({ error: "Worker request or joiner not found." }, { status: 404 });
    }
    return NextResponse.json({ candidateMatch: match }, { status: 201 });
  }

  if (body.entity === "joiner_profile") {
    const profile = await upsertJoinerProfile({
      id: p.id ? String(p.id) : undefined,
      userId: String(p.userId || "usr-joiner-1"),
      name: String(p.name || "Joiner"),
      headline: String(p.headline || ""),
      location: String(p.location || "Remote"),
      education: String(p.education || ""),
      experienceYears: Number(p.experienceYears) || 0,
      skills: Array.isArray(p.skills) ? (p.skills as string[]) : [],
      languages: Array.isArray(p.languages) ? (p.languages as string[]) : ["English"],
      cvFileName: String(p.cvFileName || "CV.pdf"),
      expectedRate: Number(p.expectedRate) || 0,
      rateUnit: (p.rateUnit as "year" | "month" | "hour") || "year",
      availability: String(p.availability || "Immediate"),
    });
    return NextResponse.json({ joinerProfile: profile });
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
  if (body.entity === "job") {
    const job = await updateJobListing(body.id, {
      status: p.status as JobStatus | undefined,
      title: p.title as string | undefined,
      location: p.location as string | undefined,
      salaryMin: p.salaryMin !== undefined ? Number(p.salaryMin) : undefined,
      salaryMax: p.salaryMax !== undefined ? Number(p.salaryMax) : undefined,
      description: p.description as string | undefined,
    });
    if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    return NextResponse.json({ job });
  }

  if (body.entity === "application") {
    const app = await updateApplicationStatus(body.id, p.status as ApplicationStatus);
    if (!app) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    return NextResponse.json({ application: app });
  }

  if (body.entity === "candidate_match") {
    const res = await updateCandidateMatchStatus(body.id, p.status as CandidateMatchStatus);
    if (!res) return NextResponse.json({ error: "Match not found." }, { status: 404 });
    return NextResponse.json(res);
  }

  return NextResponse.json({ error: "Unsupported entity." }, { status: 400 });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });
  const ok = await deleteJobListing(id);
  if (!ok) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
