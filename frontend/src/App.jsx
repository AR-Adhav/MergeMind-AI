import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Briefcase,
  Zap,
  FolderKanban,
  Map,
  Users,
  User,
  ShieldCheck,
  LogOut,
  Search,
  ChevronDown,
  ChevronRight,
  Check,
  ExternalLink,
  BookOpen,
  Lock,
  Sparkles,
  TrendingUp,
  Target,
  Plus,
  Trash2,
  GitBranch,
  Globe,
  ArrowRight,
  BarChart2,
  Clock,
  MapPin,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Menu,
  X,
  Lightbulb,
  GitMerge,
  Activity,
} from "lucide-react";
import "./style.css";
import Profile from "./components/Profile";
import ProgressAnalytics from "./components/ProgressAnalytics";
import LandingPage from "./components/LandingPage";
import MergeMindLogo, { MergeMindMark } from "./components/MergeMindLogo";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const defaultSkills = "Python, SQL, basic HTML/CSS";

function getList(data, keys = []) {
  if (Array.isArray(data)) return data;
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
}

function cleanWeekTitle(title, weekNumber) {
  const cleaned = String(title || "")
    .replace(/^\s*week\s*\d+\s*[:\-–]\s*/i, "")
    .trim();
  return cleaned || `Learning Focus ${weekNumber}`;
}

function buildRoadmapViewWeeks(roadmap) {
  const weeks = getList(roadmap, ["weeks"]);

  return weeks.map((weekObj, index) => {
    const weekNumber = Number(weekObj?.week) || index + 1;
    const seenIds = {};

    const tasks = (Array.isArray(weekObj?.tasks) ? weekObj.tasks : [])
      .map((task) =>
        typeof task === "string"
          ? task.trim()
          : String(task?.task || task?.title || task?.text || "").trim()
      )
      .filter(Boolean)
      .map((text) => {
        const baseId = `week-${weekNumber}-${slugify(text)}`;
        seenIds[baseId] = (seenIds[baseId] || 0) + 1;
        const taskId =
          seenIds[baseId] > 1 ? `${baseId}-${seenIds[baseId]}` : baseId;
        return { task_id: taskId, task_text: text, week_number: weekNumber };
      });

    return {
      weekNumber,
      title: cleanWeekTitle(weekObj?.title, weekNumber),
      goal: String(weekObj?.goal || "").trim(),
      topics: Array.isArray(weekObj?.topics)
        ? weekObj.topics.map((topic) => String(topic).trim()).filter(Boolean)
        : [],
      tasks,
      miniProject: String(weekObj?.mini_project || "").trim(),
      outcome: String(weekObj?.outcome || "").trim(),
      resources: Array.isArray(weekObj?.resources)
        ? weekObj.resources.filter(
            (resource) =>
              resource &&
              typeof resource.url === "string" &&
              resource.url.startsWith("http")
          )
        : [],
    };
  });
}

function saveRoadmapLocally(userId, roadmap) {
  if (!userId) return;
  try {
    localStorage.setItem(`mergemind_roadmap_${userId}`, JSON.stringify(roadmap));
  } catch (err) {
    console.error("Could not save roadmap locally:", err);
  }
}

async function fetchSavedProgress() {
  const response = await fetch(`${API}/api/roadmap/progress`, {
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Unable to load roadmap progress.");
  const saved = {};
  const statuses = {};
  (data.tasks || []).forEach((task) => {
    saved[task.task_id] = Boolean(task.completed);
    statuses[task.task_id] = task.status || (task.completed ? "completed" : "pending");
  });
  return { completedMap: saved, statusMap: statuses };
}

async function postAuth(path, body) {
  try {
    const response = await fetch(`${API}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    return {
      ok: response.ok,
      status: response.status,
      data: data && typeof data === "object" ? data : {},
    };
  } catch (err) {
    console.error("Auth network error:", err);
    return {
      ok: false,
      status: 0,
      data: { error: "Unable to connect to the server. Check your connection and try again." },
    };
  }
}

/* =========================================================
   APP ROOT
   ========================================================= */
function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [currentUser, setCurrentUser] = useState(null);
  const [authView, setAuthView] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [skills, setSkills] = useState(defaultSkills);
  const [role, setRole] = useState("Software Developer Intern");
  const [description, setDescription] = useState("");
  const [jobs, setJobs] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [roadmapData, setRoadmapData] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoCompletedTasks, setDemoCompletedTasks] = useState({});
  const [loadingRoadmap, setLoadingRoadmap] = useState(false);
  const [durationWeeks, setDurationWeeks] = useState(4);
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [experience, setExperience] = useState("Beginner");
  const [completedTasks, setCompletedTasks] = useState({});
  const [taskStatuses, setTaskStatuses] = useState({});
  const [progressAnalytics, setProgressAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [profileActivity, setProfileActivity] = useState([]);
  const [projects, setProjects] = useState(() => {
    try {
      const saved =
        localStorage.getItem("mergemind_projects") ||
        localStorage.getItem("codebridge_projects");
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 1,
              title: "Student Task Tracker API",
              description: "A simple REST API built with Flask and Python for managing daily student tasks.",
              technologies: "Python, Flask, SQLite",
              githubUrl: "https://github.com",
              liveUrl: "",
            },
          ];
    } catch { return []; }
  });
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [jobType, setJobType] = useState("All");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadProfileActivity = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/profile/activity`, { credentials: "include" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load profile activity.");
      setProfileActivity(Array.isArray(data.activity) ? data.activity : []);
    } catch (err) {
      console.error("Profile activity error:", err);
    }
  }, []);

  const loadProgressAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const response = await fetch(`${API}/api/analytics/progress`, {
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load progress analytics.");
      setProgressAnalytics(data);
      const saved = {};
      const statuses = {};
      (data.tasks || []).forEach((task) => {
        saved[task.task_id] = Boolean(task.completed);
        statuses[task.task_id] = task.status || (task.completed ? "completed" : "pending");
      });
      setCompletedTasks(saved);
      setTaskStatuses(statuses);
    } catch (err) {
      console.error("Progress analytics error:", err);
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  function goTo(tab) {
    setActiveTab(tab);
    setError("");
    setMobileMenuOpen(false);
  }

  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch(`${API}/api/auth/me`, { credentials: "include" });
        if (response.ok) {
          const data = await response.json();
          setCurrentUser(data.user);
        } else {
          setCurrentUser(null);
        }
      } catch (err) {
        console.error("Could not check login session:", err);
        setCurrentUser(null);
      } finally {
        setAuthLoading(false);
      }
    }
    checkSession();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("mergemind_projects", JSON.stringify(projects));
    } catch (e) { console.error("Could not save projects", e); }
  }, [projects]);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const response = await fetch(`${API}/api/jobs`);
      if (!response.ok) throw new Error("Could not load opportunities.");
      const data = await response.json();
      setJobs(getList(data, ["jobs", "data", "opportunities"]));
    } catch (err) {
      setJobs([]);
      setError("Unable to load jobs. Check that your backend is running.");
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  useEffect(() => { loadJobs(); }, [loadJobs]);

  useEffect(() => {
    if (!currentUser) { setRoadmapData(null); return; }
    try {
      const saved =
        localStorage.getItem(`mergemind_roadmap_${currentUser.id}`) ||
        localStorage.getItem(`codebridge_roadmap_${currentUser.id}`);
      setRoadmapData(saved ? JSON.parse(saved) : null);
    } catch (err) {
      console.error("Could not restore roadmap:", err);
      setRoadmapData(null);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      setCompletedTasks({});
      setTaskStatuses({});
      setProgressAnalytics(null);
      return;
    }
    loadProgressAnalytics();
  }, [currentUser, loadProgressAnalytics]);

  useEffect(() => {
    if (!currentUser) { setProfileActivity([]); return; }
    async function recordVisitAndLoadActivity() {
      try {
        const visitResponse = await fetch(`${API}/api/profile/visit`, {
          method: "POST",
          credentials: "include",
        });
        if (!visitResponse.ok) throw new Error("Could not record profile visit.");
        await loadProfileActivity();
      } catch (err) {
        console.error("Activity tracking error:", err);
      }
    }
    recordVisitAndLoadActivity();
  }, [currentUser, loadProfileActivity]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const title = job.title || job.role || job.position || "";
      const company = job.company || job.organization || "";
      const text = `${title} ${company}`.toLowerCase();
      const matchesSearch = text.includes(search.toLowerCase());
      const type = job.type || job.job_type || job.category || "Internship";
      const matchesType =
        jobType === "All" ||
        String(type).toLowerCase().includes(jobType.toLowerCase());
      return matchesSearch && matchesType;
    });
  }, [jobs, search, jobType]);

  async function handleAnalyze(event) {
    event?.preventDefault();
    setError("");
    setAnalyzing(true);
    try {
      const response = await fetch(`${API}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills, target_role: role, job_description: description }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Analysis failed (HTTP ${response.status}).`);
      setAnalysis(data);
      setActiveTab("analyzer");
    } catch (err) {
      setError(err.message || "Could not connect to analysis service.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGenerateRoadmap(event) {
    event?.preventDefault();
    setError("");
    setIsDemoMode(false);
    setLoadingRoadmap(true);
    try {
      const response = await fetch(`${API}/api/roadmap`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skills,
          target_role: role,
          experience,
          hours_per_day: Number(hoursPerDay),
          duration_weeks: Number(durationWeeks),
          job_description: description,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Roadmap generation failed.");
      const viewWeeks = buildRoadmapViewWeeks(data);
      if (viewWeeks.length === 0) throw new Error("The roadmap came back empty. Please try again.");
      setRoadmapData(data);
      saveRoadmapLocally(currentUser?.id, data);
      setActiveTab("roadmap");
      const taskRecords = viewWeeks.flatMap((week) => week.tasks);
      const syncResponse = await fetch(`${API}/api/roadmap/progress/sync`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tasks: taskRecords }),
      });
      if (!syncResponse.ok) {
        const syncData = await syncResponse.json().catch(() => ({}));
        throw new Error(syncData.error || "Could not synchronize roadmap tasks.");
      }
      await Promise.all([loadProgressAnalytics(), loadProfileActivity()]);
    } catch (err) {
      console.error("Roadmap error:", err);
      setError(err.message || "Could not generate or save your roadmap.");
    } finally {
      setLoadingRoadmap(false);
    }
  }

  function handleTryDemoRoadmap() {
    setError("");
    setIsDemoMode(true);
    setActiveTab("roadmap");
  }

  async function handleRoadmapTaskChange(task, nextValue) {
    const nextStatus =
      typeof nextValue === "string"
        ? nextValue
        : nextValue
        ? "completed"
        : "pending";
    const nextCompleted = nextStatus === "completed";

    if (isDemoMode) {
      setDemoCompletedTasks((prev) => ({ ...prev, [task.task_id]: nextCompleted }));
      return;
    }
    const previousCompleted = Boolean(completedTasks[task.task_id]);
    const previousStatus = taskStatuses[task.task_id] || (previousCompleted ? "completed" : "pending");
    setCompletedTasks((prev) => ({ ...prev, [task.task_id]: nextCompleted }));
    setTaskStatuses((prev) => ({ ...prev, [task.task_id]: nextStatus }));
    try {
      const response = await fetch(`${API}/api/roadmap/progress`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_id: task.task_id,
          task_text: task.task_text,
          week_number: task.week_number,
          completed: nextCompleted,
          status: nextStatus,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save task progress.");
      await Promise.all([loadProgressAnalytics(), loadProfileActivity()]);
    } catch (err) {
      console.error("Task progress error:", err);
      setCompletedTasks((prev) => ({ ...prev, [task.task_id]: previousCompleted }));
      setTaskStatuses((prev) => ({ ...prev, [task.task_id]: previousStatus }));
      setError(err.message || "Could not save roadmap progress.");
    }
  }

  async function handleCreateTask({ task_text, status }) {
    setError("");
    try {
      const response = await fetch(`${API}/api/tasks`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task_text, status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not create task.");
      await Promise.all([loadProgressAnalytics(), loadProfileActivity()]);
      return true;
    } catch (err) {
      console.error("Create task error:", err);
      setError(err.message || "Could not create task.");
      return false;
    }
  }

  async function handleUpdateTaskStatus(task, nextStatus) {
    setError("");
    const previousCompleted = Boolean(completedTasks[task.task_id]);
    const previousStatus = taskStatuses[task.task_id] || task.status || "pending";
    const nextCompleted = nextStatus === "completed";
    setCompletedTasks((prev) => ({ ...prev, [task.task_id]: nextCompleted }));
    setTaskStatuses((prev) => ({ ...prev, [task.task_id]: nextStatus }));
    try {
      const response = await fetch(
        `${API}/api/tasks/${encodeURIComponent(task.task_id)}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not update task status.");
      await Promise.all([loadProgressAnalytics(), loadProfileActivity()]);
    } catch (err) {
      console.error("Update task status error:", err);
      setCompletedTasks((prev) => ({ ...prev, [task.task_id]: previousCompleted }));
      setTaskStatuses((prev) => ({ ...prev, [task.task_id]: previousStatus }));
      setError(err.message || "Could not update task status.");
    }
  }

  async function handleDeleteTask(task) {
    setError("");
    try {
      const response = await fetch(
        `${API}/api/tasks/${encodeURIComponent(task.task_id)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not delete task.");
      await Promise.all([loadProgressAnalytics(), loadProfileActivity()]);
    } catch (err) {
      console.error("Delete task error:", err);
      setError(err.message || "Could not delete task.");
    }
  }

  async function handleLogin(email, password) {
    setAuthError("");
    const result = await postAuth("/api/auth/login", { email, password });
    if (result.ok) {
      setCurrentUser(result.data.user);
      setActiveTab("dashboard");
      return { success: true };
    }
    if (result.status === 403 && result.data.verification_required === true) {
      return { success: false, verificationRequired: true, email: result.data.email || email };
    }
    setAuthError(result.data.error || "Login failed.");
    return { success: false };
  }

  async function handleRegister(name, email, password, accountRole) {
    setAuthError("");
    const result = await postAuth("/api/auth/register", { name, email, password, role: accountRole });
    if (result.ok) return { success: true, email: result.data.email || email };
    setAuthError(result.data.error || "Registration failed.");
    return { success: false };
  }

  async function handleVerifyEmail(email, otp) {
    const result = await postAuth("/api/auth/verify-email", { email, otp });
    if (result.ok) return { success: true, message: result.data.message || "Email verified successfully." };
    return { success: false, message: result.data.error || "Verification failed. Please try again." };
  }

  async function handleResendOtp(email) {
    const result = await postAuth("/api/auth/resend-otp", { email });
    if (result.ok) {
      return {
        success: true,
        message: result.data.message || "A new verification code has been sent to your email.",
        retryAfter: Number(result.data.retry_after) || undefined,
      };
    }
    const retryAfter = result.status === 429 ? Number(result.data.retry_after) || 60 : undefined;
    return {
      success: false,
      message: result.data.error || "Could not resend the verification code.",
      retryAfter,
    };
  }

  async function handleLogout() {
    try {
      await fetch(`${API}/api/auth/logout`, { method: "POST", credentials: "include" });
    } catch (err) {
      console.error("Logout request failed:", err);
    }
    setCurrentUser(null);
    setAuthView(null);
    setAnalysis(null);
    setProgressAnalytics(null);
    setTaskStatuses({});
    setIsDemoMode(false);
    setDemoCompletedTasks({});
    setAuthError("");
    setActiveTab("dashboard");
  }

  async function handleDeleteAccount() {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete your MergeMind AI account? This action cannot be undone."
    );
    if (!confirmed) return;
    try {
      const response = await fetch(`${API}/api/auth/account`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) { alert(data.error || "Unable to delete your account."); return; }
      setCurrentUser(null);
      setAuthView(null);
      setAnalysis(null);
      setProgressAnalytics(null);
      setTaskStatuses({});
      setIsDemoMode(false);
      setDemoCompletedTasks({});
      setAuthError("");
      setActiveTab("dashboard");
      alert("Your account has been deleted successfully.");
    } catch (error) {
      console.error("Account deletion failed:", error);
      alert("Unable to connect to the server. Please try again.");
    }
  }

  const skillGaps = getList(analysis, ["skill_gaps", "gaps"]);
  const hiringSignals = getList(analysis, ["hiring_signals", "signals"]);
  const portfolioIdeas = getList(analysis, ["portfolio_ideas", "projects"]);

  /* Loading screen */
  if (authLoading) {
    return (
      <div className="auth-loading">
        <MergeMindMark size={48} />
        <div className="loading-spinner" />
        <p>Loading MergeMind AI…</p>
      </div>
    );
  }

  /* Landing & Auth screens */
  if (!currentUser) {
    if (!authView) {
      return (
        <LandingPage
          onGetStarted={() => {
            setAuthError("");
            setAuthView("register");
          }}
          onSignIn={() => {
            setAuthError("");
            setAuthView("login");
          }}
        />
      );
    }
    return (
      <AuthScreen
        initialMode={authView}
        onBackToLanding={() => {
          setAuthError("");
          setAuthView(null);
        }}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onVerifyEmail={handleVerifyEmail}
        onResendOtp={handleResendOtp}
        onClearError={() => setAuthError("")}
        error={authError}
      />
    );
  }

  /* Determine nav items based on role */
  const navItems = [
    { tab: "dashboard",     label: "Dashboard",         Icon: LayoutDashboard },
    { tab: "opportunities", label: "Opportunities",      Icon: Briefcase },
    { tab: "analyzer",      label: "Skill Analyzer",     Icon: Zap },
    { tab: "portfolio",     label: "Portfolio Builder",  Icon: FolderKanban },
    { tab: "roadmap",       label: "Learning Roadmap",   Icon: Map },
    ...(currentUser.role === "recruiter"
      ? [{ tab: "recruiter-hub", label: "Recruiter Hub",   Icon: Users }]
      : []),
    ...(currentUser.role === "admin"
      ? [{ tab: "admin-hub", label: "Admin Panel",         Icon: ShieldCheck }]
      : []),
    { tab: "profile",       label: "My Profile",         Icon: User },
  ];

  const mobileNavItems = navItems.slice(0, 5);

  const breadcrumbLabel =
    navItems.find((n) => n.tab === activeTab)?.label ||
    activeTab.charAt(0).toUpperCase() + activeTab.slice(1);

  const initials = (currentUser.name || "MM")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const roleLabel =
    currentUser.role === "job_seeker" ? "Job Seeker"
    : currentUser.role === "recruiter" ? "Recruiter"
    : "Admin";

  return (
    <div className="app-shell">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <MergeMindLogo size={36} subtitle="CODE TOGETHER. THINK SMARTER." />
        </div>

        <div className="nav-group">
          <div className="nav-label">WORKSPACE</div>
          <nav className="sidebar-nav">
            {navItems.map(({ tab, label, Icon }) => (
              <button
                key={tab}
                className={`nav-item ${activeTab === tab ? "active" : ""}`}
                onClick={() => goTo(tab)}
              >
                <span className="nav-icon"><Icon size={16} /></span>
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Sparkles size={14} /></div>
            <strong>Code Together. Think Smarter.</strong>
            <p>Track contributions, ship tasks, and grow with AI roadmaps.</p>
            <button onClick={() => goTo("analyzer")}>
              Launch AI Scan <ArrowRight size={12} />
            </button>
          </div>

          <div className="sidebar-footer">
            <div className="avatar">{initials}</div>
            <div className="sidebar-footer-info">
              <strong>{currentUser.name}</strong>
              <span>{roleLabel}</span>
            </div>
            <button className="sidebar-logout-btn" onClick={handleLogout} title="Logout">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN AREA */}
      <main className="main-area">
        {/* Topbar */}
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)}>
              <Menu size={18} />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-separator">/</span>
              <strong>{breadcrumbLabel}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="status-pill">
              <span className="status-dot" />
              {currentUser.name}
            </div>
            <span className="user-role">{roleLabel}</span>
            <button className="logout-button" onClick={handleLogout}>
              <LogOut size={13} /> Logout
            </button>
          </div>
        </header>

        {/* Mobile drawer overlay */}
        {mobileMenuOpen && (
          <div
            style={{
              position: "fixed", inset: 0, zIndex: 50,
              background: "rgba(15,23,42,0.6)",
              display: "flex",
            }}
            onClick={() => setMobileMenuOpen(false)}
          >
            <aside
              style={{
                width: 260, height: "100%", background: "#0f172a",
                padding: "20px 12px", display: "flex", flexDirection: "column",
                gap: 4,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
                <MergeMindLogo size={32} showSubtitle={false} />
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer" }}
                >
                  <X size={20} />
                </button>
              </div>
              <nav className="sidebar-nav">
                {navItems.map(({ tab, label, Icon }) => (
                  <button
                    key={tab}
                    className={`nav-item ${activeTab === tab ? "active" : ""}`}
                    onClick={() => goTo(tab)}
                  >
                    <span className="nav-icon"><Icon size={16} /></span>
                    {label}
                  </button>
                ))}
              </nav>
            </aside>
          </div>
        )}

        {/* Page content */}
        <div className="page-content">
          {error && (
            <div className="error-message">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{error}</span>
              <button onClick={() => setError("")}><X size={16} /></button>
            </div>
          )}

          {activeTab === "dashboard" && (
            <Dashboard
              currentUser={currentUser}
              role={role}
              skills={skills}
              analysis={analysis}
              jobsCount={jobs.length}
              projectsCount={projects.length}
              progressAnalytics={progressAnalytics}
              loadingAnalytics={loadingAnalytics}
              profileActivity={profileActivity}
              onCreateTask={handleCreateTask}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onDeleteTask={handleDeleteTask}
              onNavigate={goTo}
            />
          )}

          {activeTab === "opportunities" && (
            <Opportunities
              jobs={filteredJobs}
              loading={loadingJobs}
              search={search}
              setSearch={setSearch}
              jobType={jobType}
              setJobType={setJobType}
            />
          )}

          {activeTab === "analyzer" && (
            <Analyzer
              role={role}
              setRole={setRole}
              skills={skills}
              setSkills={setSkills}
              description={description}
              setDescription={setDescription}
              analysis={analysis}
              skillGaps={skillGaps}
              hiringSignals={hiringSignals}
              analyzing={analyzing}
              onAnalyze={handleAnalyze}
              onNavigate={goTo}
            />
          )}

          {activeTab === "portfolio" && (
            <Portfolio
              projects={projects}
              setProjects={setProjects}
              ideas={portfolioIdeas}
              onAnalyze={() => goTo("analyzer")}
            />
          )}

          {activeTab === "roadmap" && (
            <Roadmap
              role={role}
              durationWeeks={durationWeeks}
              setDurationWeeks={setDurationWeeks}
              hoursPerDay={hoursPerDay}
              setHoursPerDay={setHoursPerDay}
              experience={experience}
              setExperience={setExperience}
              roadmapData={roadmapData}
              isDemoMode={isDemoMode}
              onTryDemoRoadmap={handleTryDemoRoadmap}
              onExitDemoMode={() => setIsDemoMode(false)}
              loadingRoadmap={loadingRoadmap}
              onGenerateRoadmap={handleGenerateRoadmap}
              completedTasks={isDemoMode ? demoCompletedTasks : completedTasks}
              taskStatuses={isDemoMode ? {} : taskStatuses}
              onTaskChange={handleRoadmapTaskChange}
            />
          )}

          {activeTab === "recruiter-hub" && (
            <RecruiterHub currentUser={currentUser} onJobsUpdated={loadJobs} />
          )}

          {activeTab === "admin-hub" && <AdminHub onJobsUpdated={loadJobs} />}

          {activeTab === "profile" && (
            <Profile
              currentUser={currentUser}
              onDeleteAccount={handleDeleteAccount}
              activityData={profileActivity}
            />
          )}
        </div>

        {/* Mobile bottom nav */}
        <nav className="mobile-nav">
          {mobileNavItems.map(({ tab, label, Icon }) => (
            <button
              key={tab}
              className={activeTab === tab ? "active" : ""}
              onClick={() => goTo(tab)}
            >
              <Icon size={20} />
              <small>{label.split(" ")[0]}</small>
            </button>
          ))}
        </nav>
      </main>
    </div>
  );
}

/* =========================================================
   AUTH SCREEN
   ========================================================= */
function AuthScreen({ initialMode = "login", onBackToLanding, onLogin, onRegister, onVerifyEmail, onResendOtp, onClearError, error }) {
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState("job_seeker");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [verifyEmail, setVerifyEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState("");

  const displayError = localError || error;

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setLocalError("");
    onClearError?.();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setMessage("");
    setLocalError("");
    try {
      if (mode === "register") {
        const result = await onRegister(name, email, password, role);
        if (result?.success) {
          setVerifyEmail(result.email);
          setOtp("");
          setPassword("");
          setResendCooldown(60);
          setMode("verify");
          setMessage(
            role === "recruiter"
              ? "Registration successful! We sent a 6-digit verification code. After verifying, your recruiter account will be pending approval."
              : "Registration successful! Check your email for a 6-digit verification code."
          );
        }
      } else {
        const result = await onLogin(email, password);
        if (result?.verificationRequired) {
          setVerifyEmail(result.email);
          setOtp("");
          setPassword("");
          setMode("verify");
          setMessage("Your email is not verified yet. Enter the 6-digit code sent to your email.");
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    if (submitting || otp.length !== 6) return;
    setSubmitting(true);
    setMessage("");
    setLocalError("");
    try {
      const result = await onVerifyEmail(verifyEmail, otp);
      if (result.success) {
        setEmail(verifyEmail);
        setPassword("");
        setOtp("");
        setMode("login");
        setMessage("Email verified successfully. Please log in with your credentials.");
      } else {
        setLocalError(result.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (submitting || resendCooldown > 0) return;
    setSubmitting(true);
    setMessage("");
    setLocalError("");
    try {
      const result = await onResendOtp(verifyEmail);
      if (result.success) {
        setMessage("A new verification code has been sent to your email.");
        setResendCooldown(result.retryAfter || 60);
      } else {
        setLocalError(result.message);
        if (result.retryAfter) setResendCooldown(result.retryAfter);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleOtpChange(e) {
    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
  }

  return (
    <div className="auth-page">
      {/* Left visual panel */}
      <div className="auth-visual">
        <div className="auth-visual-content">
          <div style={{ marginBottom: 44 }}>
            <MergeMindLogo size={40} subtitle="COLLABORATIVE AI PLATFORM" />
          </div>

          <h1 className="auth-visual-headline">
            Code Together. <span>Think Smarter.</span>
          </h1>
          <p className="auth-visual-desc">
            Collaborate on shared codebases, track team contributions and tasks,
            and accelerate delivery with AI-powered roadmaps and analytics.
          </p>

          <div className="auth-feature-list">
            {[
              { Icon: GitMerge,    text: "Collaborative codebase & contribution tracking" },
              { Icon: Zap,         text: "AI-powered skill gap & architecture analysis" },
              { Icon: Map,         text: "Custom weekly roadmaps + instant Demo Mode" },
              { Icon: TrendingUp,  text: "Real-time task progress & velocity analytics" },
            ].map(({ Icon, text }) => (
              <div key={text} className="auth-feature-item">
                <div className="auth-feature-icon"><Icon size={14} /></div>
                {text}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="auth-form-side">
        {onBackToLanding && (
          <button type="button" className="back-to-login-btn" onClick={onBackToLanding}>
            <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} />
            Back to MergeMind AI Overview
          </button>
        )}
        {mode === "verify" ? (
          <>
            <div className="auth-form-header">
              <h2>Verify your email</h2>
              <p>
                Enter the 6-digit code sent to <strong>{verifyEmail}</strong>
              </p>
            </div>

            <form onSubmit={handleVerify} className="auth-form">
              {displayError && (
                <div className="auth-error">
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  {displayError}
                </div>
              )}
              {message && (
                <div className="auth-success">
                  <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  {message}
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Verification Code</label>
                <input
                  className="form-input otp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={otp}
                  onChange={handleOtpChange}
                  maxLength={6}
                  pattern="[0-9]{6}"
                  required
                />
              </div>

              <button
                className="primary-button full-width auth-submit"
                type="submit"
                disabled={submitting || otp.length !== 6}
              >
                {submitting ? <><span className="button-spinner" /> Please wait…</> : "Verify Email"}
              </button>

              <button
                type="button"
                className="secondary-button"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={handleResend}
                disabled={submitting || resendCooldown > 0}
              >
                <RefreshCw size={13} />
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
              </button>

              <button type="button" className="back-to-login-btn" onClick={() => switchMode("login")}>
                <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} />
                Back to Login
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="auth-form-header">
              <h2>
                {mode === "login" ? "Welcome back." : "Create your account."}
              </h2>
              <p>
                {mode === "login"
                  ? "Continue building and collaborating with MergeMind AI."
                  : "Create your MergeMind AI workspace to code together and track progress."}
              </p>
            </div>

            <div className="auth-tabs">
              <button
                type="button"
                className={mode === "login" ? "selected" : ""}
                onClick={() => switchMode("login")}
              >
                Login
              </button>
              <button
                type="button"
                className={mode === "register" ? "selected" : ""}
                onClick={() => switchMode("register")}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {mode === "register" && (
                <>
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      className="form-input"
                      type="text"
                      placeholder="Enter your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Account Type</label>
                    <select
                      className="form-select"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    >
                      <option value="job_seeker">Job Seeker</option>
                      <option value="recruiter">Recruiter</option>
                    </select>
                  </div>
                </>
              )}

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  className="form-input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  className="form-input"
                  type="password"
                  placeholder={mode === "register" ? "Min 8 characters" : "Enter your password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={mode === "register" ? 8 : undefined}
                  required
                />
              </div>

              {displayError && (
                <div className="auth-error">
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  {displayError}
                </div>
              )}
              {message && (
                <div className="auth-success">
                  <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  {message}
                </div>
              )}

              <button
                className="primary-button full-width auth-submit"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? <><span className="button-spinner" /> Please wait…</>
                  : mode === "login"
                  ? <>Login to MergeMind AI <ArrowRight size={14} /></>
                  : <>Create Account <ArrowRight size={14} /></>
                }
              </button>
            </form>
          </>
        )}

        <div className="auth-footer">
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Lock size={11} /> Secure collaborative workspace
          </span>
          <span>MergeMind AI © 2026</span>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   DASHBOARD
   ========================================================= */
function Dashboard({
  currentUser,
  role,
  skills,
  analysis,
  jobsCount,
  projectsCount,
  progressAnalytics,
  loadingAnalytics,
  profileActivity,
  onCreateTask,
  onUpdateTaskStatus,
  onDeleteTask,
  onNavigate,
}) {
  const gapCount = getList(analysis, ["skill_gaps", "gaps"]).length;
  const firstName = (currentUser?.name || "").split(" ")[0] || "there";
  const summary = progressAnalytics?.summary || {};
  const totalTasks = Number(summary.total_tasks || 0);
  const completedTasksCount = Number(summary.completed_tasks || 0);
  const completionPct = Number(summary.completion_percentage || 0);
  const activeDaysCount = Array.isArray(profileActivity)
    ? profileActivity.filter((d) => Number(d.visits || 0) > 0 || Number(d.tasks || 0) > 0).length
    : 0;
  const recentTasks = useMemo(() => {
    const list = Array.isArray(progressAnalytics?.tasks) ? [...progressAnalytics.tasks] : [];
    return list
      .sort((a, b) => {
        const aTime = Date.parse(a.completed_at || a.created_at || 0) || 0;
        const bTime = Date.parse(b.completed_at || b.created_at || 0) || 0;
        return bTime - aTime;
      })
      .slice(0, 4);
  }, [progressAnalytics]);

  return (
    <>
      {/* Welcome */}
      <section className="welcome-row">
        <div className="welcome-text">
          <div className="eyebrow">
            <span className="eyebrow-dot" /> MERGEMIND AI WORKSPACE • CODE TOGETHER. THINK SMARTER.
          </div>
          <h1>
            Welcome back, <span>{firstName}</span>
          </h1>
          <p className="page-description">
            Manage contributions, monitor live task velocity, and accelerate delivery with AI-powered roadmaps.
          </p>
        </div>
        <div className="welcome-cta">
          <button className="primary-button" onClick={() => onNavigate("analyzer")}>
            <Zap size={15} /> Run AI Analysis
          </button>
          <button className="secondary-button" onClick={() => onNavigate("roadmap")}>
            <Map size={15} /> Open Roadmap
          </button>
        </div>
      </section>

      {/* Stats */}
      <section className="stats-grid">
        <StatCard
          label="Target Role"
          value={role}
          note="Active engineering focus"
          Icon={Target}
          tone="purple"
          trend={null}
        />
        <StatCard
          label="Task Completion"
          value={`${completionPct}%`}
          note={`${completedTasksCount} of ${totalTasks} tasks completed`}
          Icon={CheckCircle2}
          tone="green"
          trend={totalTasks > 0 ? `${totalTasks} tracked` : null}
        />
        <StatCard
          label="Open Opportunities"
          value={jobsCount}
          note="Verified listings available"
          Icon={Briefcase}
          tone="green"
          trend="Active"
        />
        <StatCard
          label="Portfolio Projects"
          value={projectsCount}
          note={`${activeDaysCount}/7 active days this week`}
          Icon={FolderKanban}
          tone="amber"
          trend={null}
        />
      </section>

      {/* Interactive Project Progress & Analytics */}
      <ProgressAnalytics
        analytics={progressAnalytics}
        loading={loadingAnalytics}
        onCreateTask={onCreateTask}
        onUpdateTaskStatus={onUpdateTaskStatus}
        onDeleteTask={onDeleteTask}
        onNavigateRoadmap={() => onNavigate("roadmap")}
      />

      {/* Dashboard grid */}
      <section className="dashboard-grid">
        {/* Career Scan panel */}
        <div className="panel">
          <div className="panel-heading">
            <div>
              <span className="section-number">01 — AI INTELLIGENCE</span>
              <h2>AI Skill &amp; Stack Analysis</h2>
              <p>Benchmark your skills against target expectations and hiring signals.</p>
            </div>
            <div className="panel-icon green-icon">
              <Zap size={18} />
            </div>
          </div>

          <div className="career-summary">
            <div className="summary-row">
              <span className="summary-label">Skills</span>
              <span className="summary-value">{skills}</span>
            </div>
            <div className="summary-row">
              <span className="summary-label">Target</span>
              <span className="summary-value">{role}</span>
            </div>
            {gapCount > 0 && (
              <div className="summary-row">
                <span className="summary-label">Skill Gaps</span>
                <span className="summary-value" style={{ color: "var(--amber)" }}>
                  {gapCount} identified
                </span>
              </div>
            )}
          </div>

          <button className="primary-button full-width" onClick={() => onNavigate("analyzer")}>
            <Zap size={14} /> Run AI Analyzer <ArrowRight size={14} />
          </button>
        </div>

        {/* Team & Recent Activity panel */}
        <div className="panel">
          <div className="panel-heading">
            <div>
              <span className="section-number">02 — ACTIVITY &amp; COLLABORATION</span>
              <h2>Recent Activity</h2>
              <p>Latest tracked tasks and workspace contributions.</p>
            </div>
            <div className="panel-icon purple-icon">
              <Activity size={18} />
            </div>
          </div>

          {recentTasks.length === 0 ? (
            <div className="career-summary" style={{ marginBottom: 14 }}>
              <div className="summary-row">
                <span className="summary-label">Collaborator</span>
                <span className="summary-value">{currentUser.name} ({currentUser.role.replace("_", " ")})</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Consistency</span>
                <span className="summary-value">{activeDaysCount}/7 active days recorded</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Next Step</span>
                <span className="summary-value">Add a task or generate a roadmap to log real activity.</span>
              </div>
            </div>
          ) : (
            <div className="recent-activity-list" style={{ marginBottom: 14 }}>
              {recentTasks.map((t) => (
                <div key={t.task_id} className="recent-activity-item">
                  <GitMerge size={14} style={{ color: t.status === "completed" ? "var(--cyan)" : "var(--purple-muted)", flexShrink: 0 }} />
                  <div>
                    <strong>{t.task_text}</strong>
                    <small>
                      Week {t.week_number} • {t.status === "completed" ? "Completed" : t.status === "in_progress" ? "In Progress" : "Pending"}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="action-list">
            <ActionItem
              Icon={Map}
              title="AI Learning Roadmap"
              text="Generate a structured weekly AI plan or preview Demo Mode."
              onClick={() => onNavigate("roadmap")}
            />
            <ActionItem
              Icon={FolderKanban}
              title="Portfolio Builder"
              text="Manage shared projects and showcase proof of work."
              onClick={() => onNavigate("portfolio")}
            />
          </div>
        </div>
      </section>

      {/* Bottom banner */}
      <div className="bottom-banner">
        <div className="banner-symbol"><Sparkles size={18} /></div>
        <div>
          <strong>MergeMind AI — Code Together. Think Smarter.</strong>
          <p>Update task progress daily to keep team analytics and learning streaks accurate.</p>
        </div>
        <button onClick={() => onNavigate("roadmap")}>
          Go to Roadmap <ArrowRight size={12} />
        </button>
      </div>
    </>
  );
}

function StatCard({ label, value, note, Icon, tone, trend }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <div className={`stat-icon ${tone}`}>
          <Icon size={18} />
        </div>
        {trend && <span className="stat-trend">{trend}</span>}
      </div>
      <div className="stat-value" style={String(value).length > 20 ? { fontSize: "1rem" } : {}}>
        {value}
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}

function ActionItem({ Icon, title, text, onClick }) {
  return (
    <button className="action-item" onClick={onClick}>
      <div className="action-item-icon">
        <Icon size={16} />
      </div>
      <span className="action-item-text">
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      <span className="action-arrow"><ArrowRight size={15} /></span>
    </button>
  );
}

/* =========================================================
   OPPORTUNITIES
   ========================================================= */
function Opportunities({ jobs, loading, search, setSearch, jobType, setJobType }) {
  return (
    <>
      <PageHeading
        eyebrow="OPPORTUNITY DISCOVERY"
        title="Find your first opportunity."
        description="Explore beginner-friendly roles and internships curated for first-time developers."
      />

      <section className="panel jobs-panel">
        <div className="jobs-toolbar">
          <div className="search-box">
            <Search size={16} style={{ color: "var(--navy-400)", flexShrink: 0 }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roles or companies…"
            />
          </div>
          <select
            className="form-select"
            value={jobType}
            onChange={(e) => setJobType(e.target.value)}
            style={{ minWidth: 170 }}
          >
            <option value="All">All opportunities</option>
            <option value="Internship">Internships</option>
            <option value="Apprenticeship">Apprenticeships</option>
            <option value="Full-time">Full-time</option>
          </select>
        </div>

        <div className="jobs-heading">
          <div>
            <h2>Available Positions</h2>
            <p>Listings verified by MergeMind AI</p>
          </div>
          <span className="result-count">{jobs.length} results</span>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Loading opportunities…</p>
          </div>
        ) : jobs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Briefcase size={22} /></div>
            <h3>No opportunities found</h3>
            <p>Try adjusting your search terms or filters.</p>
          </div>
        ) : (
          <div className="jobs-list">
            {jobs.map((job, idx) => (
              <JobCard key={`${job.source ? "sample" : "db"}-${job.id ?? idx}`} job={job} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function JobCard({ job }) {
  return (
    <article className="job-card">
      <div className="job-company-mark">{(job.company || "D").charAt(0)}</div>
      <div className="job-info">
        <div className="job-title-row">
          <h3>{job.title}</h3>
          <span className="job-type">{job.type}</span>
        </div>
        <p className="job-company">{job.company}</p>
        <p className="job-description">{job.description}</p>
        <div className="job-meta">
          <span><MapPin size={11} /> {job.location || "Remote"}</span>
          <span><DollarSign size={11} /> {job.salary || "Stipend"}</span>
        </div>
      </div>
      <div className="job-actions">
        {job.applyUrl ? (
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noreferrer"
            className="job-apply-button"
          >
            Apply <ExternalLink size={11} />
          </a>
        ) : (
          <span className="job-apply-button" style={{ cursor: "default" }}>
            {job.source || "Verified"} <CheckCircle2 size={11} />
          </span>
        )}
        <span className="demo-label">{job.source || "Verified Listing"}</span>
      </div>
    </article>
  );
}

/* =========================================================
   ANALYZER
   ========================================================= */
function Analyzer({
  role, setRole, skills, setSkills, description, setDescription,
  analysis, skillGaps, hiringSignals, analyzing, onAnalyze, onNavigate,
}) {
  return (
    <>
      <PageHeading
        eyebrow="AI CAREER ANALYSIS"
        title="Understand your career fit."
        description="Compare your current skills with target role requirements and get personalized recommendations."
      />

      <div className="analyzer-layout">
        {/* Form */}
        <form className="panel analyzer-form" onSubmit={onAnalyze}>
          <div className="panel-heading">
            <div>
              <h2>Your Starting Point</h2>
              <p>Tell us about your skills and target role.</p>
            </div>
            <div className="panel-icon green-icon"><Zap size={18} /></div>
          </div>

          <div className="form-group">
            <label className="form-label">
              Target Role
            </label>
            <input
              className="form-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Software Developer Intern"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Current Skills</label>
            <textarea
              className="form-textarea"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              rows={4}
              placeholder="e.g. Python, SQL, basic HTML/CSS…"
              required
            />
            <span className="form-label-hint">Separate skills with commas</span>
          </div>

          <div className="form-group">
            <label className="form-label">
              Job Description
              <span className="optional-badge">Optional</span>
            </label>
            <textarea
              className="form-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Paste a job description for more precise analysis…"
            />
          </div>

          <button
            className="primary-button full-width"
            type="submit"
            disabled={analyzing}
          >
            {analyzing
              ? <><span className="button-spinner" /> Analyzing with AI…</>
              : <><Zap size={14} /> Analyze my career fit <ArrowRight size={14} /></>
            }
          </button>

          <p className="privacy-note">
            <Lock size={11} />
            Your data is only used to generate analysis and is not stored permanently.
          </p>
        </form>

        {/* Results */}
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2>Career Insights</h2>
              <p>AI-powered analysis of your fit for the role.</p>
            </div>
            <div className="panel-icon purple-icon"><BarChart2 size={18} /></div>
          </div>

          {!analysis ? (
            <div className="empty-state" style={{ minHeight: 320 }}>
              <div className="empty-icon"><Zap size={22} /></div>
              <h3>No analysis yet</h3>
              <p>Fill in the form and click Analyze to see your skill gaps and hiring signals.</p>
            </div>
          ) : (
            <div className="insights-content">
              {skillGaps.length > 0 && (
                <div className="insight-block">
                  <div className="insight-block-header">
                    <div className="panel-icon green-icon" style={{ width: 28, height: 28, borderRadius: 8 }}>
                      <Target size={14} />
                    </div>
                    <h3>Skills to Develop</h3>
                  </div>
                  <div className="skill-chip-list">
                    {skillGaps.map((gap, i) => (
                      <span className="skill-chip" key={i}>
                        {typeof gap === "string" ? gap : gap.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {hiringSignals.length > 0 && (
                <div className="insight-block">
                  <div className="insight-block-header">
                    <div className="panel-icon purple-icon" style={{ width: 28, height: 28, borderRadius: 8 }}>
                      <TrendingUp size={14} />
                    </div>
                    <h3>Hiring Signals</h3>
                  </div>
                  <ul className="insight-list">
                    {hiringSignals.map((signal, i) => (
                      <li key={i}>
                        {typeof signal === "string" ? signal : signal.description}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis?.summary && (
                <div className="analysis-summary">
                  <div className="analysis-summary-label">AI SUMMARY</div>
                  <p>{analysis.summary}</p>
                </div>
              )}

              <button
                className="primary-button full-width"
                onClick={() => onNavigate("roadmap")}
                type="button"
                style={{ marginTop: 4 }}
              >
                <Map size={14} /> Generate Roadmap from this Analysis
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* =========================================================
   PORTFOLIO
   ========================================================= */
function Portfolio({ projects, setProjects, ideas, onAnalyze }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [tech, setTech] = useState("");
  const [github, setGithub] = useState("");
  const [live, setLive] = useState("");
  const [showForm, setShowForm] = useState(false);

  function handleAddProject(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setProjects([
      { id: Date.now(), title, description: desc, technologies: tech, githubUrl: github, liveUrl: live },
      ...projects,
    ]);
    setTitle(""); setDesc(""); setTech(""); setGithub(""); setLive("");
    setShowForm(false);
  }

  function handleDelete(id) {
    setProjects(projects.filter((p) => p.id !== id));
  }

  return (
    <>
      <PageHeading
        eyebrow="PROOF OF SKILLS"
        title="Portfolio Builder"
        description="Add and manage your coding projects to demonstrate real-world skills to recruiters."
      />

      {/* Add project panel */}
      <div className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-heading">
          <div>
            <h2>Your Projects ({projects.length})</h2>
            <p>Showcase your coding work to recruiters.</p>
          </div>
          <button
            className={showForm ? "secondary-button" : "primary-button"}
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? <><X size={14} /> Cancel</> : <><Plus size={14} /> Add Project</>}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleAddProject} style={{ display: "grid", gap: 14, paddingTop: 4 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Project Title</label>
                <input className="form-input" placeholder="e.g. Task Tracker API" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Technologies</label>
                <input className="form-input" placeholder="React, Flask, Python…" value={tech} onChange={(e) => setTech(e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" placeholder="Short description of what you built…" value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="form-group">
                <label className="form-label">GitHub URL</label>
                <input className="form-input" placeholder="https://github.com/…" value={github} onChange={(e) => setGithub(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Live Demo <span className="optional-badge">Optional</span></label>
                <input className="form-input" placeholder="https://…" value={live} onChange={(e) => setLive(e.target.value)} />
              </div>
            </div>
            <button className="primary-button" type="submit" style={{ justifySelf: "flex-start" }}>
              <Plus size={14} /> Add to Portfolio
            </button>
          </form>
        )}
      </div>

      {projects.length === 0 ? (
        <div className="panel">
          <div className="empty-state">
            <div className="empty-icon"><FolderKanban size={22} /></div>
            <h3>No projects yet</h3>
            <p>Add your first project to start building your portfolio.</p>
          </div>
        </div>
      ) : (
        <div className="portfolio-grid">
          {projects.map((p) => (
            <article className="panel portfolio-card" key={p.id}>
              <div className="portfolio-card-top">
                <div className="project-icon"><FolderKanban size={18} /></div>
                <span className="project-label">PROJECT</span>
              </div>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              {p.technologies && (
                <div className="skill-chip-list" style={{ marginTop: 10 }}>
                  {p.technologies
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((t, i) => (
                      <span key={`${t}-${i}`} className="skill-chip">{t}</span>
                    ))}
                </div>
              )}
              <div className="portfolio-card-footer">
                {p.githubUrl && (
                  <a href={p.githubUrl} target="_blank" rel="noreferrer" className="portfolio-link">
                    <GitBranch size={13} /> GitHub
                  </a>
                )}
                {p.liveUrl && (
                  <a href={p.liveUrl} target="_blank" rel="noreferrer" className="portfolio-link">
                    <Globe size={13} /> Live Demo
                  </a>
                )}
                <button className="portfolio-delete-btn" onClick={() => handleDelete(p.id)}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* AI suggested ideas */}
      {ideas.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <div className="page-heading" style={{ marginBottom: 16 }}>
            <div className="eyebrow">
              <span className="eyebrow-dot" /> AI SUGGESTIONS
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800 }}>Project Ideas for You</h2>
          </div>
          <div className="portfolio-grid">
            {ideas.map((idea, i) => (
              <article className="panel portfolio-card" key={i}>
                <div className="portfolio-card-top">
                  <div className="project-icon" style={{ color: "var(--cyan)", background: "var(--cyan-soft)" }}>
                    <Lightbulb size={18} />
                  </div>
                  <span className="project-label">AI IDEA</span>
                </div>
                <h3>{typeof idea === "string" ? idea : idea.title}</h3>
                <p>
                  {typeof idea === "object"
                    ? idea.description
                    : "Build this project to bridge your skill gap and impress recruiters."}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/* =========================================================
   ROADMAP
   ========================================================= */
const MODE_BADGES = {
  gemini:   { label: "AI Generated",   color: "var(--cyan)",          bg: "var(--cyan-soft)" },
  ai:       { label: "AI Generated",   color: "var(--cyan)",          bg: "var(--cyan-soft)" },
  fallback: { label: "Fallback Plan",  color: "var(--amber)",         bg: "var(--amber-light)" },
  demo:     { label: "DEMO MODE",      color: "var(--purple-muted)",  bg: "var(--purple-light)" },
};

const DEMO_ROADMAP = {
  mode: "demo",
  title: "Full Stack Developer Roadmap",
  target_role: "Full Stack Developer",
  duration_weeks: 5,
  experience: "Beginner to Job-Ready",
  weeks: [
    {
      week: 1,
      title: "Programming Fundamentals",
      goal: "Build a rock-solid foundation in core programming logic and JavaScript syntax.",
      topics: ["Variables & Types", "Control Flow", "Functions", "OOP Concepts"],
      tasks: [
        "Learn JavaScript basics",
        "Understand variables, functions and loops",
        "Learn object-oriented programming",
      ],
      mini_project: "Build a command-line task manager using JavaScript classes and arrays.",
      outcome: "Write clean, modular JavaScript functions and object-oriented code.",
    },
    {
      week: 2,
      title: "Frontend Development",
      goal: "Create modern, responsive, interactive user interfaces with React.",
      topics: ["HTML5", "CSS3 & Flexbox/Grid", "React Components", "Responsive Design"],
      tasks: [
        "HTML and CSS",
        "JavaScript and React",
        "Responsive web design",
      ],
      mini_project: "Build a responsive developer portfolio website with interactive project filters.",
      outcome: "Design and implement responsive multi-section UIs in React.",
    },
    {
      week: 3,
      title: "Backend Development",
      goal: "Design scalable server-side APIs and persist data reliably in MongoDB.",
      topics: ["Node.js", "Express.js", "RESTful Routing", "MongoDB & Schemas"],
      tasks: [
        "Node.js and Express",
        "REST APIs",
        "Database fundamentals",
        "MongoDB",
      ],
      mini_project: "Create a CRUD REST API for job listings with Express and MongoDB.",
      outcome: "Build and test REST API endpoints backed by a NoSQL database.",
    },
    {
      week: 4,
      title: "Development Tools",
      goal: "Adopt industry-standard version control, containerization, and automation workflows.",
      topics: ["Git Branching", "GitHub PRs", "Docker Containers", "CI/CD Pipelines"],
      tasks: [
        "Git and GitHub",
        "Docker fundamentals",
        "Basic CI/CD",
      ],
      mini_project: "Containerize your backend service with Docker and add a GitHub Actions test check.",
      outcome: "Collaborate via Git workflows, containerize apps, and automate checks.",
    },
    {
      week: 5,
      title: "Final Project",
      goal: "Combine frontend, backend, and deployment skills into a production-ready portfolio app.",
      topics: ["System Integration", "Environment Config", "Cloud Deployment"],
      tasks: [
        "Build a full-stack application",
        "Integrate frontend and backend",
        "Deploy the application",
      ],
      mini_project: "Ship a complete full-stack web app with live frontend and backend hosting.",
      outcome: "Demonstrate end-to-end engineering skills with a live deployed application.",
    },
  ],
};

function RoadmapWeek({ week, completedTasks, taskStatuses, onTaskChange, isDemoMode, index }) {
  const [open, setOpen] = useState(isDemoMode || week.weekNumber === 1);

  useEffect(() => {
    setOpen(isDemoMode || week.weekNumber === 1);
  }, [isDemoMode, week.weekNumber]);

  const weekTasks = week.tasks;
  const completedInWeek = weekTasks.filter((t) => completedTasks[t.task_id]).length;
  const hasProgress = completedInWeek > 0;
  const isPhaseDone = weekTasks.length > 0 && completedInWeek === weekTasks.length;
  const unitLabel = isDemoMode ? "Phase" : "Week";
  const badgeCode = isDemoMode ? `P${week.weekNumber}` : `W${week.weekNumber}`;

  return (
    <div
      className="roadmap-timeline-item"
      style={{ animationDelay: `${Math.min(index * 70, 350)}ms` }}
    >
      <div className={`timeline-marker ${isPhaseDone ? "done" : isDemoMode ? "demo" : ""}`}>
        {isPhaseDone ? <Check size={14} /> : week.weekNumber}
      </div>

      <div className={`roadmap-week ${isDemoMode ? "demo-step-card" : ""}`}>
        <div className="roadmap-week-header" onClick={() => setOpen((v) => !v)}>
          <div className={`week-number-badge ${isDemoMode ? "demo" : ""}`}>{badgeCode}</div>
          <div className="week-header-info">
            <h3>{unitLabel} {week.weekNumber}: {week.title}</h3>
            {week.goal && <p>{week.goal}</p>}
          </div>
          <span className={`week-task-count ${hasProgress ? "has-progress" : ""}`}>
            {completedInWeek}/{weekTasks.length} tasks
          </span>
          <span className={`week-chevron ${open ? "open" : ""}`}>
            <ChevronDown size={16} />
          </span>
        </div>

        {open && (
          <div className="roadmap-week-body">
            {week.topics.length > 0 && (
              <div className="week-section">
                <div className="week-section-label">
                  <BookOpen size={12} /> Topics
                </div>
                <div className="week-topics-list">
                  {week.topics.map((topic, i) => (
                    <span key={i} className="week-topic-chip">{topic}</span>
                  ))}
                </div>
              </div>
            )}

            {weekTasks.length > 0 && (
              <div className="week-section">
                <div className="week-section-label">
                  <Check size={12} /> Practical Tasks
                </div>
                <div className="task-checklist">
                  {weekTasks.map((task) => {
                    const isCompleted = Boolean(completedTasks[task.task_id]);
                    const taskStatus = taskStatuses?.[task.task_id] || (isCompleted ? "completed" : "pending");
                    const isInProgress = !isCompleted && taskStatus === "in_progress";
                    return (
                      <div
                        key={task.task_id}
                        className={`task-item ${isCompleted ? "completed" : isInProgress ? "in-progress" : ""}`}
                      >
                        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, flex: 1, cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            onChange={(e) => onTaskChange(task, e.target.checked)}
                          />
                          <div className="task-checkbox">
                            {isCompleted && <Check size={10} />}
                          </div>
                          <span className="task-text">{task.task_text}</span>
                        </label>
                        {!isDemoMode && !isCompleted && (
                          <button
                            type="button"
                            className={`task-progress-chip ${isInProgress ? "active" : ""}`}
                            onClick={() =>
                              onTaskChange(task, isInProgress ? "pending" : "in_progress")
                            }
                          >
                            {isInProgress ? "In Progress" : "Start"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {week.miniProject && (
              <div className="week-section">
                <div className="week-section-label">
                  <FolderKanban size={12} /> Mini Project
                </div>
                <div className="mini-project-box">
                  <p>{week.miniProject}</p>
                </div>
              </div>
            )}

            {week.outcome && (
              <div className="week-section">
                <div className="week-section-label">
                  <Target size={12} /> Measurable Outcome
                </div>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                  {week.outcome}
                </p>
              </div>
            )}

            {week.resources.length > 0 && (
              <div className="week-section">
                <div className="week-section-label">
                  <BookOpen size={12} /> Learning Resources
                </div>
                <div className="resource-links">
                  {week.resources.map((resource, i) => (
                    <a
                      key={`${week.weekNumber}-res-${i}`}
                      href={resource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="resource-link"
                    >
                      <ExternalLink size={13} style={{ flexShrink: 0 }} />
                      {resource.name}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Roadmap({
  role, durationWeeks, setDurationWeeks, hoursPerDay, setHoursPerDay,
  experience, setExperience, roadmapData, isDemoMode, onTryDemoRoadmap,
  onExitDemoMode, loadingRoadmap, onGenerateRoadmap,
  completedTasks, taskStatuses, onTaskChange,
}) {
  const activeRoadmap = isDemoMode ? DEMO_ROADMAP : roadmapData;
  const viewWeeks = buildRoadmapViewWeeks(activeRoadmap);
  const allTasks = viewWeeks.flatMap((w) => w.tasks);
  const completedCount = allTasks.filter((t) => Boolean(completedTasks[t.task_id])).length;
  const totalCount = allTasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const badge = activeRoadmap?.mode ? MODE_BADGES[activeRoadmap.mode] : null;
  const missingSkills = getList(activeRoadmap, ["missing_skills"]);

  return (
    <>
      <PageHeading
        eyebrow="YOUR LEARNING JOURNEY"
        title="Personalized Learning Roadmap"
        description="Generate and follow a step-by-step AI-powered study plan tailored to your goals."
      />

      {/* Config form */}
      <form className="panel roadmap-config-panel" onSubmit={onGenerateRoadmap}>
        <div className="panel-heading">
          <div>
            <h2>Configure Your Roadmap</h2>
            <p>Adjust the parameters to match your schedule and experience.</p>
          </div>
          <div className="panel-icon green-icon"><Map size={18} /></div>
        </div>

        <div className="roadmap-config-grid">
          <div className="form-group">
            <label className="form-label">Duration (weeks)</label>
            <input
              className="form-input"
              type="number"
              min="1" max="12"
              value={durationWeeks}
              onChange={(e) => setDurationWeeks(e.target.value === "" ? "" : Number(e.target.value))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Study hours / day</label>
            <input
              className="form-input"
              type="number"
              min="0.5" max="24" step="0.5"
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(e.target.value === "" ? "" : Number(e.target.value))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Experience Level</label>
            <select
              className="form-select"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
            </select>
          </div>
        </div>

        <div className="roadmap-meta-row">
          <Target size={14} />
          Target role: <strong>{role}</strong>
          <span style={{ color: "var(--text-muted)", marginLeft: 4 }}>
            — change this in Skill Analyzer
          </span>
        </div>

        <div className="roadmap-actions">
          <button className="primary-button" type="submit" disabled={loadingRoadmap}>
            {loadingRoadmap
              ? <><span className="button-spinner" /> Generating with Gemini AI…</>
              : <><Map size={14} /> Generate Custom Roadmap <ArrowRight size={14} /></>
            }
          </button>

          <button
            className="secondary-button demo-trigger-btn"
            type="button"
            onClick={onTryDemoRoadmap}
            disabled={loadingRoadmap}
          >
            <Sparkles size={14} /> Try Demo Roadmap
          </button>

          {isDemoMode && roadmapData && (
            <button
              className="secondary-button"
              type="button"
              onClick={onExitDemoMode}
            >
              Back to AI Roadmap
            </button>
          )}
        </div>
      </form>

      {/* Loading state */}
      {loadingRoadmap && (
        <div className="panel">
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Generating your personalized roadmap with Gemini AI. This can take 20–40 seconds. Please keep this page open.</p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loadingRoadmap && !activeRoadmap && (
        <div className="panel">
          <div className="empty-state">
            <div className="empty-icon"><Map size={22} /></div>
            <h3>No roadmap yet</h3>
            <p>Configure your preferences above and click Generate Custom Roadmap, or click Try Demo Roadmap for an instant preview.</p>
          </div>
        </div>
      )}

      {/* Roadmap display */}
      {!loadingRoadmap && activeRoadmap && (
        <div className={`panel roadmap-display-panel ${isDemoMode ? "is-demo" : ""}`}>
          {isDemoMode && (
            <div className="demo-info-banner" role="status">
              <Sparkles size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                You&apos;re viewing a sample demo roadmap. This roadmap is predefined for demonstration purposes and was not generated by AI.
              </span>
            </div>
          )}

          {/* Header */}
          <div className="roadmap-title-row">
            <div>
              <div className="roadmap-title-heading">
                <h2>
                  {activeRoadmap.title || `Learning Roadmap for ${role}`}
                </h2>
                {isDemoMode && (
                  <span className="demo-mode-pill">
                    <Sparkles size={11} /> DEMO MODE
                  </span>
                )}
              </div>
              <div className="roadmap-header-pills">
                {[
                  { Icon: Target,  text: activeRoadmap.target_role || role },
                  { Icon: Clock,   text: isDemoMode ? `${viewWeeks.length} phases` : `${activeRoadmap.duration_weeks || durationWeeks} weeks` },
                  ...(activeRoadmap.hours_per_day ? [{ Icon: BarChart2, text: `${activeRoadmap.hours_per_day}h/day` }] : []),
                  ...(activeRoadmap.experience ? [{ Icon: TrendingUp, text: activeRoadmap.experience }] : []),
                ].map(({ Icon, text }, idx) => (
                  <span key={`${idx}-${text}`} className="roadmap-header-pill">
                    <Icon size={13} style={{ color: isDemoMode ? "var(--purple-muted)" : "var(--cyan)" }} /> {text}
                  </span>
                ))}
              </div>
            </div>
            {badge && !isDemoMode && (
              <span
                className="mode-badge"
                style={{ color: badge.color, background: badge.bg, border: "1px solid rgba(34, 211, 238, 0.25)" }}
              >
                {badge.label}
              </span>
            )}
          </div>

          {/* Missing skills */}
          {missingSkills.length > 0 && (
            <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: "var(--radius-md)", background: "var(--amber-light)", border: "1px solid rgba(251, 191, 36, 0.3)" }}>
              <strong style={{ fontSize: 12, color: "var(--amber)" }}>Skills to build: </strong>
              <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{missingSkills.join(", ")}</span>
            </div>
          )}

          {/* Progress bar */}
          <div className="progress-bar-wrap">
            <div className="progress-bar-header">
              <strong>Overall Progress</strong>
              <span>{completedCount}/{totalCount} tasks ({progressPercent}%)</span>
            </div>
            <div className="progress-bar-track">
              <div
                className={`progress-bar-fill ${isDemoMode ? "demo" : ""}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Timeline Phases / Weeks */}
          {viewWeeks.length === 0 ? (
            <div className="empty-state" style={{ marginTop: 20 }}>
              <h3>This roadmap has no weeks.</h3>
              <p>Generate a new roadmap above.</p>
            </div>
          ) : (
            <div className="roadmap-timeline">
              {viewWeeks.map((week, idx) => (
                <RoadmapWeek
                  key={`${isDemoMode ? "demo" : "ai"}-${week.weekNumber}`}
                  week={week}
                  index={idx}
                  isDemoMode={isDemoMode}
                  completedTasks={completedTasks}
                  taskStatuses={taskStatuses}
                  onTaskChange={onTaskChange}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

/* =========================================================
   RECRUITER HUB
   ========================================================= */
function RecruiterHub({ currentUser, onJobsUpdated }) {
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [type, setType] = useState("Internship");
  const [location, setLocation] = useState("Remote");
  const [salary, setSalary] = useState("Stipend Provided");
  const [description, setDescription] = useState("");
  const [skills, setSkills] = useState("");
  const [myJobs, setMyJobs] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [requestStatus, setRequestStatus] = useState("");
  const [loadingRequest, setLoadingRequest] = useState(false);

  const isApproved = currentUser.recruiter_status === "approved";

  const fetchRecruiterJobs = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/jobs/recruiter`, { credentials: "include" });
      const data = await res.json();
      if (res.ok) setMyJobs(data.jobs || []);
    } catch (err) { console.error(err); }
  }, []);

  useEffect(() => { if (isApproved) fetchRecruiterJobs(); }, [isApproved, fetchRecruiterJobs]);

  async function sendVerificationRequest() {
    setLoadingRequest(true);
    setRequestStatus("");
    try {
      const res = await fetch(`${API}/api/recruiter/request-verification`, {
        method: "POST", credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send request.");
      setRequestStatus("success");
    } catch (err) {
      setRequestStatus("error:" + err.message);
    } finally {
      setLoadingRequest(false);
    }
  }

  async function handlePostJob(e) {
    e.preventDefault();
    setError(""); setMessage("");
    try {
      const res = await fetch(`${API}/api/jobs/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title, company, type, location, salary, description,
          skills: skills.split(",").map((s) => s.trim()),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage(data.message);
      setTitle(""); setCompany(""); setDescription(""); setSkills("");
      fetchRecruiterJobs();
      onJobsUpdated();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!isApproved) {
    return (
      <>
        <PageHeading
          eyebrow="RECRUITER PORTAL"
          title="Recruiter Hub"
          description="Post and manage job opportunities for MergeMind AI developers."
        />
        <div className="pending-info-box">
          <h3>Account Pending Verification</h3>
          <p>
            Your account status is currently <strong>{currentUser.recruiter_status}</strong>.
            The platform owner must verify your account before you can post opportunities.
          </p>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2>Request Verification</h2>
              <p>Notify the platform owner to approve your recruiter account instantly.</p>
            </div>
            <div className="panel-icon amber" style={{ background: "var(--amber-light)", color: "var(--amber)" }}>
              <ShieldCheck size={18} />
            </div>
          </div>
          {requestStatus === "success" && (
            <div className="success-message">
              <CheckCircle2 size={15} /> Verification request sent successfully!
            </div>
          )}
          {requestStatus.startsWith("error:") && (
            <div className="error-message">
              <AlertCircle size={15} /> {requestStatus.slice(6)}
            </div>
          )}
          <button className="primary-button" onClick={sendVerificationRequest} disabled={loadingRequest}>
            {loadingRequest
              ? <><span className="button-spinner" /> Sending…</>
              : <>Send Verification Request to Owner <ArrowRight size={14} /></>
            }
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeading
        eyebrow="RECRUITER PORTAL"
        title="Manage Opportunities"
        description="Post verified job openings for MergeMind AI developers."
      />

      <div className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-heading">
          <div>
            <h2>Post a New Opportunity</h2>
            <p>Fill in the details below. The post will be reviewed before going live.</p>
          </div>
          <div className="panel-icon green-icon"><Plus size={18} /></div>
        </div>

        {message && <div className="success-message" style={{ marginBottom: 16 }}><CheckCircle2 size={15} /> {message}</div>}
        {error && <div className="error-message" style={{ marginBottom: 16 }}><AlertCircle size={15} /> {error}</div>}

        <form onSubmit={handlePostJob} style={{ display: "grid", gap: 14 }}>
          <div className="recruiter-form-grid">
            <div className="form-group">
              <label className="form-label">Job Title</label>
              <input className="form-input" placeholder="Junior Python Developer" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Company Name</label>
              <input className="form-input" placeholder="Your company" value={company} onChange={(e) => setCompany(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Job Type</label>
              <select className="form-select" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="Internship">Internship</option>
                <option value="Apprenticeship">Apprenticeship</option>
                <option value="Full-time">Full-time</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Location</label>
              <input className="form-input" placeholder="Remote / Pune" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Salary / Stipend</label>
            <input className="form-input" placeholder="₹15,000 / month" value={salary} onChange={(e) => setSalary(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Job Description</label>
            <textarea className="form-textarea" placeholder="Job description and expectations…" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="form-group">
            <label className="form-label">Required Skills</label>
            <input className="form-input" placeholder="Python, Flask, SQL (comma-separated)" value={skills} onChange={(e) => setSkills(e.target.value)} />
          </div>
          <button className="primary-button" type="submit">
            Submit for Owner Verification <ArrowRight size={14} />
          </button>
        </form>
      </div>

      {/* Submitted listings */}
      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Your Submitted Listings ({myJobs.length})</h2>
            <p>Track the approval status of your job postings.</p>
          </div>
        </div>
        {myJobs.length === 0 ? (
          <div className="empty-state" style={{ padding: "32px 20px" }}>
            <div className="empty-icon"><Briefcase size={22} /></div>
            <h3>No listings yet</h3>
            <p>Your submitted job postings will appear here.</p>
          </div>
        ) : (
          <div className="jobs-list">
            {myJobs.map((job) => (
              <div key={job.id} className="job-card">
                <div className="job-company-mark">{(job.company || "D").charAt(0)}</div>
                <div className="job-info">
                  <div className="job-title-row">
                    <h3>{job.title}</h3>
                    <span className={`job-status-badge ${job.status}`}>{job.status?.toUpperCase()}</span>
                  </div>
                  <p className="job-company">{job.company}</p>
                  <p className="job-description">{job.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/* =========================================================
   ADMIN HUB
   ========================================================= */
function AdminHub({ onJobsUpdated }) {
  const [pendingRecruiters, setPendingRecruiters] = useState([]);
  const [error, setError] = useState("");

  const loadPending = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/admin/recruiters/pending`, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load pending recruiters.");
      setPendingRecruiters(data.pending_recruiters || []);
      setError("");
    } catch (err) {
      console.error(err);
      setError(err.message || "Could not load pending recruiters.");
    }
  }, []);

  useEffect(() => { loadPending(); }, [loadPending]);

  async function handleVerify(userId, status) {
    setError("");
    try {
      const res = await fetch(`${API}/api/admin/recruiters/${userId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not update recruiter status.");
      await loadPending();
      onJobsUpdated();
    } catch (err) {
      console.error(err);
      setError(err.message || "Could not update recruiter status.");
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="ADMIN OWNER CONTROL"
        title="Recruiter Verifications"
        description="Review and approve or reject recruiter account requests."
      />

      {error && (
        <div className="error-message">
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{error}</span>
          <button onClick={() => setError("")}><X size={15} /></button>
        </div>
      )}

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Pending Requests ({pendingRecruiters.length})</h2>
            <p>Approve recruiters to allow them to post job listings.</p>
          </div>
          <div className="panel-icon purple-icon"><ShieldCheck size={18} /></div>
        </div>

        {pendingRecruiters.length === 0 ? (
          <div className="empty-state" style={{ padding: "32px 20px" }}>
            <div className="empty-icon"><CheckCircle2 size={22} /></div>
            <h3>All clear</h3>
            <p>No pending recruiter requests at the moment.</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {pendingRecruiters.map((rec) => (
              <div key={rec.id} className="job-card recruiter-review-card">
                <div className="job-company-mark">{(rec.name || "R").charAt(0)}</div>
                <div className="recruiter-review-info" style={{ flex: 1 }}>
                  <h3>{rec.name}</h3>
                  <p>{rec.email}</p>
                  <small>Registered: {rec.created_at}</small>
                </div>
                <div className="admin-actions">
                  <button className="approve-btn" onClick={() => handleVerify(rec.id, "approved")}>
                    <Check size={13} /> Approve
                  </button>
                  <button className="reject-btn" onClick={() => handleVerify(rec.id, "rejected")}>
                    <X size={13} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/* =========================================================
   SHARED: PAGE HEADING
   ========================================================= */
function PageHeading({ eyebrow, title, description }) {
  return (
    <section className="page-heading">
      <div className="eyebrow">
        <span className="eyebrow-dot" /> {eyebrow}
      </div>
      <h1>{title}</h1>
      {description && <p className="page-description">{description}</p>}
    </section>
  );
}

export default App;
