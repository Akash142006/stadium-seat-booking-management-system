# Concurrency & Double-Booking Prevention

## The Core Distributed Ticketing Problem

In a high-demand stadium ticket drop, multiple customers frequently click the exact same seat milliseconds apart. Relying on frontend disabled buttons or application-level read-then-write checks (`SELECT status ...` followed by `UPDATE ...`) introduces a classic **Time-of-Check to Time-of-Use (TOCTOU)** race condition where two parallel requests both observe `status = 'available'` and both issue a confirmation.

## StadiumX Multi-Layer PostgreSQL Guarantee

StadiumX eliminates double bookings inside PostgreSQL using four complementary mechanisms:

```mermaid
sequenceDiagram
    participant U1 as Customer A
    participant U2 as Customer B
    participant API as Express Booking Service
    participant DB as PostgreSQL (event_seats + booking_seats)

    par Simultaneous Hold Requests for Seat N-VIP-A1
        U1->>API: POST /api/bookings/hold [N-VIP-A1]
        U2->>API: POST /api/bookings/hold [N-VIP-A1]
    end
    API->>DB: Tx1: BEGIN -> SELECT ... FROM event_seats WHERE ... ORDER BY seat_id ASC FOR UPDATE
    API->>DB: Tx2: BEGIN -> SELECT ... FROM event_seats WHERE ... ORDER BY seat_id ASC FOR UPDATE
    Note over DB: Tx1 acquires exclusive row lock while Tx2 blocks waiting for Tx1
    DB-->>API: Tx1 sees status = 'available' -> creates seat_hold -> status = 'held' -> COMMIT
    API-->>U1: 201 Created (Hold locked for 8:00)
    Note over DB: Tx2 wakes up with post-commit row state
    DB-->>API: Tx2 sees status = 'held' & hold_expires_at > NOW()
    API->>DB: Tx2: ROLLBACK
    API-->>U2: 409 Conflict (SEAT_UNAVAILABLE)
```

### 1. Materialized Inventory Lock Targets (`event_seats`)
Every event pre-materializes one row per physical seat in `event_seats (event_id, seat_id)`. Because rows physically exist prior to booking, `SELECT ... FOR UPDATE` always acquires concrete row locks rather than locking zero rows on an empty booking table.

### 2. Deterministic Ascending Lock Ordering (Deadlock Prevention)
When holding multiple seats (e.g., User A requests `[Seat B, Seat A]` while User B concurrently requests `[Seat A, Seat B]`), `bookingService.ts` sorts `seatIds` and issues:
```sql
SELECT ... FROM event_seats es
WHERE es.event_id = $1 AND es.seat_id = ANY($2::uuid[])
ORDER BY es.seat_id ASC
FOR UPDATE OF es
```
Acquiring locks in global ascending `seat_id` order makes circular wait conditions impossible.

### 3. Transactional Hold Expiration Validation
Inside `confirmBooking()`, the service locks the `seat_holds` row `FOR UPDATE`, evaluates `(expires_at <= NOW())` using the PostgreSQL server clock, and refuses confirmation (`409 Conflict`, `HOLD_EXPIRED`) while rolling back the transaction if elapsed. Expired holds are automatically treated as claimable inside subsequent `holdSeats()` transactions (`status = 'held' AND hold_expires_at <= NOW()`).

### 4. Partial Unique Index Defense-in-Depth (`booking_seats`)
```sql
CREATE UNIQUE INDEX uq_booking_seats_active_event_seat
  ON booking_seats (event_id, seat_id)
  WHERE status = 'active';
```
Even if a hypothetical bug attempted to insert two active seat records for the same `(event_id, seat_id)`, PostgreSQL enforces the invariant at the storage index level (`23505` -> mapped to HTTP `409 Conflict`). Cancelled seats flip `status = 'cancelled'`, preserving audit history while allowing the freed seat to be re-booked cleanly.
