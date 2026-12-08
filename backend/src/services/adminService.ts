import { query } from '../database/pool';
import { ConflictError, NotFoundError } from '../utils/errors';

export async function getAdminDashboard() {
  const kpiRes = await query<{
    total_bookings: number;
    confirmed_bookings: number;
    cancelled_bookings: number;
    total_revenue: string;
    active_holds: number;
    upcoming_events: number;
    total_users: number;
    total_seats_inventory: number;
    booked_seats_inventory: number;
  }>(`
    SELECT
      (SELECT COUNT(*)::INT FROM bookings) AS total_bookings,
      (SELECT COUNT(*)::INT FROM bookings WHERE status = 'confirmed') AS confirmed_bookings,
      (SELECT COUNT(*)::INT FROM bookings WHERE status = 'cancelled') AS cancelled_bookings,
      (SELECT COALESCE(SUM(total_amount), 0)::NUMERIC(12,2) FROM bookings WHERE status = 'confirmed') AS total_revenue,
      (SELECT COUNT(*)::INT FROM seat_holds WHERE status = 'active' AND expires_at > NOW()) AS active_holds,
      (SELECT COUNT(*)::INT FROM events WHERE event_date >= NOW() AND status != 'cancelled') AS upcoming_events,
      (SELECT COUNT(*)::INT FROM users) AS total_users,
      (SELECT COUNT(*)::INT FROM event_seats WHERE status != 'blocked') AS total_seats_inventory,
      (SELECT COUNT(*)::INT FROM event_seats WHERE status = 'booked') AS booked_seats_inventory
  `);

  const kpi = kpiRes.rows[0];
  const overallOccupancyPct =
    kpi.total_seats_inventory > 0
      ? Number(((kpi.booked_seats_inventory / kpi.total_seats_inventory) * 100).toFixed(1))
      : 0;

  const revenueByDayRes = await query<{
    day: string;
    revenue: string;
    bookings_count: number;
  }>(`
    WITH days AS (
      SELECT generate_series(
        CURRENT_DATE - INTERVAL '13 days',
        CURRENT_DATE,
        INTERVAL '1 day'
      )::date AS day
    )
    SELECT
      TO_CHAR(d.day, 'Mon DD') AS day,
      COALESCE(SUM(b.total_amount), 0)::NUMERIC(12, 2) AS revenue,
      COUNT(b.id)::INT AS bookings_count
    FROM days d
    LEFT JOIN bookings b
      ON DATE(b.created_at) = d.day
      AND b.status = 'confirmed'
    GROUP BY d.day
    ORDER BY d.day ASC
  `);

  const tierRes = await query<{
    tier: string;
    seats_sold: number;
    revenue: string;
  }>(`
    SELECT
      bs.tier,
      COUNT(bs.id)::INT AS seats_sold,
      COALESCE(SUM(bs.unit_price), 0)::NUMERIC(12, 2) AS revenue
    FROM booking_seats bs
    JOIN bookings b ON b.id = bs.booking_id
    WHERE b.status = 'confirmed' AND bs.status = 'active'
    GROUP BY bs.tier
    ORDER BY revenue DESC
  `);

  const occupancyRes = await query<{
    event_id: string;
    title: string;
    sport_type: string;
    event_date: Date;
    stadium_name: string;
    total_seats: number;
    booked_seats: number;
    held_seats: number;
    available_seats: number;
    occupancy_pct: string;
  }>(`
    SELECT
      v.event_id, v.title, v.sport_type, v.event_date, st.name AS stadium_name,
      v.total_seats, v.booked_seats, v.held_seats, v.available_seats, v.occupancy_pct
    FROM v_event_occupancy v
    JOIN stadiums st ON st.id = v.stadium_id
    ORDER BY v.event_date ASC
    LIMIT 8
  `);

  const recentBookingsRes = await query<{
    id: string;
    booking_ref: string;
    attendee_name: string;
    attendee_email: string;
    total_amount: string;
    status: string;
    created_at: Date;
    event_title: string;
    seat_count: number;
  }>(`
    SELECT
      b.id, b.booking_ref, b.attendee_name, b.attendee_email,
      b.total_amount, b.status, b.created_at,
      e.title AS event_title,
      (SELECT COUNT(*)::INT FROM booking_seats bs WHERE bs.booking_id = b.id) AS seat_count
    FROM bookings b
    JOIN events e ON e.id = b.event_id
    ORDER BY b.created_at DESC
    LIMIT 8
  `);

  return {
    kpis: {
      totalBookings: kpi.total_bookings,
      confirmedBookings: kpi.confirmed_bookings,
      cancelledBookings: kpi.cancelled_bookings,
      totalRevenue: Number(kpi.total_revenue),
      activeHolds: kpi.active_holds,
      upcomingEvents: kpi.upcoming_events,
      totalUsers: kpi.total_users,
      overallOccupancyPct,
    },
    revenueSeries: revenueByDayRes.rows.map((r) => ({
      day: r.day,
      revenue: Number(r.revenue),
      bookingsCount: r.bookings_count,
    })),
    tierBreakdown: tierRes.rows.map((r) => ({
      tier: r.tier,
      seatsSold: r.seats_sold,
      revenue: Number(r.revenue),
    })),
    eventOccupancy: occupancyRes.rows.map((r) => ({
      eventId: r.event_id,
      title: r.title,
      sportType: r.sport_type,
      eventDate: r.event_date.toISOString(),
      stadiumName: r.stadium_name,
      totalSeats: r.total_seats,
      bookedSeats: r.booked_seats,
      heldSeats: r.held_seats,
      availableSeats: r.available_seats,
      occupancyPct: Number(r.occupancy_pct),
    })),
    recentBookings: recentBookingsRes.rows.map((r) => ({
      id: r.id,
      bookingRef: r.booking_ref,
      attendeeName: r.attendee_name,
      attendeeEmail: r.attendee_email,
      totalAmount: Number(r.total_amount),
      status: r.status,
      createdAt: r.created_at.toISOString(),
      eventTitle: r.event_title,
      seatCount: r.seat_count,
    })),
    statusBreakdown: [
      {
        status: 'confirmed',
        count: kpi.confirmed_bookings,
      },
      {
        status: 'cancelled',
        count: kpi.cancelled_bookings,
      },
    ],
  };
}

export async function listAllBookings(filters: {
  status?: string;
  search?: string;
}) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (filters.status && filters.status !== 'all') {
    conditions.push(`b.status = $${idx}`);
    params.push(filters.status);
    idx++;
  }

  if (filters.search) {
    conditions.push(
      `(b.booking_ref ILIKE $${idx} OR b.attendee_name ILIKE $${idx} OR b.attendee_email ILIKE $${idx} OR e.title ILIKE $${idx})`
    );
    params.push(`%${filters.search}%`);
    idx++;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query<{
    id: string;
    booking_ref: string;
    status: string;
    payment_status: string;
    total_amount: string;
    attendee_name: string;
    attendee_email: string;
    created_at: Date;
    event_id: string;
    event_title: string;
    event_date: Date;
    stadium_name: string;
    seat_codes: string[];
  }>(
    `SELECT
       b.id, b.booking_ref, b.status, b.payment_status, b.total_amount,
       b.attendee_name, b.attendee_email, b.created_at,
       e.id AS event_id, e.title AS event_title, e.event_date,
       st.name AS stadium_name,
       COALESCE(ARRAY_AGG(bs.seat_code ORDER BY bs.seat_code) FILTER (WHERE bs.seat_code IS NOT NULL), '{}') AS seat_codes
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     JOIN stadiums st ON st.id = e.stadium_id
     LEFT JOIN booking_seats bs ON bs.booking_id = b.id
     ${where}
     GROUP BY b.id, e.id, st.id
     ORDER BY b.created_at DESC`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    bookingRef: r.booking_ref,
    status: r.status,
    paymentStatus: r.payment_status,
    totalAmount: Number(r.total_amount),
    attendeeName: r.attendee_name,
    attendeeEmail: r.attendee_email,
    createdAt: r.created_at.toISOString(),
    eventId: r.event_id,
    eventTitle: r.event_title,
    eventDate: r.event_date.toISOString(),
    stadiumName: r.stadium_name,
    seatCodes: r.seat_codes,
  }));
}

export async function getAdminAnalytics() {
  const sportRevenueRes = await query<{
    sport_type: string;
    bookings_count: number;
    seats_sold: number;
    revenue: string;
  }>(`
    SELECT
      e.sport_type,
      COUNT(DISTINCT b.id)::INT AS bookings_count,
      COUNT(bs.id)::INT AS seats_sold,
      COALESCE(SUM(bs.unit_price), 0)::NUMERIC(12, 2) AS revenue
    FROM events e
    LEFT JOIN bookings b ON b.event_id = e.id AND b.status = 'confirmed'
    LEFT JOIN booking_seats bs ON bs.booking_id = b.id AND bs.status = 'active'
    GROUP BY e.sport_type
    ORDER BY revenue DESC
  `);

  const stadiumOccupancyRes = await query<{
    stadium_id: string;
    stadium_name: string;
    city: string;
    total_inventory: number;
    booked_inventory: number;
    occupancy_pct: string;
    revenue: string;
  }>(`
    SELECT
      st.id AS stadium_id,
      st.name AS stadium_name,
      st.city,
      COUNT(es.id) FILTER (WHERE es.status != 'blocked')::INT AS total_inventory,
      COUNT(es.id) FILTER (WHERE es.status = 'booked')::INT AS booked_inventory,
      COALESCE(
        ROUND(
          (COUNT(es.id) FILTER (WHERE es.status = 'booked')::NUMERIC /
           NULLIF(COUNT(es.id) FILTER (WHERE es.status != 'blocked'), 0)) * 100,
          1
        ),
        0
      ) AS occupancy_pct,
      COALESCE(
        (SELECT SUM(b.total_amount)
         FROM bookings b
         JOIN events e2 ON e2.id = b.event_id
         WHERE e2.stadium_id = st.id AND b.status = 'confirmed'),
        0
      )::NUMERIC(12, 2) AS revenue
    FROM stadiums st
    LEFT JOIN events e ON e.stadium_id = st.id
    LEFT JOIN event_seats es ON es.event_id = e.id
    GROUP BY st.id
    ORDER BY revenue DESC
  `);

  const standRes = await query<{
    stand: string;
    seats_sold: number;
    revenue: string;
  }>(`
    SELECT
      sec.stand,
      COUNT(bs.id)::INT AS seats_sold,
      COALESCE(SUM(bs.unit_price), 0)::NUMERIC(12, 2) AS revenue
    FROM stadium_sections sec
    LEFT JOIN seats s ON s.section_id = sec.id
    LEFT JOIN booking_seats bs ON bs.seat_id = s.id AND bs.status = 'active'
    GROUP BY sec.stand
    ORDER BY seats_sold DESC
  `);

  return {
    revenueBySport: sportRevenueRes.rows.map((r) => ({
      sportType: r.sport_type,
      bookingsCount: r.bookings_count,
      seatsSold: r.seats_sold,
      revenue: Number(r.revenue),
    })),
    stadiumPerformance: stadiumOccupancyRes.rows.map((r) => ({
      stadiumId: r.stadium_id,
      stadiumName: r.stadium_name,
      city: r.city,
      totalInventory: r.total_inventory,
      bookedInventory: r.booked_inventory,
      occupancyPct: Number(r.occupancy_pct),
      revenue: Number(r.revenue),
    })),
    standPopularity: standRes.rows.map((r) => ({
      stand: r.stand,
      seatsSold: r.seats_sold,
      revenue: Number(r.revenue),
    })),
  };
}

export async function listUsers() {
  const res = await query<{
    id: string;
    full_name: string;
    email: string;
    role: 'customer' | 'admin';
    phone: string | null;
    is_active: boolean;
    created_at: Date;
    bookings_count: number;
    total_spent: string;
  }>(`
    SELECT
      u.id, u.full_name, u.email, u.role, u.phone, u.is_active, u.created_at,
      COUNT(b.id)::INT AS bookings_count,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'confirmed'), 0)::NUMERIC(12, 2) AS total_spent
    FROM users u
    LEFT JOIN bookings b ON b.user_id = u.id
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `);

  return res.rows.map((u) => ({
    id: u.id,
    fullName: u.full_name,
    email: u.email,
    role: u.role,
    phone: u.phone,
    isActive: u.is_active,
    createdAt: u.created_at.toISOString(),
    bookingsCount: u.bookings_count,
    totalSpent: Number(u.total_spent),
  }));
}

export async function updateUserByAdmin(
  targetUserId: string,
  input: { role?: 'customer' | 'admin'; isActive?: boolean },
  actorUserId: string
) {
  if (targetUserId === actorUserId && input.isActive === false) {
    throw new ConflictError(
      'You cannot deactivate your own administrator account',
      'CANNOT_SELF_DEACTIVATE'
    );
  }
  if (targetUserId === actorUserId && input.role === 'customer') {
    throw new ConflictError(
      'You cannot demote your own administrator account',
      'CANNOT_SELF_DEMOTE'
    );
  }

  const res = await query<{
    id: string;
    full_name: string;
    email: string;
    role: 'customer' | 'admin';
    is_active: boolean;
  }>(
    `UPDATE users
     SET
       role = COALESCE($2, role),
       is_active = COALESCE($3, is_active)
     WHERE id = $1
     RETURNING id, full_name, email, role, is_active`,
    [targetUserId, input.role ?? null, input.isActive ?? null]
  );

  if (!res.rows[0]) {
    throw new NotFoundError('User not found');
  }

  return {
    id: res.rows[0].id,
    fullName: res.rows[0].full_name,
    email: res.rows[0].email,
    role: res.rows[0].role,
    isActive: res.rows[0].is_active,
  };
}

export async function toggleEventSeatBlock(
  seatId: string,
  eventId: string,
  blocked: boolean
) {
  const res = await query<{ status: string }>(
    `UPDATE event_seats
     SET status = $3, version = version + 1
     WHERE seat_id = $1 AND event_id = $2 AND status IN ('available', 'blocked')
     RETURNING status`,
    [seatId, eventId, blocked ? 'blocked' : 'available']
  );

  if (!res.rows[0]) {
    throw new ConflictError(
      'Seat is currently held or booked and cannot be toggled',
      'SEAT_NOT_TOGGLEABLE'
    );
  }

  return { seatId, eventId, status: res.rows[0].status };
}
