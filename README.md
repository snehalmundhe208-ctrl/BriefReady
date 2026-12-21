# BriefReady

**BriefReady** is an AI-powered client requirement analysis and project scoping platform that turns raw client messages (emails, chat threads, or call notes) into structured, verifiable project briefs, clarification questions, cost/time estimates, and A4 PDF proposals.

---

## Key Features

- **Landing Page (`/`)**: Instant client request analyzer (`POST /api/analyze`) with sample requests, live character counter, and one-click brief preview & copy—works without login or database persistence.
- **Workspace & Projects (`/dashboard`, `/projects`)**: Database-backed project overview with KPI cards (Projects, Scope Clarity, Requirement Mix, Briefs Ready), searchable/filterable project table, and per-project scoping workspace.
- **Requirement Extraction & Review**: Classifies requirements into **Confirmed**, **Unclear**, and **Missing** with exact client-quote verification and inline editing.
- **Priority & Conflict Detection**: Classifies requirement priority (`HIGH` / `MEDIUM` / `LOW`) and detects conflicting requirements for client clarification.
- **Scope Coverage & Client Q&A**: Tracks scope readiness across key project decisions, manages client questions/responses, and suggests requirement updates from client answers.
- **Structured Final Brief & PDF Export**: Editable structured brief fields, Markdown export, and print-ready A4 PDF report generation via `pdfkit`.
- **Cost & Time Estimators**: Generates INR cost breakdowns and phase-by-phase timeline estimates with explicit assumptions.
- **Dedicated Tools**: Standalone **Instant Brief Tool** (`/instant-brief`), **Q&A Analyzer** (`/analyzer`), **Help & Guide** (`/help`), and **Settings** (`/settings`).

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS v4, React Router, Lucide React
- **Backend:** Node.js, Express.js (ESM), Helmet, CORS, Morgan, Zod, PDFKit, dotenv
- **Database:** PostgreSQL with Prisma ORM
- **AI Providers:** Google Gemini (`@google/genai`), optional OpenAI, and deterministic heuristic fallback

---

## Project Structure

```text
BriefReady/
├── frontend/
│   ├── src/
│   │   ├── components/     # Sidebar, Navbar, Footer, Workspace sections & modals
│   │   ├── hooks/          # useApiHealth, usePreferences
│   │   ├── layouts/        # PublicLayout, DashboardLayout
│   │   ├── pages/          # Home, Dashboard, InstantBrief, Analyzer, HelpGuide, Settings
│   │   ├── services/       # API client wrappers
│   │   ├── utils/          # Clipboard, Markdown, Coverage helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tests/              # Frontend unit tests
│   ├── index.html
│   ├── vite.config.js
│   ├── .env.example
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── config/         # Environment & Prisma config
│   │   ├── controllers/    # Route handlers
│   │   ├── middleware/     # Validation & error handling
│   │   ├── routes/         # Express API routes
│   │   ├── services/       # AI analysis, brief, conflict, priority, estimator, PDF export
│   │   ├── validators/     # Zod schemas
│   │   └── server.js
│   ├── prisma/
│   │   ├── migrations/     # PostgreSQL migrations
│   │   └── schema.prisma
│   ├── tests/              # Backend unit tests
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v18+
- **npm** v9+
- **PostgreSQL** v14+ (local or hosted, e.g. Neon)

---

## Getting Started

### 1. Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment Variables

Create local `.env` files from the provided `.env.example` templates (`.env` files are gitignored and must never be committed):

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

Example `backend/.env` (replace placeholders with your own local/provider values):

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

DATABASE_URL="postgresql://USER:YOUR_PASSWORD@localhost:5432/briefready?schema=public"
DATABASE_URL_UNPOOLED="postgresql://USER:YOUR_PASSWORD@localhost:5432/briefready?schema=public"

AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODEL=

# Optional OpenAI configuration
# OPENAI_API_KEY=your_openai_api_key_here
# OPENAI_MODEL=gpt-4o-mini

AI_TIMEOUT_MS=20000
```

> **Note:** If no AI API key is configured or an external AI call fails, BriefReady automatically falls back to its built-in heuristic analyzer so core workflows remain usable.

Example `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Set Up the Database & Prisma

Run from inside `backend/`:

```bash
cd backend
npm run prisma:generate
npm run prisma:deploy
```

Optional: open Prisma Studio to inspect tables:

```bash
npm run prisma:studio
```

---

## Running Locally

Start the backend and frontend in separate terminals:

### Backend API (`http://localhost:5000`)

```bash
cd backend
npm run dev
```

### Frontend App (`http://localhost:5173`)

```bash
cd frontend
npm run dev
```

Build frontend for production:

```bash
cd frontend
npm run build
npm run preview
```

---

## Running Tests

```bash
# Backend unit tests
cd backend
node --test tests/*.test.js

# Frontend unit tests
cd frontend
node --test tests/*.test.js
```

---

## Key API Endpoints

- `GET /api/health` — API, PostgreSQL database, and active AI provider status
- `POST /api/analyze` — Stateless client request analysis (works without DB/login)
- `GET /api/projects`, `POST /api/projects` — List and create projects
- `GET /api/projects/:id`, `PATCH /api/projects/:id`, `DELETE /api/projects/:id` — Project workspace CRUD
- `POST /api/projects/:id/analyze` — Analyze raw client notes and persist requirements/questions
- `POST /api/projects/:id/priorities/classify`, `PATCH /api/requirements/:id/priority` — Priority classification & overrides
- `GET /api/projects/:id/conflicts`, `POST /api/projects/:id/conflicts/detect` — Requirement conflict detection
- `POST /api/projects/:id/brief/generate`, `PATCH /api/projects/:id/brief/fields` — Final brief generation & field edits
- `GET /api/projects/:id/brief/export-pdf` — Export A4 PDF scoping report
- `GET /api/projects/:id/estimates`, `POST /api/projects/:id/estimates/cost`, `POST /api/projects/:id/estimates/time` — Cost & time estimation

---

## Design Tokens

| Role | Color |
| --- | --- |
| Primary Cobalt | `#00288E` |
| Accent Cobalt | `#1D4ED8` |
| Warm Blush / Sand | `#F3E5DA` / `#F4ECE4` |
| Surface / Card | `#FFFDFB` |
| Outline / Border | `#D9CBBF` |

---

## Git Workflow

Before making or committing changes, pull the latest updates and verify that ignored files (`.env`, `.neon`, `node_modules`) are not tracked:

```bash
# Pull latest changes from main
git pull origin main

# Check modified files
git status

# Stage, commit, and push your changes
git add .
git commit -m "feat: describe your change"
git push origin main
```

