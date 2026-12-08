# StadiumX — Premium Stadium Seat Booking & Management Platform

StadiumX is a production-style, full-stack sporting event discovery, interactive arena seat booking, and venue operations platform engineered with **Next.js, React, TypeScript, Tailwind CSS, Node.js, Express.js, and PostgreSQL**.

Built around real-time interactive SVG seating bowls and ACID-compliant PostgreSQL row locking, StadiumX prevents race-condition double bookings while delivering a modern dark broadcast UI, live hold expiration timers, signed QR ticket passes, and real-time administrator analytics.

---

## Problem Statement

Conventional stadium ticketing systems frequently fail under real-world demand:
- **Race Conditions & Double Bookings**: Naive read-then-write reservation checks allow concurrent users to confirm the exact same seat milliseconds apart.
- **Opaque Seating Layouts**: Static stadium images force fans to guess sightlines, stand orientation, and seat-by-seat pricing.
- **Stale Inventory & Hoarding**: Without time-bounded temporary seat holds, abandoned checkouts lock seats indefinitely or fail unpredictably at payment.
- **Fragmented Operations**: Venue operators lack unified visibility into live occupancy, revenue telemetry, and user booking lifecycles.

---

## Core Features

### Fan & Customer Experience
- **Cinematic Discovery & Event Filtering**: Full-screen editorial homepage, real-time keyword search, sport category filters (`Football`, `Cricket`, `Basketball`, `Tennis`), and date-window filtering.
- **Interactive SVG Stadium Seat Map**:
  - Architectural North, South, East, and West stands arranged around sport-adaptive center surfaces (`football_pitch`, `cricket_oval`, `arena_court`, `tennis_court`).
  - Four distinct pricing tiers (`VIP`, `Premium`, `Standard`, `Economy`) with 348 clickable seats per stadium.
  - Pan, wheel/button zoom, stand focus shortcuts, tier filtering, accessible seat badges, and live hover/focus telemetry.
  - Distinct visual states using color + geometric markers (`Available`, `Selected`, `Your Hold`, `Reserved`, `Booked`, `Unavailable`).
- **Multi-Step Reservation & Countdown Timer**:
  - `Event -> Stadium Seats -> Review Hold -> Simulated Checkout -> Confirmed QR Pass`.
  - Server-enforced **8-minute temporary seat hold** with live `MM:SS` countdown and automatic expiration enforcement.
- **Customer Portal & QR Ticket Passes**:
  - JWT-authenticated profile management and tabbed booking history (`Upcoming Passes`, `Past Matches`, `Cancelled`).
  - Real scannable **ISO-18004 QR code passes** embedding an HMAC-SHA256 verification signature.
  - Downloadable HTML/SVG pass and print-optimized ticket layout.
  - Transactional booking cancellation that atomically restores seat availability.

### Administrator Operations Command
- **Live PostgreSQL Telemetry**: Gross revenue, confirmed vs. cancelled bookings, active holds, global occupancy ring gauge, 14-day revenue bar chart, and revenue breakdown by sport, tier, and stand.
- **Event & Stadium Management**: Create/update/delete events (auto-initializing per-event seat inventory) and provision new stadiums (auto-generating 8 curved stands and 348 mapped seats).
- **Bookings Ledger & User RBAC**: Search all bookings, force-cancel bookings with atomic seat release, promote/demote roles, and toggle account status.

---

## Strict Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React, `qrcode` |
| **Backend** | Node.js, Express.js, TypeScript, Zod validation, Helmet, CORS, Morgan |
| **Database** | PostgreSQL 18 (`pg` connection pool, ACID transactions, `SELECT ... FOR UPDATE`, partial unique indexes, views) |
| **Auth & Security** | JSON Web Tokens (`jsonwebtoken`), `bcrypt` password hashing, Role-Based Access Control (`customer`, `admin`), HMAC-SHA256 QR signatures |
| **Testing** | Vitest + Supertest (real PostgreSQL integration & concurrent race-condition stress tests) |

---

## System Architecture

```mermaid
flowchart LR
    Client["Next.js 15 Frontend<br/>React 19 • Tailwind v4 • Interactive SVG Bowl"] -->|REST JSON + JWT Bearer| API["Express.js API Server<br/>Routes -> Zod Validators -> Controllers -> Services"]
    API -->|ACID Transactions + Row Locks| DB[("PostgreSQL 18<br/>users, stadiums, stadium_sections, seats,<br/>events, event_seats, seat_holds, bookings, booking_seats")]
```

### How Frontend Communicates with Backend
- All API calls are centralized in [`frontend/src/lib/api.ts`](frontend/src/lib/api.ts), attaching the stored JWT bearer token on authenticated requests and mapping backend error envelopes into typed `ApiError` instances.
- When a user clicks **Hold Seats & Continue** on `/events/[id]`, the frontend calls `POST /api/bookings/hold`. If another user claimed any selected seat milliseconds earlier, the backend returns **HTTP 409 Conflict (`SEAT_UNAVAILABLE`)**, triggering a live seat map resync and toast alert.
- Periodic background polling every 15 seconds keeps the stadium map synchronized across concurrent browser sessions.

---

## Concurrency & Double-Booking Prevention

Preventing two users from booking the same seat under concurrent load is enforced strictly in PostgreSQL:

```mermaid
sequenceDiagram
    participant A as User A
    participant B as User B
    participant API as Express bookingService
    participant PG as PostgreSQL

    par Simultaneous Seat Hold Requests for N-VIP-A1
        A->>API: POST /api/bookings/hold [N-VIP-A1]
        B->>API: POST /api/bookings/hold [N-VIP-A1]
    end
    API->>PG: Tx A: BEGIN -> SELECT ... FROM event_seats ORDER BY seat_id ASC FOR UPDATE
    API->>PG: Tx B: BEGIN -> SELECT ... FROM event_seats ORDER BY seat_id ASC FOR UPDATE
    Note over PG: Tx A holds row lock while Tx B waits for Tx A commit
    PG-->>API: Tx A verifies available -> writes seat_hold -> status='held' -> COMMIT
    API-->>A: 201 Created (8-minute hold locked)
    Note over PG: Tx B resumes and sees updated committed state (status='held', expires_at > NOW())
    API->>PG: Tx B: ROLLBACK
    API-->>B: 409 Conflict (SEAT_UNAVAILABLE)
```

Key database guarantees:
1. **Materialized Per-Event Seat Inventory (`event_seats`)**: Every seat for an event has a concrete row in `event_seats` so `SELECT ... FOR UPDATE OF es` always acquires real row-level locks.
2. **Deadlock-Free Lock Ordering**: Requested `seatIds` are deduplicated and locked in ascending `ORDER BY es.seat_id ASC`, preventing circular wait deadlocks when two users select overlapping seats in reverse order.
3. **Server-Clock Hold Expiration**: `confirmBooking()` locks both `seat_holds` and `event_seats` `FOR UPDATE`, verifies `(expires_at <= NOW())` on PostgreSQL, and rolls back with `409 Conflict (HOLD_EXPIRED)` if expired.
4. **Partial Unique Index Invariant**: `uq_booking_seats_active_event_seat ON booking_seats (event_id, seat_id) WHERE status = 'active'` prevents duplicate active bookings at the storage engine level.

For deeper architectural details, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/CONCURRENCY.md`](docs/CONCURRENCY.md), and [`docs/API.md`](docs/API.md).

---

## Database Schema Overview

- `users`: Customer and admin accounts with `bcrypt` password hashes and case-insensitive unique email index.
- `stadiums`: Venue profiles, capacities, SVG config, and `sport_surface` types.
- `stadium_sections`: North, South, East, West stands with tier (`vip`, `premium`, `standard`, `economy`), base pricing, and annular SVG `layout_meta`.
- `seats`: Physical seats with precomputed curved bowl `(pos_x, pos_y)` coordinates and accessibility flags.
- `events`: Matchups, tournaments, kickoff timestamps, dynamic `price_multiplier`, and status.
- `event_seats`: Per-event inventory and pessimistic row-lock anchor (`available`, `held`, `booked`, `blocked`).
- `seat_holds` & `seat_hold_items`: Time-bounded 8-minute reservations.
- `bookings` & `booking_seats`: Confirmed/cancelled bookings with `STX-...` booking references, simulated payment metadata, and HMAC-signed QR payloads.
- `audit_logs`: Immutable operational audit trail.
- `v_event_occupancy`: Aggregated SQL view computing live seat availability and occupancy percentages.

---

## Project Structure

```text
StadiumX/
├── .env.example
├── docker-compose.yml
├── package.json
├── README.md
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   └── CONCURRENCY.md
├── backend/
│   ├── .env.example
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   └── 002_views_and_functions.sql
│   ├── seed/
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/env.ts
│   │   ├── controllers/
│   │   ├── database/{migrate.ts,pool.ts}
│   │   ├── middleware/{auth.ts,errorHandler.ts,validate.ts}
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/api.test.ts
└── frontend/
    ├── .env.example
    ├── public/images/
    └── src/
        ├── app/
        ├── components/
        ├── features/auth/
        ├── hooks/
        ├── lib/
        └── types/
```

---

## Installation & Local Setup

### Prerequisites
- **Node.js** `20+` (verified on `v22.19.0`)
- **PostgreSQL** `15+` (verified on `18.0`, or Docker Compose)

### 1. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment Variables
Copy the example environment files:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Update `backend/.env` with your PostgreSQL connection string (`DATABASE_URL=postgresql://postgres:your_password@localhost:5432/stadiumx`) and cryptographic `JWT_SECRET` / `QR_SIGNING_SECRET`.

### 3. Start PostgreSQL & Initialize Database
Using Docker Compose:
```bash
docker compose up -d postgres
```
Or create the database on a local PostgreSQL server:
```bash
createdb -U postgres stadiumx
```

Run migrations and seed realistic venues, events, seats, and bookings:
```bash
npm run migrate
npm run seed
```

### 4. Run Backend & Frontend
Terminal 1 (Express API on `http://localhost:4000`):
```bash
npm run dev:backend
```

Terminal 2 (Next.js App on `http://localhost:3000`):
```bash
npm run dev:frontend
```

### Demo Accounts (Seeded)
| Role | Email | Password |
| --- | --- | --- |
| **Customer** | `user@stadiumx.demo` | `User@123` |
| **Admin** | `admin@stadiumx.demo` | `Admin@123` |

> Note: Demo quick-fill buttons on `/login` and `/demo` are strictly gated behind `NEXT_PUBLIC_DEMO_MODE=true` / `DEMO_MODE=true` and disabled in production deployments.

---

## Running Tests

Execute the Vitest + Supertest integration and PostgreSQL concurrency test suite:
```bash
npm run test:backend
```

Covered scenarios:
- User registration, duplicate email `409` handling, login & JWT verification
- Event search, sport filters, and stadium seat availability
- Seat hold acquisition, hold expiration (`HOLD_EXPIRED` `409`), booking confirmation, and cancellation seat restoration
- **8-User Concurrent Seat Race**: Fires 8 simultaneous `POST /api/bookings/hold` requests for one seat (`1` succeeds with `201`, `7` fail with `409 Conflict`) and 5 concurrent confirm requests (`1` succeeds, `4` fail)
- **Deadlock Prevention**: Concurrent opposite-order multi-seat holds (`[A, B]` vs `[B, A]`) complete without deadlock
- Role-based access restrictions (`403 Forbidden` for customers on `/api/admin/*`) and admin CRUD/analytics verification

---

## API Documentation

Full endpoint specifications, payload schemas, and HTTP status codes are documented in [`docs/API.md`](docs/API.md). Key route groups:

| Group | Endpoints | Protection |
| --- | --- | --- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/me` | Public / JWT Bearer |
| **Events** | `GET /api/events`, `GET /api/events/:id`, `POST / PUT / DELETE /api/events` | Public read / Admin write |
| **Stadiums** | `GET /api/stadiums`, `GET /api/stadiums/:id`, `GET /api/stadiums/:id/seats`, `POST / PUT /api/stadiums` | Public read / Admin write |
| **Bookings** | `POST /api/bookings/hold`, `DELETE /api/bookings/hold/:holdId`, `POST /api/bookings/confirm`, `GET /api/bookings/my-bookings`, `GET / DELETE /api/bookings/:id` | JWT Bearer (Owner/Admin) |
| **Admin** | `GET /api/admin/dashboard`, `GET /api/admin/analytics`, `GET /api/admin/bookings`, `GET / PATCH /api/admin/users`, `PATCH /api/admin/seats/:seatId` | Admin RBAC |
| **Demo Lab** | `POST /api/demo/concurrency-test`, `DELETE /api/demo/concurrency-test/:holdId` | Demo / Admin Only |

---

## Screenshots & Visual Showcase

### Venue Visual Assets
| Flagship Football & Multi-Sport Arena | 360° Floodlit Cricket Oval |
| :---: | :---: |
| ![Aegis / Kanteerava Football Arena](frontend/public/images/hero-stadium.jpg) | ![Chinnaswamy / Narendra Modi Cricket Oval](frontend/public/images/cricket-oval.jpg) |

### Key Application Views (Local Runtime)
- **Editorial Landing Hero (`/`)**: Full-screen floodlit stadium hero with live seat telemetry, featured matchups, stadium directory cards, and optional skippable guided tour.
- **Event Discovery (`/events`)**: Live search bar with sport, stadium, and date-window filters.
- **Interactive SVG Bowl (`/events/[id]`)**: Pan/zoom SVG stadium map featuring North, South, East, and West stands, VIP/Premium/Standard/Economy rings, accessible markers, and an 8-minute hold countdown checkout flow.
- **QR Matchday Pass (`/bookings/[id]`)**: Scannable ISO-18004 QR code pass with HMAC signature verification and downloadable HTML/print pass.
- **Admin Command Center (`/admin`)**: Real PostgreSQL 14-day revenue charts, occupancy ring gauge, booking status distribution, popular events leaderboard, and full CRUD management.
- **Concurrency Race Lab (`/demo`)**: Live dual-request PostgreSQL race simulator firing simultaneous `SELECT ... FOR UPDATE` transactions (`201 Created` vs `409 Conflict`).

---

## Future Enhancements
- WebSocket / Server-Sent Events (SSE) push notifications for sub-second live seat map updates across thousands of concurrent viewers.
- Stripe PaymentIntent integration with idempotency keys and webhook signature verification replacing the clearly labeled simulated checkout.
- Interactive row-zoom seat clustering for 80,000+ seat venues using Canvas/WebGL hybrid rendering.
- Apple Wallet (`.pkpass`) and Google Wallet pass export alongside QR verification scanner app for gate staff.
