# MergeMind AI

### Code Together. Think Smarter.

An AI-powered collaborative development, task analytics, and career engineering platform designed to help developers organize projects, track progress, analyze skills, and build personalized learning roadmaps.

<div align="center">

[![React](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=0F172A)](https://react.dev/)
[![Flask](https://img.shields.io/badge/Backend-Python%20%2B%20Flask-6366F1?style=for-the-badge&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-Neon%20PostgreSQL-22D3EE?style=for-the-badge&logo=postgresql&logoColor=0F172A)](https://neon.tech/)
[![Gemini AI](https://img.shields.io/badge/AI-Google%20Gemini-8B5CF6?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)

**[Project Demo](#-project-demo) • [Features](#-key-features) • [Technology Stack](#-technology-stack) • [Architecture](#-system-architecture) • [Installation](#-run-locally)**

</div>

---

## 🎥 Project Demo

Watch the complete demonstration of MergeMind AI, including its dashboard, task analytics, AI skill analysis, personalized learning roadmaps, and interactive demo mode.

<div align="center">

[![Watch MergeMind AI Demo](https://img.shields.io/badge/▶%20Watch%20Project%20Demo-Google%20Drive-4285F4?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/file/d/1fsrXtQ6Z9Qvp1SVPwnKxJ3d3dzLl0GQp/view?usp=drive_link)

</div>

---

## 💡 About the Project

**MergeMind AI** is an intelligent platform designed to improve collaboration, project organization, and developer growth.

In software development, teams often struggle with task coordination, progress tracking, individual contributions, and identifying the skills required to achieve their goals.

MergeMind AI brings these workflows together in one platform through:

- Project and task management.
- Progress tracking and analytics.
- AI-powered skill gap analysis.
- Personalized learning roadmaps.
- Developer portfolios.
- Role-based workspaces for developers, recruiters, and administrators.

The platform combines a React frontend, Flask backend, Neon PostgreSQL database, and Google Gemini AI to provide an integrated developer workspace.

## ❗ Problem Statement

Student developers and software teams commonly face challenges such as:

1. **Poor Task Coordination:** Team members may not have clear visibility into assigned tasks and responsibilities.
2. **Limited Progress Tracking:** It can be difficult to understand how much of a project has actually been completed.
3. **Contribution Visibility:** Tracking individual task completion and project activity can become complicated.
4. **Skill Gaps:** Developers may not know which technical skills they need to improve for a particular role.
5. **Unstructured Learning:** Developers often struggle to follow a practical learning path toward their career goals.

## 🚀 Our Solution

MergeMind AI provides a centralized workspace to address these challenges.

- **Task Management:** Create tasks, update their status, and track project activity.
- **Progress Analytics:** Visualize completed, pending, and in-progress tasks using interactive charts.
- **AI Skill Analyzer:** Compare current skills with a target role or job description to identify skill gaps.
- **Personalized Roadmaps:** Generate structured learning plans with weekly topics, practical exercises, and mini-projects.
- **Role-Based Workspaces:** Provide separate workflows for developers, recruiters, and administrators.
- **Portfolio Builder:** Showcase projects and demonstrate development progress.

---

## ✨ Key Features

### 1. Project Management and Progress Analytics

MergeMind AI provides an interactive dashboard for tracking project activity.

- Create, update, complete, reopen, and delete tasks.
- Track three task states: `pending`, `in_progress`, and `completed`.
- Calculate project completion percentages from actual task records.
- View task status distribution through interactive charts.
- Monitor daily, weekly, and monthly completion trends.
- Store task information and completion timestamps in PostgreSQL.

**Main component:** `frontend/src/components/ProgressAnalytics.jsx`

**API:** `/api/analytics/progress`

### 2. AI-Powered Skill Analyzer

Uses Google Gemini AI to analyze a developer's skills against a target career role.

- Enter current technical skills.
- Select a target job role.
- Optionally provide a job description.
- Identify missing and recommended skills.
- Discover hiring-related skill requirements.
- Receive portfolio project suggestions.

**API:** `POST /api/analyze`

### 3. Personalized AI Learning Roadmaps

Generate structured learning roadmaps based on individual goals.

- Select a target career role.
- Set experience level.
- Choose daily study hours.
- Generate roadmaps ranging from 1 to 12 weeks.
- Receive weekly topics, practical exercises, and mini-projects.
- Track roadmap progress through saved tasks.

**API:** `POST /api/roadmap`

### 4. Demo Roadmap Mode

The platform includes an instant demo roadmap for demonstrations.

- Loads a predefined Full Stack Developer roadmap.
- Displays a five-phase learning timeline.
- Supports local task toggling.
- Displays a Demo Mode indicator.
- Does not require an AI API request or modify database progress.

### 5. Authentication and Role-Based Workspaces

Supports different account types with separate workflows.

- Developer / Job Seeker
- Recruiter
- Admin

Authentication features include:

- Registration and login.
- Email verification using six-digit OTP.
- Session-based authentication.
- Password hashing.
- Recruiter verification requests.
- Admin approval workflows.

### 6. Portfolio Builder

Allows developers to showcase their work.

- Add portfolio projects.
- Display project information.
- Remove projects.
- Store portfolio data in browser `localStorage`.
- Display AI-suggested project ideas.

### 7. Opportunities Discovery

Provides an opportunity discovery section for developers.

- View recruiter job postings.
- Display admin-approved opportunities.
- Explore sample demonstration opportunities.
- Allow verified recruiters to create job postings.

### 8. Profile and Activity Tracking

Provides an overview of developer activity.

- Track daily visits.
- Monitor task completion activity.
- Display a seven-day activity chart.
- Calculate a consistency score.

**Main component:** `frontend/src/components/Profile.jsx`

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, Flask, Flask-CORS |
| Database | Neon PostgreSQL |
| AI Integration | Google Gemini API, `google-genai` |
| Authentication | Flask Sessions, Werkzeug Security, Email OTP |
| Data Visualization | Custom Interactive SVG Charts |
| Email Services | SMTP |
| Development Tools | Git, GitHub, VS Code |
| Deployment | Render, Vercel |

---

## 🔄 Application Workflow

1. **Landing Page:** Users explore the MergeMind AI platform and its features.
2. **Registration:** Users register as developers/job seekers or recruiters.
3. **Email Verification:** Users verify their email using an OTP.
4. **Dashboard:** Users access their workspace and monitor project progress.
5. **Task Management:** Users create, update, and track tasks.
6. **AI Skill Analysis:** Users analyze their skills against a target career role.
7. **Learning Roadmap:** Users generate personalized learning plans or explore Demo Roadmap Mode.
8. **Portfolio and Opportunities:** Users showcase projects and explore opportunities.
9. **Profile:** Users monitor their activity and consistency.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    U[Developer / Recruiter / Admin]

    U --> FE[React + Vite Frontend]

    FE -->|REST API| BE[Flask Backend]

    BE -->|Database Queries| DB[(Neon PostgreSQL)]

    BE -->|AI Requests| AI[Google Gemini API]

    BE -->|Email Verification| SMTP[SMTP Email Service]

    DB --> BE
    AI --> BE
    SMTP --> BE

    BE --> FE
    FE --> U
```

---

## 📁 Project Structure

```text
MergeMind-AI/
│
├── backend/
│   ├── app.py
│   └── requirements.txt
│
├── frontend/
│   ├── public/
│   │   └── mergemind-favicon.svg
│   │
│   ├── src/
│   │   ├── components/
│   │   │   ├── LandingPage.jsx
│   │   │   ├── MergeMindLogo.jsx
│   │   │   ├── Profile.jsx
│   │   │   └── ProgressAnalytics.jsx
│   │   │
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── Profile.css
│   │   └── style.css
│   │
│   ├── index.html
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## 🔌 Core API Endpoints

| Category | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Authentication | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` |
| Email Verification | `/api/auth/verify-email`, `/api/auth/resend-otp` |
| Account | `DELETE /api/auth/account` |
| AI Services | `POST /api/analyze`, `POST /api/roadmap` |
| Analytics | `GET /api/analytics/progress` |
| Tasks | `POST /api/tasks`, `PATCH /api/tasks/<task_id>`, `DELETE /api/tasks/<task_id>` |
| Roadmap Progress | `/api/roadmap/progress`, `/api/roadmap/progress/sync` |
| Profile | `/api/profile/visit`, `/api/profile/activity` |
| Opportunities | `/api/jobs`, `/api/jobs/create`, `/api/jobs/recruiter` |
| Recruiter Verification | `/api/recruiter/request-verification` |
| Admin | `/api/admin/recruiters/pending`, `/api/admin/recruiters/<user_id>/verify` |

---

## 💻 Run Locally

### Prerequisites

Make sure you have installed:

- Python 3.11 or later
- Node.js 20 or later
- npm
- A PostgreSQL database (Neon recommended)
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/AR-Adhav/MergeMind-AI.git

cd MergeMind-AI
```

### 2. Configure the Backend

Open a terminal:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate the environment.

**Windows PowerShell:**

```powershell
.venv\Scripts\Activate.ps1
```

**macOS / Linux:**

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` folder.

```env
FLASK_SECRET_KEY=your_secret_key

DATABASE_URL=your_postgresql_connection_string

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_supported_gemini_model

FRONTEND_URL=http://localhost:5173

SESSION_COOKIE_SECURE=False
SESSION_COOKIE_SAMESITE=Lax

# Optional SMTP configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@example.com
SMTP_PASS=your_app_password

# Optional platform owner account
OWNER_EMAIL=owner@example.com
OWNER_PASSWORD=your_admin_password
```

Replace the example values with your actual credentials. Use a Gemini model supported by your Google AI account and the application configuration.

### 4. Start the Backend

From the `backend` folder, run:

```bash
python app.py
```

The backend should run at:

```text
http://127.0.0.1:5000
```

### 5. Configure the Frontend

Open a second terminal from the project root:

```bash
cd frontend
```

Install frontend dependencies:

```bash
npm install
```

Create a `.env` file inside the `frontend` folder:

```env
VITE_API_URL=http://localhost:5000
```

### 6. Start the Frontend

```bash
npm run dev
```

Open the local URL displayed in your terminal. The default Vite address is usually:

```text
http://localhost:5173
```

---

## 🔐 Security and Data Management

MergeMind AI includes security and data-handling measures such as:

- Environment variables for application secrets and API credentials.
- Password hashing using Werkzeug Security.
- Session-based authentication with HTTP-only cookies.
- Email OTP verification with expiration and resend controls.
- Configurable session cookie security attributes.
- Configured frontend origins for credential-enabled CORS.

**Important:** Never commit your `.env` files, API keys, database credentials, or email passwords to GitHub.

---

## 🚀 Future Improvements

Potential areas for future development include:

- GitHub integration for repository and contribution tracking.
- Team-based task assignment and collaboration.
- Real-time project activity updates.
- Advanced team performance analytics.
- More AI-powered developer productivity tools.
- Improved project and sprint management.

---

## 👨‍💻 Author

**Ashutosh Adhav**

B.Tech – Computer Science and Engineering (AI)

GitHub: [@AR-Adhav](https://github.com/AR-Adhav)

---

<div align="center">

### MergeMind AI

**Code Together. Think Smarter.**

Built to make developer collaboration and growth more organized, intelligent, and productive.

</div>