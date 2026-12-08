import { env } from '../config/env';
import { query, withTransaction } from '../database/pool';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors';
import { generateBookingRef } from '../utils/bookingRef';
import { signQrPayload } from '../utils/qrPayload';

export interface HoldResponse {
  holdId: string;
  eventId: string;
  status: string;
  subtotalAmount: number;
  serviceFee: number;
  totalAmount: number;
  expiresAt: string;
  holdDurationSeconds: number;
  seats: Array<{
    seatId: string;
    seatCode: string;
    sectionName: string;
    stand: string;
    tier: string;
    rowLabel: string;
    seatNumber: number;
    price: number;
  }>;
}

export interface BookingDetail {
  id: string;
  bookingRef: string;
  status: 'confirmed' | 'cancelled' | 'refunded';
  paymentStatus: string;
  paymentMethodLabel: string;
  subtotalAmount: number;
  serviceFee: number;
  totalAmount: number;
  attendeeName: string;
  attendeeEmail: string;
  qrSignature: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  event: {
    id: string;
    slug: string;
    title: string;
    sportType: string;
    tournament: string;
    homeTeam: string;
    awayTeam: string;
    homeCode: string;
    awayCode: string;
    eventDate: string;
    doorsOpenAt: string;
    status: string;
    bannerImage: string | null;
  };
  stadium: {
    id: string;
    name: string;
    city: string;
    country: string;
    address: string;
  };
  seats: Array<{
    seatId: string;
    seatCode: string;
    sectionName: string;
    tier: string;
    unitPrice: number;
    status: string;
  }>;
}

/**
 * Marks a stale hold as expired and frees its locked seats if not already booked.
 * Executed outside failed confirm transactions so rollback semantics remain pure.
 */
async function expireStaleHoldCleanup(holdId: string): Promise<void> {
  await withTransaction(async (client) => {
    const holdRes = await client.query<{ id: string; status: string }>(
      `SELECT id, status FROM seat_holds WHERE id = $1 AND status = 'active' AND expires_at <= NOW() FOR UPDATE`,
      [holdId]
    );
    if (!holdRes.rows[0]) return;

    await client.query(
      `UPDATE seat_holds SET status = 'expired' WHERE id = $1`,
      [holdId]
    );
    await client.query(
      `UPDATE event_seats
       SET status = 'available', hold_id = NULL, held_by_user_id = NULL, hold_expires_at = NULL, version = version + 1
       WHERE hold_id = $1 AND status = 'held'`,
      [holdId]
    );
  });
}

/**
 * Atomically locks and holds requested seats for an event.
 * Uses PostgreSQL `SELECT ... FOR UPDATE` ordered by `seat_id ASC` to prevent deadlocks
 * and guarantee zero double-holds or double-bookings under concurrent load.
 */
export async function holdSeats(params: {
  userId: string;
  eventId: string;
  seatIds: string[];
}): Promise<HoldResponse> {
  const uniqueSeatIds = [...new Set(params.seatIds)].sort();
  if (uniqueSeatIds.length === 0) {
    throw new BadRequestError('At least one seat must be selected');
  }
  if (uniqueSeatIds.length > 8) {
    throw new BadRequestError('Maximum 8 seats allowed per booking');
  }

  return withTransaction(async (client) => {
    // 1. Validate event state
    const evRes = await client.query<{
      id: string;
      status: string;
      event_date: Date;
    }>(
      `SELECT id, status, event_date FROM events WHERE id = $1`,
      [params.eventId]
    );
    const event = evRes.rows[0];
    if (!event) {
      throw new NotFoundError('Sporting event not found');
    }
    if (
      event.status === 'cancelled' ||
      event.status === 'completed' ||
      event.event_date.getTime() <= Date.now()
    ) {
      throw new ConflictError(
        'Ticket sales are closed for this event',
        'EVENT_NOT_BOOKABLE'
      );
    }

    // 2. Release any prior active hold owned by THIS same user on THIS event so editing selection works seamlessly
    const priorHolds = await client.query<{ id: string }>(
      `SELECT id FROM seat_holds
       WHERE user_id = $1 AND event_id = $2 AND status = 'active'
       FOR UPDATE`,
      [params.userId, params.eventId]
    );
    if (priorHolds.rows.length > 0) {
      const priorIds = priorHolds.rows.map((r) => r.id);
      await client.query(
        `UPDATE seat_holds SET status = 'released' WHERE id = ANY($1::uuid[])`,
        [priorIds]
      );
      await client.query(
        `UPDATE event_seats
         SET status = 'available', hold_id = NULL, held_by_user_id = NULL, hold_expires_at = NULL, version = version + 1
         WHERE event_id = $1 AND hold_id = ANY($2::uuid[]) AND status = 'held'`,
        [params.eventId, priorIds]
      );
    }

    // 3. Pessimistically lock target event_seats in deterministic ascending seat_id order
    const lockedRes = await client.query<{
      id: string;
      seat_id: string;
      price: string;
      status: 'available' | 'held' | 'booked' | 'blocked';
      held_by_user_id: string | null;
      hold_id: string | null;
      hold_expires_at: Date | null;
      seat_code: string;
      row_label: string;
      seat_number: number;
      section_name: string;
      stand: string;
      tier: string;
      is_active: boolean;
      is_expired_hold: boolean;
    }>(
      `SELECT
         es.id,
         es.seat_id,
         es.price,
         es.status,
         es.held_by_user_id,
         es.hold_id,
         es.hold_expires_at,
         s.seat_code,
         s.row_label,
         s.seat_number,
         sec.name AS section_name,
         sec.stand,
         sec.tier,
         s.is_active,
         (es.status = 'held' AND es.hold_expires_at <= NOW()) AS is_expired_hold
       FROM event_seats es
       JOIN seats s ON s.id = es.seat_id
       JOIN stadium_sections sec ON sec.id = s.section_id
       WHERE es.event_id = $1 AND es.seat_id = ANY($2::uuid[])
       ORDER BY es.seat_id ASC
       FOR UPDATE OF es`,
      [params.eventId, uniqueSeatIds]
    );

    if (lockedRes.rows.length !== uniqueSeatIds.length) {
      throw new BadRequestError(
        'One or more selected seats do not belong to this event stadium',
        'INVALID_SEAT_SELECTION'
      );
    }

    // 4. Verify every locked seat is genuinely available (or its prior hold has expired)
    const unavailableSeats: string[] = [];
    const staleHoldIds = new Set<string>();

    for (const row of lockedRes.rows) {
      if (!row.is_active || row.status === 'blocked' || row.status === 'booked') {
        unavailableSeats.push(row.seat_code);
        continue;
      }
      if (row.status === 'held') {
        if (row.is_expired_hold) {
          if (row.hold_id) staleHoldIds.add(row.hold_id);
        } else {
          unavailableSeats.push(row.seat_code);
        }
      }
    }

    if (unavailableSeats.length > 0) {
      throw new ConflictError(
        `Seat(s) ${unavailableSeats.join(', ')} are no longer available`,
        'SEAT_UNAVAILABLE',
        { conflictSeats: unavailableSeats }
      );
    }

    // Mark any superseded expired holds cleanly
    if (staleHoldIds.size > 0) {
      await client.query(
        `UPDATE seat_holds SET status = 'expired' WHERE id = ANY($1::uuid[]) AND status = 'active'`,
        [[...staleHoldIds]]
      );
    }

    // 5. Compute totals and create temporary hold
    const subtotal = Number(
      lockedRes.rows.reduce((sum, r) => sum + Number(r.price), 0).toFixed(2)
    );
    const serviceFee = Number((subtotal * env.serviceFeeRate).toFixed(2));
    const total = Number((subtotal + serviceFee).toFixed(2));
    const holdMinutes = env.holdDurationMinutes;

    const holdInsert = await client.query<{ id: string; expires_at: Date }>(
      `INSERT INTO seat_holds (
         event_id, user_id, status, subtotal_amount, service_fee, total_amount, expires_at
       ) VALUES (
         $1, $2, 'active', $3, $4, $5, NOW() + make_interval(mins => $6)
       )
       RETURNING id, expires_at`,
      [params.eventId, params.userId, subtotal, serviceFee, total, holdMinutes]
    );

    const holdId = holdInsert.rows[0].id;
    const expiresAt = holdInsert.rows[0].expires_at;

    for (const row of lockedRes.rows) {
      await client.query(
        `INSERT INTO seat_hold_items (hold_id, event_id, seat_id, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [holdId, params.eventId, row.seat_id, Number(row.price)]
      );
    }

    await client.query(
      `UPDATE event_seats
       SET
         status = 'held',
         held_by_user_id = $3,
         hold_id = $4,
         hold_expires_at = $5,
         version = version + 1
       WHERE event_id = $1 AND seat_id = ANY($2::uuid[])`,
      [params.eventId, uniqueSeatIds, params.userId, holdId, expiresAt]
    );

    return {
      holdId,
      eventId: params.eventId,
      status: 'active',
      subtotalAmount: subtotal,
      serviceFee,
      totalAmount: total,
      expiresAt: expiresAt.toISOString(),
      holdDurationSeconds: holdMinutes * 60,
      seats: lockedRes.rows.map((r) => ({
        seatId: r.seat_id,
        seatCode: r.seat_code,
        sectionName: r.section_name,
        stand: r.stand,
        tier: r.tier,
        rowLabel: r.row_label,
        seatNumber: r.seat_number,
        price: Number(r.price),
      })),
    };
  });
}

export async function releaseHold(params: {
  userId: string;
  holdId: string;
}): Promise<void> {
  await withTransaction(async (client) => {
    const holdRes = await client.query<{
      id: string;
      user_id: string;
      status: string;
    }>(
      `SELECT id, user_id, status FROM seat_holds WHERE id = $1 FOR UPDATE`,
      [params.holdId]
    );
    const hold = holdRes.rows[0];
    if (!hold) {
      throw new NotFoundError('Reservation hold not found');
    }
    if (hold.user_id !== params.userId) {
      throw new ForbiddenError('Cannot release another user reservation hold');
    }
    if (hold.status !== 'active') {
      return;
    }

    await client.query(
      `UPDATE seat_holds SET status = 'released' WHERE id = $1`,
      [params.holdId]
    );
    await client.query(
      `UPDATE event_seats
       SET status = 'available', hold_id = NULL, held_by_user_id = NULL, hold_expires_at = NULL, version = version + 1
       WHERE hold_id = $1 AND status = 'held'`,
      [params.holdId]
    );
  });
}

/**
 * Atomically converts an active unexpired seat hold into a confirmed booking.
 * Uses `SELECT ... FOR UPDATE` on both `seat_holds` and `event_seats`,
 * plus partial unique constraint `uq_booking_seats_active_event_seat` on `booking_seats`.
 */
export async function confirmBooking(params: {
  userId: string;
  holdId: string;
  attendeeName: string;
  attendeeEmail: string;
  paymentMethodLabel: string;
}): Promise<BookingDetail> {
  let expiredDetected = false;

  try {
    const bookingId = await withTransaction(async (client) => {
      // 1. Lock the hold record
      const holdRes = await client.query<{
        id: string;
        event_id: string;
        user_id: string;
        status: string;
        subtotal_amount: string;
        service_fee: string;
        total_amount: string;
        is_expired: boolean;
      }>(
        `SELECT
           id, event_id, user_id, status, subtotal_amount, service_fee, total_amount,
           (expires_at <= NOW()) AS is_expired
         FROM seat_holds
         WHERE id = $1
         FOR UPDATE`,
        [params.holdId]
      );

      const hold = holdRes.rows[0];
      if (!hold) {
        throw new NotFoundError('Seat reservation hold not found');
      }
      if (hold.user_id !== params.userId) {
        throw new ForbiddenError('You do not own this seat reservation hold');
      }
      if (hold.status === 'converted') {
        throw new ConflictError(
          'This reservation has already been confirmed',
          'HOLD_ALREADY_CONFIRMED'
        );
      }
      if (hold.status !== 'active') {
        throw new ConflictError(
          `Reservation hold is ${hold.status} and cannot be confirmed`,
          'HOLD_NOT_ACTIVE'
        );
      }
      if (hold.is_expired) {
        expiredDetected = true;
        throw new ConflictError(
          'Your seat reservation hold has expired. Please reselect seats to continue.',
          'HOLD_EXPIRED'
        );
      }

      // 2. Verify event is still open
      const evRes = await client.query<{ status: string; event_date: Date }>(
        'SELECT status, event_date FROM events WHERE id = $1',
        [hold.event_id]
      );
      const ev = evRes.rows[0];
      if (!ev || ev.status === 'cancelled' || ev.status === 'completed') {
        throw new ConflictError(
          'Event is no longer accepting bookings',
          'EVENT_NOT_BOOKABLE'
        );
      }

      // 3. Lock hold's event_seats in deterministic ascending seat_id order
      const seatsRes = await client.query<{
        seat_id: string;
        price: string;
        status: string;
        hold_id: string | null;
        held_by_user_id: string | null;
        is_hold_expired: boolean;
        seat_code: string;
        section_name: string;
        tier: string;
      }>(
        `SELECT
           es.seat_id,
           es.price,
           es.status,
           es.hold_id,
           es.held_by_user_id,
           (es.hold_expires_at <= NOW()) AS is_hold_expired,
           s.seat_code,
           sec.name AS section_name,
           sec.tier
         FROM seat_hold_items shi
         JOIN event_seats es ON es.event_id = shi.event_id AND es.seat_id = shi.seat_id
         JOIN seats s ON s.id = es.seat_id
         JOIN stadium_sections sec ON sec.id = s.section_id
         WHERE shi.hold_id = $1
         ORDER BY es.seat_id ASC
         FOR UPDATE OF es`,
        [hold.id]
      );

      if (seatsRes.rows.length === 0) {
        throw new ConflictError('No seats attached to this reservation hold', 'HOLD_EMPTY');
      }

      for (const seat of seatsRes.rows) {
        if (
          seat.status !== 'held' ||
          seat.hold_id !== hold.id ||
          seat.held_by_user_id !== params.userId ||
          seat.is_hold_expired
        ) {
          throw new ConflictError(
            `Seat ${seat.seat_code} is no longer held by your session`,
            'SEAT_UNAVAILABLE'
          );
        }
      }

      // 4. Create booking & atomic booking_seats records
      const bookingRef = generateBookingRef();
      const issuedAt = new Date().toISOString();
      const qrSignature = signQrPayload({
        bookingRef,
        eventId: hold.event_id,
        seats: seatsRes.rows.map((s) => s.seat_code),
        issuedAt,
      });

      const bookingInsert = await client.query<{ id: string }>(
        `INSERT INTO bookings (
           booking_ref, user_id, event_id, hold_id, status, payment_status,
           payment_method_label, subtotal_amount, service_fee, total_amount,
           attendee_name, attendee_email, qr_signature
         ) VALUES (
           $1, $2, $3, $4, 'confirmed', 'simulated_paid',
           $5, $6, $7, $8,
           $9, $10, $11
         )
         RETURNING id`,
        [
          bookingRef,
          params.userId,
          hold.event_id,
          hold.id,
          params.paymentMethodLabel,
          Number(hold.subtotal_amount),
          Number(hold.service_fee),
          Number(hold.total_amount),
          params.attendeeName.trim(),
          params.attendeeEmail.trim().toLowerCase(),
          qrSignature,
        ]
      );

      const newBookingId = bookingInsert.rows[0].id;
      const seatIds = seatsRes.rows.map((s) => s.seat_id);

      for (const seat of seatsRes.rows) {
        await client.query(
          `INSERT INTO booking_seats (
             booking_id, event_id, seat_id, section_name, seat_code, tier, unit_price, status
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')`,
          [
            newBookingId,
            hold.event_id,
            seat.seat_id,
            seat.section_name,
            seat.seat_code,
            seat.tier,
            Number(seat.price),
          ]
        );
      }

      await client.query(
        `UPDATE event_seats
         SET
           status = 'booked',
           booked_by_user_id = $3,
           booking_id = $4,
           held_by_user_id = NULL,
           hold_id = NULL,
           hold_expires_at = NULL,
           version = version + 1
         WHERE event_id = $1 AND seat_id = ANY($2::uuid[])`,
        [hold.event_id, seatIds, params.userId, newBookingId]
      );

      await client.query(
        `UPDATE seat_holds SET status = 'converted' WHERE id = $1`,
        [hold.id]
      );

      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
         VALUES ($1, 'BOOKING_CONFIRMED', 'booking', $2, $3::jsonb)`,
        [
          params.userId,
          newBookingId,
          JSON.stringify({ bookingRef, seatCount: seatIds.length, total: hold.total_amount }),
        ]
      );

      return newBookingId;
    });

    return getBookingById(bookingId, params.userId, 'admin');
  } catch (err) {
    if (expiredDetected) {
      await expireStaleHoldCleanup(params.holdId).catch(() => {});
    }
    throw err;
  }
}

async function fetchBookings(
  whereClause: string,
  params: unknown[]
): Promise<BookingDetail[]> {
  const res = await query<{
    id: string;
    booking_ref: string;
    status: 'confirmed' | 'cancelled' | 'refunded';
    payment_status: string;
    payment_method_label: string;
    subtotal_amount: string;
    service_fee: string;
    total_amount: string;
    attendee_name: string;
    attendee_email: string;
    qr_signature: string;
    cancelled_at: Date | null;
    cancellation_reason: string | null;
    created_at: Date;
    event_id: string;
    event_slug: string;
    event_title: string;
    sport_type: string;
    tournament: string;
    home_team: string;
    away_team: string;
    home_code: string;
    away_code: string;
    event_date: Date;
    doors_open_at: Date;
    event_status: string;
    banner_image: string | null;
    stadium_id: string;
    stadium_name: string;
    stadium_city: string;
    stadium_country: string;
    stadium_address: string;
  }>(
    `SELECT
       b.id, b.booking_ref, b.status, b.payment_status, b.payment_method_label,
       b.subtotal_amount, b.service_fee, b.total_amount,
       b.attendee_name, b.attendee_email, b.qr_signature,
       b.cancelled_at, b.cancellation_reason, b.created_at,
       e.id AS event_id, e.slug AS event_slug, e.title AS event_title,
       e.sport_type, e.tournament, e.home_team, e.away_team, e.home_code, e.away_code,
       e.event_date, e.doors_open_at, e.status AS event_status, e.banner_image,
       st.id AS stadium_id, st.name AS stadium_name, st.city AS stadium_city,
       st.country AS stadium_country, st.address AS stadium_address
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     JOIN stadiums st ON st.id = e.stadium_id
     ${whereClause}
     ORDER BY b.created_at DESC`,
    params
  );

  if (res.rows.length === 0) {
    return [];
  }

  const bookingIds = res.rows.map((r) => r.id);
  const seatsRes = await query<{
    booking_id: string;
    seat_id: string;
    seat_code: string;
    section_name: string;
    tier: string;
    unit_price: string;
    status: string;
  }>(
    `SELECT booking_id, seat_id, seat_code, section_name, tier, unit_price, status
     FROM booking_seats
     WHERE booking_id = ANY($1::uuid[])
     ORDER BY seat_code ASC`,
    [bookingIds]
  );

  const seatsByBooking = new Map<string, BookingDetail['seats']>();
  for (const s of seatsRes.rows) {
    const arr = seatsByBooking.get(s.booking_id) ?? [];
    arr.push({
      seatId: s.seat_id,
      seatCode: s.seat_code,
      sectionName: s.section_name,
      tier: s.tier,
      unitPrice: Number(s.unit_price),
      status: s.status,
    });
    seatsByBooking.set(s.booking_id, arr);
  }

  return res.rows.map((r) => ({
    id: r.id,
    bookingRef: r.booking_ref,
    status: r.status,
    paymentStatus: r.payment_status,
    paymentMethodLabel: r.payment_method_label,
    subtotalAmount: Number(r.subtotal_amount),
    serviceFee: Number(r.service_fee),
    totalAmount: Number(r.total_amount),
    attendeeName: r.attendee_name,
    attendeeEmail: r.attendee_email,
    qrSignature: r.qr_signature,
    cancelledAt: r.cancelled_at ? r.cancelled_at.toISOString() : null,
    cancellationReason: r.cancellation_reason,
    createdAt: r.created_at.toISOString(),
    event: {
      id: r.event_id,
      slug: r.event_slug,
      title: r.event_title,
      sportType: r.sport_type,
      tournament: r.tournament,
      homeTeam: r.home_team,
      awayTeam: r.away_team,
      homeCode: r.home_code,
      awayCode: r.away_code,
      eventDate: r.event_date.toISOString(),
      doorsOpenAt: r.doors_open_at.toISOString(),
      status: r.event_status,
      bannerImage: r.banner_image,
    },
    stadium: {
      id: r.stadium_id,
      name: r.stadium_name,
      city: r.stadium_city,
      country: r.stadium_country,
      address: r.stadium_address,
    },
    seats: seatsByBooking.get(r.id) ?? [],
  }));
}

export async function getMyBookings(userId: string): Promise<BookingDetail[]> {
  return fetchBookings('WHERE b.user_id = $1', [userId]);
}

export async function getBookingById(
  bookingId: string,
  actorUserId: string,
  actorRole: 'customer' | 'admin'
): Promise<BookingDetail> {
  const ownerRes = await query<{ user_id: string }>(
    'SELECT user_id FROM bookings WHERE id = $1',
    [bookingId]
  );
  if (!ownerRes.rows[0]) {
    throw new NotFoundError('Booking not found');
  }
  if (actorRole !== 'admin' && ownerRes.rows[0].user_id !== actorUserId) {
    throw new ForbiddenError('You are not authorized to view this booking');
  }

  const list = await fetchBookings('WHERE b.id = $1', [bookingId]);
  return list[0];
}

export async function cancelBooking(params: {
  bookingId: string;
  actorUserId: string;
  actorRole: 'customer' | 'admin';
  reason?: string;
}): Promise<BookingDetail> {
  await withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      user_id: string;
      event_id: string;
      status: string;
      event_date: Date;
      event_status: string;
    }>(
      `SELECT b.id, b.user_id, b.event_id, b.status, e.event_date, e.status AS event_status
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [params.bookingId]
    );

    const booking = res.rows[0];
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }
    if (params.actorRole !== 'admin' && booking.user_id !== params.actorUserId) {
      throw new ForbiddenError('You are not authorized to cancel this booking');
    }
    if (booking.status !== 'confirmed') {
      throw new ConflictError(
        'This booking has already been cancelled',
        'BOOKING_ALREADY_CANCELLED'
      );
    }
    if (
      params.actorRole !== 'admin' &&
      (booking.event_date.getTime() <= Date.now() || booking.event_status === 'completed')
    ) {
      throw new ConflictError(
        'Completed or past event bookings cannot be cancelled',
        'PAST_EVENT_CANNOT_CANCEL'
      );
    }

    // Lock the booking's event_seats before releasing them
    await client.query(
      `SELECT id FROM event_seats
       WHERE booking_id = $1
       ORDER BY seat_id ASC
       FOR UPDATE`,
      [booking.id]
    );

    await client.query(
      `UPDATE bookings
       SET
         status = 'cancelled',
         payment_status = 'refunded',
         cancelled_at = NOW(),
         cancellation_reason = $2
       WHERE id = $1`,
      [booking.id, params.reason || 'Cancelled by user']
    );

    await client.query(
      `UPDATE booking_seats SET status = 'cancelled' WHERE booking_id = $1`,
      [booking.id]
    );

    await client.query(
      `UPDATE event_seats
       SET
         status = 'available',
         booked_by_user_id = NULL,
         booking_id = NULL,
         version = version + 1
       WHERE booking_id = $1 AND status = 'booked'`,
      [booking.id]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'BOOKING_CANCELLED', 'booking', $2, $3::jsonb)`,
      [
        params.actorUserId,
        booking.id,
        JSON.stringify({ reason: params.reason || 'Cancelled by user', byRole: params.actorRole }),
      ]
    );
  });

  return getBookingById(params.bookingId, params.actorUserId, 'admin');
}
