# StadiumX System Architecture

## Overview

StadiumX is structured as a decoupled monorepo with a Next.js + TypeScript frontend (`frontend/`), a layered Express.js REST API (`backend/`), and a normalized PostgreSQL relational database enforcing transactional seat locking.

```mermaid
flowchart LR
    U["Browser Client<br/>Next.js 15 + React 19 + Tailwind + SVG Bowl"] -->|HTTPS/JSON + JWT Bearer| API["Express.js REST API<br/>Routes -> Validators -> Controllers -> Services"]
    API -->|Zod Validation| VAL["Request Schemas"]
    API -->|JWT + bcrypt + RBAC| AUTH["Auth Middleware"]
    API -->|pg Pool + BEGIN / COMMIT / ROLLBACK| PG[("PostgreSQL 18<br/>event_seats FOR UPDATE<br/>uq_booking_seats_active_event_seat")]
```

## Request Lifecycle & Frontend-Backend Communication

1. **Public Discovery (`GET /api/events`, `GET /api/stadiums`)**:
   - The Next.js frontend queries Express REST endpoints via `src/lib/api.ts`.
   - PostgreSQL views (`v_event_occupancy`) aggregate real-time counts of `available`, `held` (`hold_expires_at > NOW()`), and `booked` seats.
2. **Interactive Seat Map (`GET /api/stadiums/:id/seats?eventId=...`)**:
   - Returns 8 architecturally defined sections (North, South, East, West × VIP, Premium, Standard, Economy) along with 348 physical seat records containing precomputed elliptical `(pos_x, pos_y)` coordinates and live per-event occupancy state.
   - `optionalAuth` attaches `heldByMe: true` strictly for seats currently locked by the authenticated caller without exposing other users' identities.
3. **Two-Phase Reservation Flow (`POST /api/bookings/hold` -> `POST /api/bookings/confirm`)**:
   - Phase 1 creates an 8-minute exclusive `seat_holds` record and updates `event_seats` inside a transaction.
   - Phase 2 verifies unexpired hold ownership inside a transaction, writes an immutable `bookings` + `booking_seats` record with an HMAC-SHA256 signed QR payload, and transitions seats from `held` to `booked`.
4. **Admin Operations (`/api/admin/*`)**:
   - Protected by `requireAuth` + `requireAdmin`. Computes real-time gross revenue, 14-day sales series (`generate_series`), tier breakdown, and per-stadium occupancy directly from PostgreSQL tables.
