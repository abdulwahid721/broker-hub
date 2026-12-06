"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Award,
  Bell,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  FileText,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  ShieldAlert,
  User,
  Wrench,
} from "lucide-react";
import { formatCurrency, formatShortDate } from "@/lib/format";
import { clearSessionUser, getSessionUser } from "@/lib/session";
import type { SafeUser } from "@/lib/auth";
import type { SafeBrokerSnapshot } from "@/lib/store";
import type { JobListing } from "@/lib/types";

interface JoinerDashboardClientProps {
  initialSnapshot: SafeBrokerSnapshot;
}

type JoinerSection =
  | "overview"
  | "profile"
  | "education"
  | "skills"
  | "documents"
  | "find_jobs"
  | "applications"
  | "brokers"
  | "interviews"
  | "employment"
  | "messages"
  | "settings";

export function JoinerDashboardClient({
  initialSnapshot,
}: JoinerDashboardClientProps) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<SafeBrokerSnapshot>(initialSnapshot);
  const [currentUser] = useState<SafeUser | null>(() => {
    const stored = getSessionUser();
    if (stored && stored.role === "joiner" && stored.status === "verified") {
      return stored;
    }
    return null;
  });

  const [section, setSection] = useState<JoinerSection>("overview");
  const [search, setSearch] = useState("");
  const [jobCategory, setJobCategory] = useState("all");
  const [jobLocation, setJobLocation] = useState("");
  const [minSalary, setMinSalary] = useState("");

  // Profile & CV local editable fields
  const myProfile =
    snapshot.joinerProfiles.find((p) => p.userId === currentUser?.id) ||
    snapshot.joinerProfiles[0];

  const [fullName, setFullName] = useState(currentUser?.name || "");
  const [phone, setPhone] = useState(currentUser?.phone || "+1 (555) 608-1122");
  const [address, setAddress] = useState(currentUser?.location || "Austin, TX");
  const [gender, setGender] = useState("Prefer not to say");
  const [dob, setDob] = useState("");
  const [education, setEducation] = useState(
    myProfile?.education || "B.S. Computer Science"
  );
  const [institution, setInstitution] = useState("University of Texas");
  const [gradYear, setGradYear] = useState("2020");
  const [skillsText, setSkillsText] = useState(
    myProfile?.skills.join(", ") || "TypeScript, Next.js"
  );
  const [languagesText, setLanguagesText] = useState(
    myProfile?.languages.join(", ") || "English"
  );
  const [expYears, setExpYears] = useState(
    String(myProfile?.experienceYears || 5)
  );
  const [prevEmployer, setPrevEmployer] = useState("CloudScale Inc.");
  const [cvFile, setCvFile] = useState(
    myProfile?.cvFileName || "Resume_2026.pdf"
  );
  const [eduCert, setEduCert] = useState("Degree_Certificate.pdf");
  const [proCert, setProCert] = useState("AWS_Solutions_Architect.pdf");

  // Apply modal
  const [applyTarget, setApplyTarget] = useState<JobListing | null>(null);
  const [applyRate, setApplyRate] = useState("");
  const [applyNote, setApplyNote] = useState("");

  // Messaging & Settings
  const [msgRecipient, setMsgRecipient] = useState("Gabby Maddox (Broker)");
  const [msgText, setMsgText] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/broker", { cache: "no-store" });
    if (res.ok) {
      setSnapshot((await res.json()) as SafeBrokerSnapshot);
    }
  }

  function handleLogout() {
    clearSessionUser();
    router.push("/");
  }

  const myApps = useMemo(
    () =>
      snapshot.applications.filter(
        (a) => !currentUser || a.joinerId === currentUser.id
      ),
    [snapshot.applications, currentUser]
  );

  const myMatches = useMemo(
    () =>
      snapshot.candidateMatches.filter(
        (m) => !currentUser || m.joinerId === currentUser.id
      ),
    [snapshot.candidateMatches, currentUser]
  );

  const openJobs = useMemo(
    () => snapshot.jobs.filter((j) => j.status === "open"),
    [snapshot.jobs]
  );

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = jobLocation.trim().toLowerCase();
    const minSal = Number(minSalary) || 0;
    return openJobs.filter((j) => {
      if (jobCategory !== "all" && j.category !== jobCategory) return false;
      if (loc && !j.location.toLowerCase().includes(loc)) return false;
      if (minSal && j.salaryMax < minSal) return false;
      if (!q) return true;
      return [j.title, j.companyName, j.location, ...j.requirements]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [openJobs, search, jobCategory, jobLocation, minSalary]);

  if (!currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            Joiner Access Required
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Please sign in with a verified Joiner account to open this
            dashboard.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Go to Login / Register
          </Link>
        </div>
      </div>
    );
  }

  const profileCompletion = Math.min(
    100,
    [fullName, phone, address, education, skillsText, cvFile].filter(Boolean)
      .length * 16 + 4
  );

  const interviewedCount =
    myApps.filter((a) => a.status === "interview").length +
    snapshot.appointments.filter((a) => a.kind === "interview").length;

  async function saveProfileToBackend(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "joiner_profile",
        payload: {
          id: myProfile?.id,
          userId: currentUser.id,
          name: fullName || currentUser.name,
          headline: `${education} · ${expYears} yrs exp`,
          location: address,
          education: `${education} — ${institution} (${gradYear})`,
          experienceYears: Number(expYears) || 1,
          skills: skillsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          languages: languagesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          cvFileName: cvFile,
          expectedRate: myProfile?.expectedRate || 95000,
          rateUnit: myProfile?.rateUnit || "year",
          availability: "Immediate",
        },
      }),
    });
    setSavedNotice("Profile & CV details saved!");
    await refresh();
  }

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!applyTarget || !currentUser) return;
    await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "application",
        payload: {
          jobId: applyTarget.id,
          joinerId: currentUser.id,
          joinerName: currentUser.name,
          expectedRate: Number(applyRate) || applyTarget.salaryMin,
          coverNote: applyNote,
        },
      }),
    });
    setApplyTarget(null);
    setApplyNote("");
    setSection("applications");
    await refresh();
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!msgText.trim() || !currentUser) return;
    await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "message",
        payload: {
          channelKey: "general",
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderRole: "joiner",
          recipientLabel: msgRecipient,
          text: msgText,
        },
      }),
    });
    setMsgText("");
    await refresh();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser || !newPassword) return;
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "reset_password",
        email: currentUser.email,
        password: newPassword,
      }),
    });
    setNewPassword("");
    setSavedNotice("Password updated successfully.");
  }

  const navItems: { id: JoinerSection; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "profile", label: "My Profile", icon: <User className="h-4 w-4" /> },
    { id: "education", label: "Education", icon: <GraduationCap className="h-4 w-4" /> },
    { id: "skills", label: "Skills & Exp", icon: <Wrench className="h-4 w-4" /> },
    { id: "documents", label: "CV & Docs", icon: <FileText className="h-4 w-4" /> },
    { id: "find_jobs", label: "Find Jobs", icon: <Search className="h-4 w-4" /> },
    { id: "applications", label: "My Applications", icon: <Briefcase className="h-4 w-4" /> },
    { id: "brokers", label: "Broker Connect", icon: <Handshake className="h-4 w-4" /> },
    { id: "interviews", label: "Interviews & Offers", icon: <CalendarClock className="h-4 w-4" /> },
    { id: "employment", label: "My Employment", icon: <Award className="h-4 w-4" /> },
    { id: "messages", label: "Messages", icon: <MessageSquare className="h-4 w-4" /> },
    { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen bg-[#f5f6fa] text-slate-900">
      {/* Dark Navy Sidebar matching Hirelly reference */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between bg-[#0d111d] px-4 py-5 text-slate-300 md:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 text-white">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold">
              J
            </div>
            <span className="text-base font-bold tracking-tight">
              NexusJoiner.
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setSavedNotice(null);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-400 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search jobs, companies, skills..."
              className="w-full rounded-xl bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 sm:inline-flex">
              Profile {profileCompletion}%
            </span>
            <button
              type="button"
              onClick={() => setSection("messages")}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
              <span className="hidden text-xs font-semibold text-slate-800 sm:inline">
                {currentUser.name}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 md:hidden"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 space-y-5 p-6">
          {savedNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
              {savedNotice}
            </div>
          )}

          {/* 1. DASHBOARD OVERVIEW */}
          {section === "overview" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
                <p className="text-xs text-slate-500">
                  Track your monthly job search, interviews, and broker matches.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Gradient Summary Card */}
                <div className="grid grid-cols-2 gap-3 rounded-2xl bg-gradient-to-br from-blue-50 via-indigo-50 to-amber-50 p-5 border border-slate-200/80">
                  <div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                      <Briefcase className="h-4 w-4" />
                    </div>
                    <div className="mt-3 text-3xl font-bold text-slate-900">
                      {myApps.length}
                    </div>
                    <div className="text-xs text-slate-600">
                      Total Job Applied
                    </div>
                  </div>
                  <div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white">
                      <CalendarClock className="h-4 w-4" />
                    </div>
                    <div className="mt-3 text-3xl font-bold text-slate-900">
                      {interviewedCount}
                    </div>
                    <div className="text-xs text-slate-600">Interviewed</div>
                  </div>
                </div>

                {/* Job Applied Donut */}
                <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Job Applied
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Available: {openJobs.length}
                    </p>
                    <p className="text-xs text-slate-500">
                      Shortlisted:{" "}
                      {myApps.filter((a) => a.status === "shortlisted").length}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSection("applications")}
                      className="mt-3 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      View All Job Applied &gt;
                    </button>
                  </div>
                  <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90">
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="transparent"
                      stroke="#e2e8f0"
                      strokeWidth="14"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="transparent"
                      stroke="#2563eb"
                      strokeWidth="14"
                      strokeDasharray="150 226"
                    />
                  </svg>
                </div>

                {/* Upcoming Interview */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Upcoming Interview
                  </h2>
                  {snapshot.appointments
                    .filter((a) => a.kind === "interview")
                    .slice(0, 1)
                    .map((apt) => (
                      <div
                        key={apt.id}
                        className="mt-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs"
                      >
                        <div className="font-semibold text-slate-900">
                          {apt.title}
                        </div>
                        <div className="mt-0.5 text-slate-500">
                          {apt.partyAName} · {apt.scheduledAt}
                        </div>
                      </div>
                    ))}
                  <button
                    type="button"
                    onClick={() => setSection("interviews")}
                    className="mt-3 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    View Schedule &gt;
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Recent Applications History */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 text-sm font-bold text-slate-900">
                    Recent Applications History
                  </h2>
                  <div className="space-y-2.5">
                    {myApps.map((app) => (
                      <div
                        key={app.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {app.jobTitle}
                          </div>
                          <div className="text-slate-500">
                            {app.companyName} · {formatShortDate(app.createdAt)}
                          </div>
                        </div>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-blue-700">
                          {app.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Available / Saved Jobs */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      Recommended & Available Jobs
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("find_jobs")}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Browse All &gt;
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {openJobs.slice(0, 4).map((job) => (
                      <div
                        key={job.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {job.title}
                          </div>
                          <div className="text-slate-500">
                            {job.companyName} · {job.location}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setApplyTarget(job);
                            setApplyRate(String(job.salaryMin));
                          }}
                          className="rounded-lg bg-blue-600 px-3 py-1 font-semibold text-white"
                        >
                          Apply
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. MY PROFILE */}
          {section === "profile" && (
            <form
              onSubmit={saveProfileToBackend}
              className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-base font-bold text-slate-900">
                My Personal Profile ({profileCompletion}% complete)
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={currentUser.email}
                  disabled
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                />
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Address / Location"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option>Prefer not to say</option>
                  <option>Male</option>
                  <option>Female</option>
                </select>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Profile
              </button>
            </form>
          )}

          {/* 3. EDUCATION & QUALIFICATIONS */}
          {section === "education" && (
            <form
              onSubmit={saveProfileToBackend}
              className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-base font-bold text-slate-900">
                Education & Qualifications
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <input
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Institution Name"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  placeholder="Qualification & Field of Study"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={gradYear}
                  onChange={(e) => setGradYear(e.target.value)}
                  placeholder="Graduation Year"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Education
              </button>
            </form>
          )}

          {/* 4. SKILLS & EXPERIENCE */}
          {section === "skills" && (
            <form
              onSubmit={saveProfileToBackend}
              className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-base font-bold text-slate-900">
                Skills, Experience & Languages
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <input
                  value={prevEmployer}
                  onChange={(e) => setPrevEmployer(e.target.value)}
                  placeholder="Previous Employer"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  value={expYears}
                  onChange={(e) => setExpYears(e.target.value)}
                  placeholder="Years of Experience"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Skills (comma-separated)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={languagesText}
                  onChange={(e) => setLanguagesText(e.target.value)}
                  placeholder="Languages (comma-separated)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Skills & Experience
              </button>
            </form>
          )}

          {/* 5. CV & DOCUMENTS */}
          {section === "documents" && (
            <form
              onSubmit={saveProfileToBackend}
              className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-base font-bold text-slate-900">
                CV & Certificates
              </h2>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold">CV / Resume</label>
                  <input
                    value={cvFile}
                    onChange={(e) => setCvFile(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">
                    Educational Certificate
                  </label>
                  <input
                    value={eduCert}
                    onChange={(e) => setEduCert(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">
                    Professional Certificate
                  </label>
                  <input
                    value={proCert}
                    onChange={(e) => setProCert(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Update Documents
              </button>
            </form>
          )}

          {/* 6. FIND JOBS */}
          {section === "find_jobs" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
                <select
                  value={jobCategory}
                  onChange={(e) => setJobCategory(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <option value="all">All Categories</option>
                  <option value="Engineering">Engineering</option>
                  <option value="Design">Design</option>
                  <option value="Operations">Operations</option>
                </select>
                <input
                  value={jobLocation}
                  onChange={(e) => setJobLocation(e.target.value)}
                  placeholder="Filter by location..."
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={minSalary}
                  onChange={(e) => setMinSalary(e.target.value)}
                  placeholder="Min salary..."
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex justify-between">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                        {job.category}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatCurrency(job.salaryMin)}–
                        {formatCurrency(job.salaryMax)}/{job.rateUnit}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-slate-900">
                      {job.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {job.companyName} · {job.location} · {job.arrangement}
                    </p>
                    <p className="mt-2 text-xs text-slate-600">
                      {job.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setApplyTarget(job);
                        setApplyRate(String(job.salaryMin));
                      }}
                      className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Apply for Job
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. JOB APPLICATIONS */}
          {section === "applications" && (
            <div className="space-y-3">
              {myApps.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-sm">
                      {app.jobTitle} ({app.companyName})
                    </div>
                    <div className="text-slate-500">
                      Expected: {formatCurrency(app.expectedRate)} ·{" "}
                      {app.coverNote}
                    </div>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold uppercase text-blue-700">
                    {app.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 8. BROKER CONNECTION */}
          {section === "brokers" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {snapshot.users
                  .filter((u) => u.role === "broker" && u.status === "verified")
                  .map((b) => (
                    <div
                      key={b.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 text-xs"
                    >
                      <div className="text-sm font-bold text-slate-900">
                        {b.name}
                      </div>
                      <div className="text-slate-500">
                        {b.organization} · {b.location}
                      </div>
                      <p className="mt-2 text-slate-600">{b.bio}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setMsgRecipient(`${b.name} (Broker)`);
                          setSection("messages");
                        }}
                        className="mt-3 rounded-xl bg-slate-900 px-3.5 py-1.5 font-semibold text-white"
                      >
                        Contact Broker
                      </button>
                    </div>
                  ))}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  Broker-Recommended Jobs ({myMatches.length})
                </h3>
                {myMatches.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-slate-50 p-3 text-xs mb-2"
                  >
                    <strong>{m.requestTitle}</strong> at {m.companyName} (
                    {m.matchScore}% match via {m.brokerName}) —{" "}
                    <span className="uppercase font-semibold text-blue-700">
                      {m.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9. INTERVIEWS & JOB OFFERS */}
          {section === "interviews" && (
            <div className="space-y-3">
              {snapshot.appointments
                .filter((a) => a.kind === "interview")
                .map((apt) => (
                  <div
                    key={apt.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-xs"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {apt.title}
                      </div>
                      <div className="text-slate-500">
                        {apt.partyAName} · {apt.scheduledAt} ·{" "}
                        {apt.locationOrLink}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {apt.status}
                    </span>
                  </div>
                ))}
            </div>
          )}

          {/* 10. MY EMPLOYMENT */}
          {section === "employment" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Employment & Placement History
              </h2>
              {snapshot.transactions
                .filter((t) => t.market === "jobs")
                .map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-xl bg-slate-50 p-3.5 mb-2"
                  >
                    <div className="font-semibold text-slate-900">
                      {tx.title}
                    </div>
                    <div className="text-slate-500">
                      Employer: {tx.providerName} · {tx.agreementSummary}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* 11. MESSAGES & NOTIFICATIONS */}
          {section === "messages" && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900">
                Messages with Brokers & Employers
              </h2>
              <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                {snapshot.messages.map((m) => (
                  <div key={m.id} className="rounded-xl bg-slate-50 p-3">
                    <strong>{m.senderName}</strong> → {m.recipientLabel}:{" "}
                    {m.text}
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendMessage} className="flex gap-2 text-xs">
                <input
                  value={msgRecipient}
                  onChange={(e) => setMsgRecipient(e.target.value)}
                  className="w-48 rounded-xl border border-slate-200 px-3 py-2"
                />
                <input
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white"
                >
                  Send
                </button>
              </form>
            </div>
          )}

          {/* 12. SETTINGS */}
          {section === "settings" && (
            <form
              onSubmit={handleChangePassword}
              className="max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-xs"
            >
              <h2 className="text-sm font-bold text-slate-900">
                Account Settings
              </h2>
              <input
                type="password"
                minLength={4}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New Password"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white"
              >
                Update Password
              </button>
            </form>
          )}
        </main>
      </div>

      {/* APPLY MODAL */}
      {applyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleApply}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Apply to {applyTarget.title}
              </h3>
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>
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
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white"
            >
              Submit Application
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
