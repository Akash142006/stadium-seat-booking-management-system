import { query, withTransaction } from '../database/pool';
import { ConflictError, NotFoundError } from '../utils/errors';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export interface EventListItem {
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
  priceMultiplier: number;
  status: string;
  isFeatured: boolean;
  bannerImage: string | null;
  description: string;
  stadium: {
    id: string;
    name: string;
    slug: string;
    city: string;
    country: string;
    sportSurface: string;
    capacity: number;
  };
  availability: {
    totalSeats: number;
    availableSeats: number;
    heldSeats: number;
    bookedSeats: number;
    occupancyPct: number;
    minPrice: number;
    maxPrice: number;
  };
}

interface DbEventRow {
  id: string;
  slug: string;
  title: string;
  sport_type: string;
  tournament: string;
  home_team: string;
  away_team: string;
  home_code: string;
  away_code: string;
  event_date: Date;
  doors_open_at: Date;
  price_multiplier: string;
  status: string;
  is_featured: boolean;
  banner_image: string | null;
  description: string;
  stadium_id: string;
  stadium_name: string;
  stadium_slug: string;
  stadium_city: string;
  stadium_country: string;
  sport_surface: string;
  stadium_capacity: number;
  total_seats: number;
  available_seats: number;
  held_seats: number;
  booked_seats: number;
  occupancy_pct: string;
  min_price: string;
  max_price: string;
}

function mapEventRow(row: DbEventRow): EventListItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    sportType: row.sport_type,
    tournament: row.tournament,
    homeTeam: row.home_team,
    awayTeam: row.away_team,
    homeCode: row.home_code,
    awayCode: row.away_code,
    eventDate: row.event_date.toISOString(),
    doorsOpenAt: row.doors_open_at.toISOString(),
    priceMultiplier: Number(row.price_multiplier),
    status: row.status,
    isFeatured: row.is_featured,
    bannerImage: row.banner_image,
    description: row.description,
    stadium: {
      id: row.stadium_id,
      name: row.stadium_name,
      slug: row.stadium_slug,
      city: row.stadium_city,
      country: row.stadium_country,
      sportSurface: row.sport_surface,
      capacity: row.stadium_capacity,
    },
    availability: {
      totalSeats: row.total_seats ?? 0,
      availableSeats: row.available_seats ?? 0,
      heldSeats: row.held_seats ?? 0,
      bookedSeats: row.booked_seats ?? 0,
      occupancyPct: Number(row.occupancy_pct ?? 0),
      minPrice: Number(row.min_price ?? 0),
      maxPrice: Number(row.max_price ?? 0),
    },
  };
}

const BASE_EVENT_SELECT = `
  SELECT
    e.id, e.slug, e.title, e.sport_type, e.tournament,
    e.home_team, e.away_team, e.home_code, e.away_code,
    e.event_date, e.doors_open_at, e.price_multiplier,
    e.status, e.is_featured, e.banner_image, e.description,
    st.id AS stadium_id, st.name AS stadium_name, st.slug AS stadium_slug,
    st.city AS stadium_city, st.country AS stadium_country,
    st.sport_surface, st.capacity AS stadium_capacity,
    COALESCE(v.total_seats, 0) AS total_seats,
    COALESCE(v.available_seats, 0) AS available_seats,
    COALESCE(v.held_seats, 0) AS held_seats,
    COALESCE(v.booked_seats, 0) AS booked_seats,
    COALESCE(v.occupancy_pct, 0) AS occupancy_pct,
    COALESCE(v.min_price, 0) AS min_price,
    COALESCE(v.max_price, 0) AS max_price
  FROM events e
  JOIN stadiums st ON st.id = e.stadium_id
  LEFT JOIN v_event_occupancy v ON v.event_id = e.id
`;

export async function listEvents(filters: {
  search?: string;
  sport?: string;
  stadiumId?: string;
  dateFrom?: string;
  dateTo?: string;
  featured?: string;
  status?: string;
  includePast?: string;
}): Promise<EventListItem[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (filters.search) {
    conditions.push(
      `(e.title ILIKE $${idx} OR e.tournament ILIKE $${idx} OR e.home_team ILIKE $${idx} OR e.away_team ILIKE $${idx} OR st.name ILIKE $${idx} OR st.city ILIKE $${idx})`
    );
    params.push(`%${filters.search}%`);
    idx++;
  }

  if (filters.sport && filters.sport.toLowerCase() !== 'all') {
    conditions.push(`LOWER(e.sport_type) = LOWER($${idx})`);
    params.push(filters.sport);
    idx++;
  }

  if (filters.stadiumId) {
    conditions.push(`e.stadium_id = $${idx}`);
    params.push(filters.stadiumId);
    idx++;
  }

  if (filters.featured === 'true') {
    conditions.push(`e.is_featured = TRUE`);
  }

  if (filters.status && filters.status !== 'all') {
    conditions.push(`e.status = $${idx}`);
    params.push(filters.status);
    idx++;
  } else if (filters.includePast !== 'true') {
    conditions.push(`e.status != 'cancelled'`);
  }

  if (filters.dateFrom) {
    conditions.push(`e.event_date >= $${idx}::timestamptz`);
    params.push(filters.dateFrom);
    idx++;
  }

  if (filters.dateTo) {
    conditions.push(`e.event_date <= $${idx}::timestamptz`);
    params.push(filters.dateTo);
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    ${BASE_EVENT_SELECT}
    ${whereClause}
    ORDER BY
      CASE WHEN e.event_date >= NOW() THEN 0 ELSE 1 END ASC,
      e.event_date ASC
  `;

  const res = await query<DbEventRow>(sql, params);
  return res.rows.map(mapEventRow);
}

export async function getEventById(idOrSlug: string): Promise<
  EventListItem & {
    sectionPricing: Array<{
      id: string;
      name: string;
      code: string;
      stand: string;
      tier: string;
      colorHex: string;
      price: number;
      availableSeats: number;
      totalSeats: number;
    }>;
  }
> {
  const isUuid = UUID_REGEX.test(idOrSlug);
  const res = await query<DbEventRow>(
    `${BASE_EVENT_SELECT} WHERE ${isUuid ? 'e.id = $1' : 'e.slug = $1'}`,
    [idOrSlug]
  );

  if (!res.rows[0]) {
    throw new NotFoundError('Sporting event not found');
  }

  const event = mapEventRow(res.rows[0]);

  const sectionsRes = await query<{
    id: string;
    name: string;
    code: string;
    stand: string;
    tier: string;
    color_hex: string;
    price: string;
    available_seats: number;
    total_seats: number;
  }>(
    `SELECT
       sec.id, sec.name, sec.code, sec.stand, sec.tier, sec.color_hex,
       COALESCE(MIN(es.price), ROUND(sec.base_price * $2, 2)) AS price,
       COUNT(es.id) FILTER (WHERE es.status = 'available' OR (es.status = 'held' AND es.hold_expires_at <= NOW()))::INT AS available_seats,
       COUNT(es.id)::INT AS total_seats
     FROM stadium_sections sec
     LEFT JOIN seats s ON s.section_id = sec.id
     LEFT JOIN event_seats es ON es.seat_id = s.id AND es.event_id = $1
     WHERE sec.stadium_id = $3
     GROUP BY sec.id
     ORDER BY sec.stand ASC, price DESC`,
    [event.id, event.priceMultiplier, event.stadium.id]
  );

  return {
    ...event,
    sectionPricing: sectionsRes.rows.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      stand: s.stand,
      tier: s.tier,
      colorHex: s.color_hex,
      price: Number(s.price),
      availableSeats: s.available_seats,
      totalSeats: s.total_seats,
    })),
  };
}

export async function createEvent(
  input: {
    stadiumId: string;
    title: string;
    sportType: string;
    tournament: string;
    homeTeam: string;
    awayTeam: string;
    homeCode: string;
    awayCode: string;
    eventDate: string;
    doorsOpenAt?: string;
    priceMultiplier: number;
    status: string;
    isFeatured: boolean;
    bannerImage?: string;
    description: string;
  },
  actorUserId: string
): Promise<EventListItem> {
  const createdId = await withTransaction(async (client) => {
    const stadiumRes = await client.query<{ id: string; image_url: string | null }>(
      'SELECT id, image_url FROM stadiums WHERE id = $1',
      [input.stadiumId]
    );
    if (!stadiumRes.rows[0]) {
      throw new NotFoundError('Selected stadium does not exist');
    }

    const eventDate = new Date(input.eventDate);
    const doorsOpenAt = input.doorsOpenAt
      ? new Date(input.doorsOpenAt)
      : new Date(eventDate.getTime() - 2 * 3600_000);

    const uniqueSlug = `${slugify(input.title)}-${Date.now().toString(36).slice(-4)}`;

    const insertRes = await client.query<{ id: string }>(
      `INSERT INTO events (
         stadium_id, title, slug, sport_type, tournament,
         home_team, away_team, home_code, away_code,
         event_date, doors_open_at, price_multiplier, status,
         is_featured, banner_image, description
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING id`,
      [
        input.stadiumId,
        input.title,
        uniqueSlug,
        input.sportType,
        input.tournament,
        input.homeTeam,
        input.awayTeam,
        input.homeCode,
        input.awayCode,
        eventDate,
        doorsOpenAt,
        input.priceMultiplier,
        input.status,
        input.isFeatured,
        input.bannerImage || stadiumRes.rows[0].image_url || '/images/hero-stadium.jpg',
        input.description,
      ]
    );

    const newEventId = insertRes.rows[0].id;

    // Initialize inventory rows for every physical seat in the target stadium
    await client.query(
      `INSERT INTO event_seats (event_id, seat_id, price, status)
       SELECT
         $1,
         s.id,
         ROUND(sec.base_price * $2, 2),
         CASE WHEN s.is_active THEN 'available' ELSE 'blocked' END
       FROM seats s
       JOIN stadium_sections sec ON sec.id = s.section_id
       WHERE s.stadium_id = $3`,
      [newEventId, input.priceMultiplier, input.stadiumId]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'EVENT_CREATED', 'event', $2, $3::jsonb)`,
      [actorUserId, newEventId, JSON.stringify({ title: input.title })]
    );

    return newEventId;
  });

  return getEventById(createdId);
}

export async function updateEvent(
  eventId: string,
  input: Partial<{
    title: string;
    sportType: string;
    tournament: string;
    homeTeam: string;
    awayTeam: string;
    homeCode: string;
    awayCode: string;
    eventDate: string;
    doorsOpenAt: string;
    priceMultiplier: number;
    status: string;
    isFeatured: boolean;
    bannerImage: string;
    description: string;
  }>,
  actorUserId: string
): Promise<EventListItem> {
  await withTransaction(async (client) => {
    const existing = await client.query<{ id: string; price_multiplier: string }>(
      'SELECT id, price_multiplier FROM events WHERE id = $1 FOR UPDATE',
      [eventId]
    );
    if (!existing.rows[0]) {
      throw new NotFoundError('Sporting event not found');
    }

    await client.query(
      `UPDATE events
       SET
         title = COALESCE($2, title),
         sport_type = COALESCE($3, sport_type),
         tournament = COALESCE($4, tournament),
         home_team = COALESCE($5, home_team),
         away_team = COALESCE($6, away_team),
         home_code = COALESCE($7, home_code),
         away_code = COALESCE($8, away_code),
         event_date = COALESCE($9::timestamptz, event_date),
         doors_open_at = COALESCE($10::timestamptz, doors_open_at),
         price_multiplier = COALESCE($11, price_multiplier),
         status = COALESCE($12, status),
         is_featured = COALESCE($13, is_featured),
         banner_image = COALESCE($14, banner_image),
         description = COALESCE($15, description)
       WHERE id = $1`,
      [
        eventId,
        input.title ?? null,
        input.sportType ?? null,
        input.tournament ?? null,
        input.homeTeam ?? null,
        input.awayTeam ?? null,
        input.homeCode ?? null,
        input.awayCode ?? null,
        input.eventDate ?? null,
        input.doorsOpenAt ?? null,
        input.priceMultiplier ?? null,
        input.status ?? null,
        input.isFeatured ?? null,
        input.bannerImage ?? null,
        input.description ?? null,
      ]
    );

    if (
      typeof input.priceMultiplier === 'number' &&
      input.priceMultiplier !== Number(existing.rows[0].price_multiplier)
    ) {
      await client.query(
        `UPDATE event_seats es
         SET price = ROUND(sec.base_price * $2, 2), version = version + 1
         FROM seats s
         JOIN stadium_sections sec ON sec.id = s.section_id
         WHERE es.seat_id = s.id AND es.event_id = $1 AND es.status IN ('available', 'blocked')`,
        [eventId, input.priceMultiplier]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'EVENT_UPDATED', 'event', $2, $3::jsonb)`,
      [actorUserId, eventId, JSON.stringify(input)]
    );
  });

  return getEventById(eventId);
}

export async function deleteEvent(
  eventId: string,
  actorUserId: string
): Promise<void> {
  await withTransaction(async (client) => {
    const existing = await client.query<{ id: string; title: string }>(
      'SELECT id, title FROM events WHERE id = $1 FOR UPDATE',
      [eventId]
    );
    if (!existing.rows[0]) {
      throw new NotFoundError('Sporting event not found');
    }

    const bookingsRes = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::INT AS cnt
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId]
    );

    if ((bookingsRes.rows[0]?.cnt ?? 0) > 0) {
      throw new ConflictError(
        'Cannot delete an event with active confirmed bookings. Set status to cancelled or cancel bookings first.',
        'EVENT_HAS_BOOKINGS'
      );
    }

    await client.query('DELETE FROM bookings WHERE event_id = $1', [eventId]);
    await client.query('DELETE FROM events WHERE id = $1', [eventId]);

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'EVENT_DELETED', 'event', $2, $3::jsonb)`,
      [actorUserId, eventId, JSON.stringify({ title: existing.rows[0].title })]
    );
  });
}
