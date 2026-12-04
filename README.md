# GK Financial Platform (`gk-financial-dev-app2`)

**Full-stack financial services platform for chit funds, live auctions, personal loans, forex requests, wealth tracking, and admin CMS — built with React 19, TypeScript, Vite, Express, Prisma, PostgreSQL, and Socket.IO.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

---

## Architecture

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | React 19, TypeScript, Vite 7, Tailwind CSS 4, React Router 7, `lucide-react`, `react-markdown` | User portal & Admin control panel served via Nginx (`:8080`) |
| **Backend API** | Node.js 20, Express 4, TypeScript, Zod, Swagger UI | REST API (`:3001`) for auth, users, chits, auctions, loans, dashboard & analytics |
| **Real-Time** | Socket.IO 4 (`socket.io` + `socket.io-client`) | Live auction bidding, room updates, countdown timer, and dashboard broadcasts |
| **Database** | PostgreSQL 15 + Prisma ORM (`Decimal` money precision) | Persistent storage for users, chit batches, memberships, auctions, bids, loans, wallets, and notifications |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs`, RBAC (`OWNER`, `MANAGER`, `USER`) | Token-based user & admin authentication and role authorization |
| **Proxy & Deploy** | Nginx reverse proxy + Docker Compose + optional Cloudflare Tunnel | Single-origin routing for `/`, `/api/`, `/socket.io/`, `/health`, and `/api-docs` |

---

## Key Features

### User Portal (`/`)
- **Live Chit Auctions (`/chits`)**: Room-code entry, Socket.IO real-time leaderboard, countdown timer, and quick-bid increment terminal.
- **Chit Details (`/chit-details`)**: Live batch showcase board, active/closed chits, payment history modal, and one-click batch joining.
- **Personal Loans & EMI Calculator (`/loans`)**: Active loans dashboard, fixed deposit interest services, interactive EMI calculator with radial donut chart, and direct loan application.
- **Monthly Payments (`/payments`)**: Consolidated monthly chit & loan dues with visual breakdown, per-item/full payment actions, and print/PDF receipt support.
- **Dashboard (`/dashboard`) & Personal Portfolio (`/portfolio`)**: Live holdings summary, activity feed, alerts, and portfolio update requests.
- **Credit Cards (`/credit-cards`), Forex (`/forex`), & Stock Market (`/stocks`)**: 3D interactive flip card with controls, currency swap + live estimate + transfer tracking, and multi-timeframe market charts.

### Admin Control Panel (`/admin`)
- **Dashboard (`/admin/dashboard`)**: Platform metrics, 3D revenue chart, and module shortcuts.
- **Live Auction Controls (`/admin/auction`)**: Configure active batch, room code, financial terms, start/end live Socket.IO auctions, and sync results to user ledgers.
- **Users (`/admin/users`), Chits (`/admin/chits`), Loans (`/admin/loans`), & Deposits (`/admin/deposits`)**: Full CRUD management backed by PostgreSQL.
- **Unified Inbox (`/admin/messages`)**: Review, approve, or reject user requests with live pending badge counts.
- **Site CMS (`/admin/cms`)**: Customize homepage feature buttons, marquee ticker, Markdown sidebar promotions/announcements, contact details, and primary color theme.

---

## Project Structure

```text
gk-financial-dev-app2/
├── src/                        # Vite + React 19 frontend
│   ├── main.tsx                # App entry
│   ├── App.tsx                 # Routes & dynamic ThemeSetter
│   ├── services/
│   │   ├── api.ts              # Typed REST client (/api/*)
│   │   └── socket.ts           # Socket.IO client singleton
│   ├── context/GlobalContext.tsx # Auth, PostgreSQL sync, Socket.IO & CMS state
│   ├── layouts/MainLayout.tsx  # Sticky navbar & CMS-driven sidebar
│   ├── pages/
│   │   ├── Home.tsx, Login.tsx, Dashboard.tsx, Contact.tsx
│   │   ├── services/           # ChitFunds, ChitDetails, MonthlyPayments, PersonalLoans,
│   │   │                       # CreditCards, StockMarket, Forex, PersonalPortfolio
│   │   └── admin/              # AdminLayout, AdminLogin, AdminDashboard, AdminAuction,
│   │                           # AdminPages, AdminServices, AdminRequests, AdminCMS
│   ├── components/             # Shared UI, auth guards, admin modals/tables
│   ├── types/                  # Shared TypeScript definitions
│   └── utils/                  # Currency formatting & theme color scales
├── backend/                    # Express + Prisma + Socket.IO API service
│   ├── prisma/
│   │   ├── schema.prisma       # PostgreSQL schema
│   │   ├── migrations/         # Prisma SQL migrations
│   │   └── seed.ts             # Idempotent local development seed script
│   ├── src/
│   │   ├── server.ts           # Express + HTTP + Socket.IO entry point
│   │   ├── routes/             # auth, users, chits, auctions, loans, dashboard,
│   │   │                       # analytics, creditCardPortal
│   │   ├── controllers/        # Auth controller
│   │   ├── middleware/         # JWT auth, RBAC authorize, error handling
│   │   ├── services/           # chitService, socketService
│   │   ├── lib/                # Prisma client & Zod validation schemas
│   │   └── config/swagger.ts   # OpenAPI / Swagger configuration
│   └── Dockerfile              # Multi-stage backend build + auto db push/seed
├── Dockerfile                  # Multi-stage frontend build + Nginx production image
├── nginx.conf                  # SPA routing + /api & /socket.io reverse proxy
├── docker-compose.yml          # postgres + backend + gk-app (+ optional tunnel profile)
├── vite.config.ts              # Dev server with /api & /socket.io proxy
└── RESTORE.md                  # Server restore & redeploy runbook
```

---

## Getting Started

### Option 1: Run Full Stack with Docker Compose (Recommended)

**Prerequisites:** Docker & Docker Compose

```bash
git clone https://github.com/chiranjeevigundu/gk-financial-dev-app2.git
cd gk-financial-dev-app2
docker compose up -d --build
```

On startup, the `backend` container waits for PostgreSQL to become healthy, automatically runs `prisma db push` and the idempotent seed script ([backend/prisma/seed.ts](backend/prisma/seed.ts)), and starts the API + Socket.IO server.

#### Access URLs
- **Web App:** http://localhost:8080
- **Admin Panel:** http://localhost:8080/admin
- **API Health:** http://localhost:8080/health
- **Swagger API Docs:** http://localhost:8080/api-docs
- **Direct Backend Port:** http://localhost:3001
- **PostgreSQL:** `localhost:5432`

#### With Cloudflare Tunnel (Production)
Set `TUNNEL_TOKEN` in `.env` and start with the `tunnel` profile:
```bash
docker compose --profile tunnel up -d --build
```

---

### Option 2: Local Development (Without Containerized Frontend/Backend)

**Prerequisites:** Node.js 20+, Docker (for PostgreSQL)

```bash
# 1. Start PostgreSQL
docker compose up -d postgres

# 2. Configure & start backend (Terminal 1)
cd backend
cp env.example .env      # update DATABASE_URL & JWT_SECRET as needed
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev              # runs on http://localhost:3001

# 3. Start Vite frontend (Terminal 2, from repo root)
npm install
npm run dev              # runs on http://localhost:5173 (proxies /api & /socket.io to :3001)
```

---

## Environment Variables

Optional `.env` file in the repository root (defaults are provided in `docker-compose.yml` for local development — **always override secrets in production**):

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_DB` | `gk_groups` | PostgreSQL database name |
| `POSTGRES_USER` | `postgres` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `admin` | PostgreSQL password (override in production) |
| `JWT_SECRET` | dev fallback | Secret key used to sign/verify JWTs (override in production) |
| `JWT_EXPIRES_IN` | `7d` | JWT expiration duration |
| `FRONTEND_URL` | `http://localhost:8080` | Allowed CORS origin in production |
| `TUNNEL_TOKEN` | _(empty)_ | Cloudflare Tunnel token (only needed with `--profile tunnel`) |

---

## Seeded Local Development Accounts

When running against a fresh local database, [backend/prisma/seed.ts](backend/prisma/seed.ts) populates sample chits, auctions, loans, wallets, and test accounts (all using `password123` locally):

| Role | Email | Portal |
|---|---|---|
| `OWNER` | `owner@gkgroups.com` | `/admin` |
| `MANAGER` | `manager@gkgroups.com` | `/admin` |
| `USER` | `ravi@gkgroups.com`, `anita@gkgroups.com`, `rajesh@gkgroups.com`, `priya@gkgroups.com` | `/login` |

> Change or disable seeded accounts before exposing any deployment publicly.

---

## API & Real-Time Reference

Full interactive docs are available at `/api-docs`.

- **Auth (`/api/auth`)**: `POST /login`, `POST /register`, `GET /me`, `GET /verify`
- **Users (`/api/users`)**: `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/change-password`
- **Chits (`/api/chits`)**: `GET /`, `GET /my-chits`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`, `POST /join`, `POST /leave`, `POST /:id/start`, `POST /:id/end`
- **Auctions (`/api/auctions`)**: `GET /`, `GET /:id`, `POST /join`, `POST /bid`, `GET /:id/leaderboard`, `POST /:id/start`, `POST /:id/end`
- **Loans (`/api/loans`)**: `GET /`, `GET /my-loans`, `GET /:id`, `POST /`, `PUT /:id`, `POST /:id/approve`, `POST /:id/reject`
- **Dashboard & Analytics**: `GET /api/dashboard/admin`, `GET /api/dashboard/user`, `/api/analytics/*`, `/api/credit-card-portal/*`
- **Socket.IO Events**:
  - Client → Server: `join-auction`, `leave-auction`, `place-bid`, `start-timer`, `subscribe-dashboard`, `subscribe-analytics`
  - Server → Client: `auction-state`, `new-bid`, `timer-started`, `timer-update`, `timer-ended`, `auction-started`, `auction-ended`, `user-joined`, `user-left`, `dashboard-updated`

---

## Scripts

### Root (Frontend)
| Script | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server with HMR & backend proxy |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run preview` | Preview the production Vite build |
| `npm run lint` | Run ESLint across `src/` |

### Backend (`cd backend`)
| Script | Purpose |
|---|---|
| `npm run dev` | Run Express + Socket.IO with `tsx watch` |
| `npm run build` | Compile TypeScript (`tsc`) to `dist/` |
| `npm start` | Run compiled production server (`node dist/server.js`) |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Run Prisma migrations in dev |
| `npm run db:seed` | Run idempotent database seed script |
| `npm test` | Run backend Jest test suite |
