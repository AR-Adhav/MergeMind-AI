<div align="center">

# MergeMind AI

### **Code Together. Think Smarter.**

An AI-powered collaborative development, task analytics, and career engineering platform built for modern developer teams and hackathon builders.

[![React](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=0F172A)](https://react.dev/)
[![Flask](https://img.shields.io/badge/Backend-Python%20%2B%20Flask%203.1-6366F1?style=for-the-badge&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-Neon%20PostgreSQL-22D3EE?style=for-the-badge&logo=postgresql&logoColor=0F172A)](https://neon.tech/)
[![Gemini AI](https://img.shields.io/badge/AI-Google%20Gemini-8B5CF6?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)

[Project Demo](#-project-demo) • [About](#-about-the-project) • [Key Features](#-key-features) • [Tech Stack](#-technology-stack) • [Architecture](#%EF%B8%8F-system-architecture) • [Run Locally](#-run-locally)

</div>

---

## 🎥 Project Demo

> **Hackathon Demonstration Video**  
> Watch the full walkthrough of **MergeMind AI**—including the redesigned dark AI SaaS workspace, live task analytics, AI skill analysis, and instant Demo Roadmap Mode:
>
> 🔗 **Demo Video:** [Watch MergeMind AI Demo Video](PASTE_GOOGLE_DRIVE_VIDEO_LINK_HERE)
>
> *(Replace `PASTE_GOOGLE_DRIVE_VIDEO_LINK_HERE` above with your shareable Google Drive link before submission.)*

---

## 💡 About the Project

**MergeMind AI** (*Code Together. Think Smarter.*) is an intelligent collaborative development platform built to help developers organize shared engineering work, manage tasks, monitor real-time project progress, and accelerate skill growth with AI-guided workflows.

Modern software development rarely happens in isolation. When multiple developers collaborate across features, sprints, and skill levels, teams need clear visibility into who is working on what, which tasks are pending or in progress, what technical gaps exist, and how fast milestones are actually moving. MergeMind AI brings **real-time task progress analytics**, **AI-powered skill & roadmap intelligence**, **portfolio proof-of-work**, and **role-based collaboration** into a single dark-mode SaaS workspace.

---

## ❗ Problem Statement

Collaborative software teams and student engineering groups frequently face five recurring challenges:

1. **Multiple developers modifying the same codebase** without clear task boundaries or shared milestone visibility.
2. **Conflicting code changes** caused by overlapping work and uncoordinated sprint priorities.
3. **Difficulty tracking individual contributions** and seeing which tasks are pending, actively in progress, or shipped.
4. **Poor task coordination** across team members with varying technical backgrounds and learning curves.
5. **Lack of project progress visibility**—relying on static checklists or guesswork instead of real completion metrics and historical velocity.

---

## 🚀 Our Solution

MergeMind AI addresses these coordination and visibility gaps using implemented full-stack workflows backed by PostgreSQL and Google Gemini:

- **Real-Time Task & Contribution Tracking**: Persists roadmap and custom project tasks in Neon PostgreSQL (`roadmap_tasks`) with three explicit lifecycle states—`pending`, `in_progress`, and `completed`—plus UTC completion timestamps (`completed_at`).
- **Live Project Progress & Velocity Analytics**: Computes actual completion percentages (`completed / total × 100`), status breakdowns, and daily/weekly/monthly completion trends directly from database records whenever tasks are created, started, completed, reopened, or deleted.
- **AI Skill & Stack Alignment**: Uses Google Gemini (`google-genai`) to analyze a developer's current skills against a target role or job description, surfacing skill gaps, hiring signals, and tailored portfolio project ideas.
- **Structured AI Learning Roadmaps + Instant Demo Mode**: Generates multi-week personalized roadmaps with topics, practical exercises, mini-projects, and learning resources—alongside a zero-latency **Demo Mode** (`Try Demo Roadmap`) for fast live demonstrations.
- **Verified Role-Based Collaboration**: Supports **Developer / Job Seeker**, **Recruiter**, and **Admin** accounts with session-based authentication, 6-digit email OTP verification, recruiter approval workflows, and curated opportunity listings.

---

## ✨ Key Features

### Live Backend & Database Features
- **Interactive Project Progress Analytics** ([ProgressAnalytics.jsx](frontend/src/components/ProgressAnalytics.jsx), `/api/analytics/progress`)
  - **Project Progress Ring**: Animated circular SVG progress indicator and bar computing `completed / total × 100` with zero-division and empty-state safety.
  - **Task Status Breakdown Doughnut**: Interactive SVG doughnut chart showing counts and percentages for **Completed**, **In Progress**, and **Pending** tasks.
  - **Task Completion Over Time Line Chart**: Interactive SVG chart with **Daily (14d)**, **Weekly (8w)**, and **Monthly (6m)** views and hover tooltips derived strictly from real `completed_at` timestamps.
  - **Project Task Tracker**: Create custom tasks (`POST /api/tasks`), change task status or reopen tasks (`PATCH /api/tasks/<task_id>`), filter by status, and delete tasks (`DELETE /api/tasks/<task_id>`). All dashboard, roadmap, and profile charts update automatically.
- **User Authentication & Role Workspaces** (`/api/auth/*`)
  - Registration, login, logout, and account deletion with PBKDF2 password hashing (`werkzeug.security`) and HTTP-only session cookies.
  - 6-digit **Email OTP Verification** with expiration, attempt limits, and resend cooldowns via SMTP.
  - Role-based navigation for **Job Seekers / Developers**, **Recruiters** (with owner verification requests and job posting), and **Admins** (pending recruiter approval panel).
- **Profile Consistency & Activity Tracking** ([Profile.jsx](frontend/src/components/Profile.jsx), `/api/profile/*`)
  - Tracks daily visits and task completions over the last 7 days with an interactive SVG growth chart and consistency score.

### Live AI Features (Google Gemini)
- **AI Skill & Gap Analyzer** (`/api/analyze`)
  - Evaluates current skills, target role, and optional job descriptions to return structured JSON containing **skill gaps**, **hiring signals**, and **portfolio project ideas**.
  - Includes request timeouts and automatic failover across configured Gemini fallback models (`gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3.1-flash-lite`) if the primary model experiences high demand or timeouts.
- **Personalized AI Learning Roadmaps** (`/api/roadmap`)
  - Generates 1–12 week roadmaps tailored to daily study hours, experience level, and target role, complete with weekly topics, practical tasks, mini-projects, measurable outcomes, and documentation links.
  - Syncs generated tasks directly to PostgreSQL (`/api/roadmap/progress/sync`) for persistent tracking.

### Frontend & Hackathon Demo Features
- **Demo Roadmap Mode** (`Try Demo Roadmap` in [App.jsx](frontend/src/App.jsx))
  - Instantly loads a predefined 5-phase **Full Stack Developer Roadmap** (`Programming Fundamentals`, `Frontend Development`, `Backend Development`, `Development Tools`, `Final Project`) with step-based timeline cards, local task toggling, a `DEMO MODE` badge, and a clear informational banner—without calling the AI API or modifying database progress.
- **Portfolio Builder** ([App.jsx](frontend/src/App.jsx))
  - Allows developers to add, showcase, and remove portfolio projects (persisted in browser `localStorage`) alongside AI-suggested project ideas.
- **Opportunities Discovery** (`/api/jobs`)
  - Combines live admin-approved recruiter job postings from PostgreSQL with 2 clearly labeled sample demo opportunities for immediate exploration.

---

## 🛠️ Technology Stack

Verified directly from [package.json](frontend/package.json), [requirements.txt](backend/requirements.txt), and [app.py](backend/app.py):

| Layer | Technologies |
|---|---|
| **Frontend** | React, Vite, Modern CSS (`style.css`, `Profile.css`), Lucide React (`lucide-react`), Custom Interactive SVG Charts & Logo Assets |
| **Backend** | Python, Flask `3.1.0`, Flask-CORS `5.0.0`, Gunicorn, `python-dotenv` `1.0.1`, Werkzeug Security, `smtplib` (SMTP OTP), `requests` `2.32.3`, `PyMuPDF` `1.25.1` |
| **Database** | Neon PostgreSQL via `psycopg[binary]` (`users`, `email_verifications`, `jobs`, `roadmap_tasks`, `profile_visits`) |
| **AI Integration** | Google Gemini API (`google-genai` SDK with `GenerateContentConfig`, `HttpOptions` timeouts, and multi-model fallback) |
| **Development Tools** | Git, GitHub, Vite Dev Server, VS Code (`.vscode/settings.json`), Render (Backend) & Vercel (Frontend) deployment configuration |

---

## 🔄 Application Workflow

1. **Landing & Onboarding**: New visitors land on the **MergeMind AI** overview page featuring the brand identity (*Code Together. Think Smarter.*), workflow overview, and **Get Started** / **Sign In** actions.
2. **Account Registration & Email OTP**: Users sign up as a **Job Seeker / Developer** or **Recruiter**, verify their email with a 6-digit OTP sent via SMTP, and enter their authenticated workspace.
3. **Dashboard & Real-Time Analytics**: On the **Dashboard**, users inspect overall completion %, task status breakdowns, and completion-over-time charts, and can create, start (`in_progress`), complete, reopen, or delete tasks directly in the **Project Task Tracker**.
4. **AI Skill Analysis**: In **Skill Analyzer**, users enter their current skills, target role, and optional job description to receive AI-identified skill gaps, hiring signals, and project ideas.
5. **Learning Roadmap & Demo Mode**: In **Learning Roadmap**, users can either generate a custom multi-week Gemini AI roadmap synced to PostgreSQL or click **Try Demo Roadmap** for an instant 5-phase timeline preview in `DEMO MODE`.
6. **Portfolio, Opportunities & Profile**: Users showcase projects in **Portfolio Builder**, browse verified listings in **Opportunities**, manage postings/approvals in **Recruiter Hub** or **Admin Panel**, and monitor 7-day consistency in **My Profile**.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    U[Developer / Recruiter / Admin] --> FE[React + Vite Frontend]
    FE -->|REST API + Session Cookies| BE[Flask REST API]
    BE -->|psycopg| DB[(Neon PostgreSQL)]
    BE -->|google-genai SDK + Model Fallback| AI[Google Gemini API]
    BE -->|SMTP STARTTLS| MAIL[Email OTP & Verification Alerts]
    DB --> BE
    AI --> BE
    BE --> FE
    FE --> U
```

---

## 📁 Project Structure

```text
CodeBridge_AI_Starter/
├── backend/
│   ├── app.py                     # Flask REST API, auth, OTP, PostgreSQL, Gemini AI & analytics
│   └── requirements.txt           # Python dependencies
├── frontend/
│   ├── public/
│   │   └── mergemind-favicon.svg  # Custom MergeMind AI SVG favicon
│   ├── src/
│   │   ├── components/
│   │   │   ├── LandingPage.jsx    # MergeMind AI landing page
│   │   │   ├── MergeMindLogo.jsx  # Reusable SVG mark & wordmark
│   │   │   ├── Profile.jsx        # User profile & 7-day consistency SVG chart
│   │   │   └── ProgressAnalytics.jsx # Progress ring, doughnut, line chart & task tracker
│   │   ├── App.jsx                # Root app shell, auth, dashboard, analyzer, roadmap & hubs
│   │   ├── main.jsx               # React entry point
│   │   ├── Profile.css            # Dark SaaS profile styles
│   │   └── style.css              # MergeMind AI dark design system & responsive layout
│   ├── index.html                 # App metadata & favicon
│   ├── package.json               # Frontend dependencies & scripts
│   └── vite.config.js             # Vite configuration
└── README.md
```

---

## 🔌 Core API Endpoints

| Category | Endpoints |
|---|---|
| **Health** | `GET /api/health` |
| **Authentication** | `POST /api/auth/register`, `POST /api/auth/verify-email`, `POST /api/auth/resend-otp`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `DELETE /api/auth/account` |
| **AI Services** | `POST /api/analyze`, `POST /api/roadmap` |
| **Tasks & Analytics** | `GET /api/analytics/progress`, `POST /api/tasks`, `PATCH /api/tasks/<task_id>`, `DELETE /api/tasks/<task_id>`, `GET /api/roadmap/progress`, `POST /api/roadmap/progress`, `POST /api/roadmap/progress/sync` |
| **Profile Activity** | `POST /api/profile/visit`, `GET /api/profile/activity` |
| **Opportunities & Admin** | `GET /api/jobs`, `POST /api/jobs/create`, `GET /api/jobs/recruiter`, `POST /api/recruiter/request-verification`, `GET /api/admin/recruiters/pending`, `POST /api/admin/recruiters/<user_id>/verify` |

---

## 💻 Run Locally

### Prerequisites
- Python **3.11+**
- Node.js **20+**
- PostgreSQL database URL (e.g., [Neon](https://neon.tech/))
- Google Gemini API key ([Google AI Studio](https://aistudio.google.com/))

### 1. Clone the Repository

```bash
git clone https://github.com/AR-Adhav/CodeBridge-AI.git
cd CodeBridge-AI
```

### 2. Configure & Start the Backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env` with your credentials:

```env
FLASK_SECRET_KEY=your_secret_key
DATABASE_URL=your_postgresql_connection_string

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.8-flash
# Optional comma-separated fallback models:
# GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.1-flash-lite

FRONTEND_URL=http://localhost:5173
SESSION_COOKIE_SECURE=False
SESSION_COOKIE_SAMESITE=Lax

# Optional SMTP settings for Email OTP & Recruiter Verification
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@example.com
SMTP_PASS=your_app_password

# Optional platform owner admin account
OWNER_EMAIL=owner@example.com
OWNER_PASSWORD=your_admin_password
```

Start the Flask API server:

```bash
python app.py
```

Backend runs at `http://127.0.0.1:5000`.

### 3. Configure & Start the Frontend

Open a second terminal from the project root:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Start the Vite dev server:

```bash
npm run dev
```

Open the local URL displayed by Vite (typically `http://localhost:5173`).

---

## 🔐 Security & Data Integrity

- Secrets (`FLASK_SECRET_KEY`, `DATABASE_URL`, `GEMINI_API_KEY`, SMTP credentials) are loaded strictly from environment variables and never hardcoded or exposed in API error responses.
- Passwords and OTPs are hashed using `werkzeug.security`.
- Session cookies use `HttpOnly` and configurable `SameSite` / `Secure` attributes.
- CORS is explicitly restricted to configured frontend origins (`localhost` / `127.0.0.1` ports `5173`/`5174` and `FRONTEND_URL`), with credential support enabled.

---

<div align="center">

**MergeMind AI — Code Together. Think Smarter.**  
Built by **Ashutosh Adhav** ([@AR-Adhav](https://github.com/AR-Adhav))

</div>
