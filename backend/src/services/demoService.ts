import { query } from '../database/pool';
import { AppError, ConflictError, NotFoundError } from '../utils/errors';
import * as bookingService from './bookingService';

export interface RaceParticipantOutcome {
  label: string;
  userEmail: string;
  userName: string;
  httpStatus: number;
  outcome: 'HOLD_ACQUIRED' | 'CONFLICT_409' | 'ERROR';
  code: string;
  message: string;
  holdId: string | null;
  durationMs: number;
}

/**
 * Fires two real simultaneous `bookingService.holdSeats()` PostgreSQL transactions
 * from two distinct customer accounts against the exact same `(eventId, seatId)` target.
 * Demonstrates `SELECT ... FOR UPDATE` serialization and HTTP 409 Conflict handling live.
 */
export async function runConcurrentSeatRace(params: {
  eventId: string;
  seatId: string;
}) {
  // 1. Pick two distinct customer accounts from PostgreSQL
  const usersRes = await query<{
    id: string;
    email: string;
    full_name: string;
  }>(
    `SELECT id, email, full_name
     FROM users
     WHERE role = 'customer' AND is_active = TRUE
     ORDER BY CASE WHEN email = 'user@stadiumx.demo' THEN 0 ELSE 1 END, created_at ASC
     LIMIT 2`
  );

  if (usersRes.rows.length < 2) {
    throw new ConflictError(
      'At least 2 active customer accounts are required to run the concurrency demo',
      'INSUFFICIENT_DEMO_USERS'
    );
  }

  const [userA, userB] = usersRes.rows;

  // 2. Verify seat exists for event
  const seatMetaRes = await query<{
    seat_code: string;
    section_name: string;
    status: string;
  }>(
    `SELECT s.seat_code, sec.name AS section_name, es.status
     FROM event_seats es
     JOIN seats s ON s.id = es.seat_id
     JOIN stadium_sections sec ON sec.id = s.section_id
     WHERE es.event_id = $1 AND es.seat_id = $2`,
    [params.eventId, params.seatId]
  );

  if (!seatMetaRes.rows[0]) {
    throw new NotFoundError('Seat not found for the selected event');
  }

  const runAttempt = async (
    label: string,
    u: { id: string; email: string; full_name: string }
  ): Promise<RaceParticipantOutcome> => {
    const start = performance.now();
    try {
      const hold = await bookingService.holdSeats({
        userId: u.id,
        eventId: params.eventId,
        seatIds: [params.seatId],
      });
      return {
        label,
        userEmail: u.email,
        userName: u.full_name,
        httpStatus: 201,
        outcome: 'HOLD_ACQUIRED',
        code: 'HOLD_LOCKED',
        message: `Transaction committed: exclusive 8-minute hold ${hold.holdId.slice(0, 8)} acquired.`,
        holdId: hold.holdId,
        durationMs: Math.round(performance.now() - start),
      };
    } catch (err) {
      const appErr = err instanceof AppError ? err : null;
      return {
        label,
        userEmail: u.email,
        userName: u.full_name,
        httpStatus: appErr?.statusCode ?? 500,
        outcome: appErr?.statusCode === 409 ? 'CONFLICT_409' : 'ERROR',
        code: appErr?.code ?? 'UNEXPECTED_ERROR',
        message:
          appErr?.message ??
          (err instanceof Error ? err.message : 'Transaction failed'),
        holdId: null,
        durationMs: Math.round(performance.now() - start),
      };
    }
  };

  // 3. Fire both PostgreSQL transactions concurrently!
  const [requestA, requestB] = await Promise.all([
    runAttempt('Request A', userA),
    runAttempt('Request B', userB),
  ]);

  // 4. Inspect final committed PostgreSQL seat state
  const finalSeatRes = await query<{
    status: string;
    hold_id: string | null;
    hold_expires_at: Date | null;
    held_by_email: string | null;
    seat_code: string;
    section_name: string;
    price: string;
  }>(
    `SELECT
       CASE
         WHEN es.status = 'held' AND es.hold_expires_at <= NOW() THEN 'available'
         ELSE es.status
       END AS status,
       es.hold_id,
       es.hold_expires_at,
       u.email AS held_by_email,
       s.seat_code,
       sec.name AS section_name,
       es.price
     FROM event_seats es
     JOIN seats s ON s.id = es.seat_id
     JOIN stadium_sections sec ON sec.id = s.section_id
     LEFT JOIN users u ON u.id = es.held_by_user_id
     WHERE es.event_id = $1 AND es.seat_id = $2`,
    [params.eventId, params.seatId]
  );

  const finalRow = finalSeatRes.rows[0];
  const winningHoldId = requestA.holdId || requestB.holdId || finalRow?.hold_id || null;

  return {
    eventId: params.eventId,
    seatId: params.seatId,
    seatCode: finalRow?.seat_code || seatMetaRes.rows[0].seat_code,
    sectionName: finalRow?.section_name || seatMetaRes.rows[0].section_name,
    price: Number(finalRow?.price ?? 0),
    requestA,
    requestB,
    finalSeatState: {
      status: finalRow?.status ?? 'unknown',
      holdId: finalRow?.hold_id ?? null,
      heldByEmail: finalRow?.held_by_email ?? null,
      holdExpiresAt: finalRow?.hold_expires_at
        ? finalRow.hold_expires_at.toISOString()
        : null,
    },
    winningHoldId,
  };
}

export async function releaseDemoHold(holdId: string): Promise<void> {
  const res = await query<{ user_id: string }>(
    'SELECT user_id FROM seat_holds WHERE id = $1',
    [holdId]
  );
  if (!res.rows[0]) return;
  await bookingService.releaseHold({
    userId: res.rows[0].user_id,
    holdId,
  });
}
