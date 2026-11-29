import {
  ArrowRight,
  GitBranch,
  GitMerge,
  Sparkles,
  Zap,
  BarChart3,
  CheckCircle2,
  Users,
  Layers,
  Map,
  ShieldCheck,
  Terminal,
  Briefcase,
} from "lucide-react";
import MergeMindLogo from "./MergeMindLogo";

const FEATURES = [
  {
    Icon: GitMerge,
    tone: "indigo",
    title: "Collaborative Codebases",
    description:
      "Coordinate shared repositories, align pull requests, and keep every developer's contributions visible in one place.",
  },
  {
    Icon: Zap,
    tone: "cyan",
    title: "AI Skill & Gap Analyzer",
    description:
      "Benchmark your stack against target roles, uncover missing engineering skills, and surface recruiter-ready signals.",
  },
  {
    Icon: Map,
    tone: "purple",
    title: "Adaptive AI Roadmaps",
    description:
      "Generate structured week-by-week learning plans with mini-projects, or launch Demo Mode instantly during live walkthroughs.",
  },
  {
    Icon: BarChart3,
    tone: "cyan",
    title: "Live Progress Analytics",
    description:
      "Monitor real task completion velocity, status breakdowns, and daily, weekly, or monthly momentum without manual spreadsheets.",
  },
  {
    Icon: Users,
    tone: "indigo",
    title: "Role-Based Workspaces",
    description:
      "Dedicated experiences for developers, verified recruiters, and platform admins with secure session authentication.",
  },
  {
    Icon: Briefcase,
    tone: "purple",
    title: "Portfolio & Opportunities",
    description:
      "Showcase shipped projects, connect proof-of-work to live listings, and turn team progress into career opportunities.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    Icon: GitBranch,
    title: "Align Your Team & Stack",
    description:
      "Define target roles, map contributor skills, and organize shared milestones so everyone starts from a clear technical baseline.",
  },
  {
    step: "02",
    Icon: Layers,
    title: "Track Tasks & Contributions",
    description:
      "Break work into pending, in-progress, and completed tasks. Every status change automatically updates team and project dashboards.",
  },
  {
    step: "03",
    Icon: Sparkles,
    title: "Ship Smarter with AI",
    description:
      "Use AI-generated roadmaps, portfolio suggestions, and real-time analytics to resolve bottlenecks and ship production code faster.",
  },
];

export default function LandingPage({ onGetStarted, onSignIn }) {
  return (
    <div className="landing-page">
      {/* Top Navbar */}
      <header className="landing-nav-wrap">
        <div className="landing-container landing-nav">
          <a href="#top" className="landing-brand-link" aria-label="MergeMind AI Home">
            <MergeMindLogo size={36} subtitle="COLLABORATIVE AI PLATFORM" />
          </a>

          <nav className="landing-nav-links" aria-label="Primary">
            <a href="#features">Features</a>
            <a href="#workflow">Workflow</a>
            <a href="#ai-engine">AI Engine</a>
            <a href="#analytics">Analytics</a>
          </nav>

          <div className="landing-nav-actions">
            <button type="button" className="mm-btn-ghost" onClick={onSignIn}>
              Sign In
            </button>
            <button type="button" className="primary-button" onClick={onGetStarted}>
              Get Started <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div className="landing-hero-copy">
            <div className="mm-pill-badge">
              <Sparkles size={13} />
              <span>AI-POWERED COLLABORATIVE ENGINEERING</span>
            </div>

            <h1 className="landing-hero-title">
              Code Together.
              <span>Think Smarter.</span>
            </h1>

            <p className="landing-hero-desc">
              <strong>MergeMind AI</strong> is an intelligent collaborative development platform where developers work on shared codebases, manage individual contributions, track real-time task progress, and accelerate growth with AI-guided roadmaps.
            </p>

            <div className="landing-hero-cta">
              <button type="button" className="primary-button landing-cta-lg" onClick={onGetStarted}>
                Get Started <ArrowRight size={15} />
              </button>
              <button type="button" className="secondary-button landing-cta-lg" onClick={onSignIn}>
                Sign In
              </button>
            </div>

            <div className="landing-hero-highlights">
              <span><CheckCircle2 size={14} /> Real-time task &amp; velocity charts</span>
              <span><CheckCircle2 size={14} /> Gemini AI roadmaps + instant Demo Mode</span>
              <span><CheckCircle2 size={14} /> Verified OTP auth &amp; role workspaces</span>
            </div>
          </div>

          {/* Hero Interactive Workspace Preview */}
          <div className="landing-hero-preview" aria-hidden="true">
            <div className="preview-window">
              <div className="preview-window-bar">
                <div className="preview-dots">
                  <span /><span /><span />
                </div>
                <span className="preview-window-title">mergemind.ai / workspace</span>
                <span className="preview-live-tag">LIVE SYNC</span>
              </div>

              <div className="preview-metrics-row">
                <div className="preview-metric-box">
                  <small>Project Completion</small>
                  <strong>78.4%</strong>
                  <div className="preview-mini-bar"><div style={{ width: "78%" }} /></div>
                </div>
                <div className="preview-metric-box">
                  <small>Active Sprint Tasks</small>
                  <strong>18 / 23</strong>
                  <span className="preview-cyan-note">+5 shipped this week</span>
                </div>
              </div>

              <div className="preview-branch-card">
                <div className="preview-branch-header">
                  <GitMerge size={15} />
                  <span>Collaboration Stream</span>
                </div>
                <div className="preview-stream-list">
                  <div className="preview-stream-item">
                    <span className="stream-dot cyan" />
                    <div>
                      <strong>API Auth &amp; CORS Guard</strong>
                      <small>Merged to main • Completed</small>
                    </div>
                    <span className="stream-tag done">Done</span>
                  </div>
                  <div className="preview-stream-item">
                    <span className="stream-dot purple" />
                    <div>
                      <strong>AI Roadmap Timeline Engine</strong>
                      <small>Active branch • In Progress</small>
                    </div>
                    <span className="stream-tag progress">Active</span>
                  </div>
                  <div className="preview-stream-item">
                    <span className="stream-dot indigo" />
                    <div>
                      <strong>Task Velocity Analytics</strong>
                      <small>Synced with Neon PostgreSQL</small>
                    </div>
                    <span className="stream-tag done">Live</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <div className="eyebrow"><span className="eyebrow-dot" /> PLATFORM CAPABILITIES</div>
            <h2>Everything your engineering team needs in one workspace</h2>
            <p>
              Built for modern developer teams, hackathon builders, and rising engineers looking to coordinate code, tasks, and AI guidance seamlessly.
            </p>
          </div>

          <div className="landing-features-grid">
            {FEATURES.map(({ Icon, tone, title, description }) => (
              <article key={title} className="panel landing-feature-card">
                <div className={`landing-feature-icon ${tone}`}>
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Collaboration Workflow */}
      <section id="workflow" className="landing-section landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-head">
            <div className="eyebrow"><span className="eyebrow-dot" /> COLLABORATION WORKFLOW</div>
            <h2>From shared ideas to merged, measurable progress</h2>
            <p>
              Keep contributors aligned across branches, tasks, and skill milestones with zero friction.
            </p>
          </div>

          <div className="landing-workflow-grid">
            {WORKFLOW_STEPS.map(({ step, Icon, title, description }) => (
              <div key={step} className="panel landing-workflow-card">
                <div className="workflow-step-top">
                  <span className="workflow-step-num">{step}</span>
                  <div className="landing-feature-icon indigo">
                    <Icon size={18} />
                  </div>
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI-Powered Development + Project Analytics */}
      <section id="ai-engine" className="landing-section">
        <div className="landing-container landing-split-grid">
          <div className="panel landing-showcase-card">
            <div className="eyebrow"><span className="eyebrow-dot" /> AI-POWERED DEVELOPMENT</div>
            <h2>Turn skill gaps into actionable engineering roadmaps</h2>
            <p>
              MergeMind AI analyzes your current stack against real job descriptions and generates week-by-week learning plans, hiring signals, and portfolio project ideas—plus an instant Demo Mode for fast walkthroughs.
            </p>
            <ul className="landing-check-list">
              <li><Terminal size={15} /> Gemini-powered Skill Gap &amp; Hiring Signal Detection</li>
              <li><Map size={15} /> Customizable multi-week roadmaps with mini-projects</li>
              <li><Sparkles size={15} /> Zero-latency Demo Roadmap Mode for live presentations</li>
            </ul>
            <button type="button" className="primary-button" onClick={onGetStarted}>
              Launch AI Workspace <ArrowRight size={14} />
            </button>
          </div>

          <div id="analytics" className="panel landing-showcase-card analytics-showcase">
            <div className="eyebrow"><span className="eyebrow-dot" /> PROJECT ANALYTICS</div>
            <h2>Real metrics from actual task completions</h2>
            <p>
              Every completed, reopened, created, or updated task automatically drives your Project Progress Ring, Status Breakdown Doughnut, and Daily/Weekly/Monthly Velocity Charts.
            </p>

            <div className="showcase-analytics-preview">
              <div className="showcase-stat-pill">
                <span className="showcase-dot emerald" />
                <div>
                  <strong>Progress Ring</strong>
                  <small>Completed / Total × 100</small>
                </div>
              </div>
              <div className="showcase-stat-pill">
                <span className="showcase-dot amber" />
                <div>
                  <strong>Status Breakdown</strong>
                  <small>Completed, In Progress, Pending</small>
                </div>
              </div>
              <div className="showcase-stat-pill">
                <span className="showcase-dot cyan" />
                <div>
                  <strong>Completion Velocity</strong>
                  <small>Real timestamped history</small>
                </div>
              </div>
            </div>

            <div className="landing-security-note">
              <ShieldCheck size={15} />
              <span>Backed by Neon PostgreSQL, session cookies, and email OTP verification.</span>
            </div>
          </div>
        </div>
      </section>

      {/* Modern Footer */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div>
            <MergeMindLogo size={32} subtitle="CODE TOGETHER. THINK SMARTER." />
            <p className="landing-footer-copy">
              Intelligent collaborative development, task analytics, and AI career guidance.
            </p>
          </div>

          <div className="landing-footer-links">
            <a href="#features">Features</a>
            <a href="#workflow">Workflow</a>
            <a href="#ai-engine">AI Engine</a>
            <a href="#analytics">Analytics</a>
            <button type="button" onClick={onSignIn}>Sign In</button>
          </div>
        </div>
        <div className="landing-container landing-footer-bottom">
          <span>MergeMind AI © 2026</span>
          <span>Code Together. Think Smarter.</span>
        </div>
      </footer>
    </div>
  );
}
