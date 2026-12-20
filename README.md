# BriefReady

**BriefReady** is a full-stack web application foundation designed to convert vague client requirements into structured project briefs.

This repository currently implements the clean **Homepage**, **Dashboard**, **Express.js REST API**, and **PostgreSQL + Prisma** foundation so future features (AI analysis, authentication, requirement extraction, brief generation) can be added cleanly without restructuring the codebase.

---

## Tech Stack

- **Frontend:** React.js, Vite, Tailwind CSS v4, React Router, Lucide React
- **Backend:** Node.js, Express.js (ESM), Helmet, CORS, Morgan, dotenv
- **Database:** PostgreSQL with Prisma ORM
- **Language:** JavaScript

---

## Project Structure

```text
BriefReady/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   │   ├── Home.jsx
│   │   │   └── Dashboard.jsx
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── .env.example
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── config/
│   │   └── server.js
│   ├── prisma/
│   │   └── schema.prisma
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested with v24)
- **npm** v9+
- **PostgreSQL** v14+ running locally (or a hosted PostgreSQL instance)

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

Create `.env` files from the provided `.env.example` templates (`.env` files are ignored by Git):

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

Update `backend/.env` with your PostgreSQL credentials:

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/briefready?schema=public"
```

Update `frontend/.env` if your backend runs on a different URL:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Set Up the Database & Prisma

Create the PostgreSQL database (if it does not already exist):

```sql
CREATE DATABASE briefready;
```

Then generate the Prisma client and apply the initial migration from inside `backend/`:

```bash
cd backend
npm run prisma:generate
npm run prisma:migrate -- --name init
```

Optional: inspect the database with Prisma Studio:

```bash
npm run prisma:studio
```

---

## Running the Application

Start the backend and frontend in separate terminals:

### Backend API (`http://localhost:5000`)

```bash
cd backend
npm run dev
```

Available endpoints:
- `GET /` — API root check
- `GET /api/health` — Live server & PostgreSQL connectivity health check (`200` when connected, `503` when database is unreachable)
- `GET /api/projects` — Minimal extensible foundation route for reading `Project` records
- `GET /api/projects/:id` — Fetch a single `Project` record by ID

### Frontend App (`http://localhost:5173`)

```bash
cd frontend
npm run dev
```

Build for production:

```bash
cd frontend
npm run build
npm run preview
```

---

## Design Tokens

| Role | Color |
| --- | --- |
| Primary | `#142131` |
| Background | `#F5F2EB` |
| Accent | `#087F78` |
| Surface / White | `#FFFFFF` |

---

## Scope & Next Steps

Included in this foundation:
- Responsive Homepage with navigation, hero section, conceptual Brief Blueprint preview, purpose overview, and minimal footer.
- Modular SaaS Dashboard with collapsible sidebar, header with live API health indicator, welcome section, and empty workspace placeholder.
- Structured Express.js REST API with CORS, environment config, centralized error handling, health check, and Prisma client setup.
- Minimal extensible PostgreSQL `Project` model.

Not included yet (planned for future iterations):
- Authentication & authorization
- AI requirement analysis and brief generation
- Full CRUD workflows for projects & briefs
- Payments, analytics, or mock statistics
