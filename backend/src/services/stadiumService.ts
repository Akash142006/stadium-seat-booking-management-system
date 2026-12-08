import { query, withTransaction } from '../database/pool';
import { NotFoundError } from '../utils/errors';
import {
  createDefaultSectionBlueprints,
  generateSeatsForSection,
} from '../utils/seatGeometry';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export interface StadiumSummary {
  id: string;
  name: string;
  slug: string;
  city: string;
  country: string;
  address: string;
  sportSurface: string;
  capacity: number;
  description: string;
  imageUrl: string | null;
  mappedSeatsCount: number;
  sectionsCount: number;
  upcomingEventsCount: number;
}

export async function listStadiums(): Promise<StadiumSummary[]> {
  const res = await query<{
    id: string;
    name: string;
    slug: string;
    city: string;
    country: string;
    address: string;
    sport_surface: string;
    capacity: number;
    description: string;
    image_url: string | null;
    mapped_seats_count: number;
    sections_count: number;
    upcoming_events_count: number;
  }>(
    `SELECT
       st.id, st.name, st.slug, st.city, st.country, st.address,
       st.sport_surface, st.capacity, st.description, st.image_url,
       (SELECT COUNT(*)::INT FROM seats s WHERE s.stadium_id = st.id) AS mapped_seats_count,
       (SELECT COUNT(*)::INT FROM stadium_sections sec WHERE sec.stadium_id = st.id) AS sections_count,
       (SELECT COUNT(*)::INT FROM events e WHERE e.stadium_id = st.id AND e.event_date >= NOW() AND e.status != 'cancelled') AS upcoming_events_count
     FROM stadiums st
     ORDER BY st.name ASC`
  );

  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    city: r.city,
    country: r.country,
    address: r.address,
    sportSurface: r.sport_surface,
    capacity: r.capacity,
    description: r.description,
    imageUrl: r.image_url,
    mappedSeatsCount: r.mapped_seats_count,
    sectionsCount: r.sections_count,
    upcomingEventsCount: r.upcoming_events_count,
  }));
}

export async function getStadiumById(idOrSlug: string) {
  const isUuid = UUID_REGEX.test(idOrSlug);
  const res = await query<{
    id: string;
    name: string;
    slug: string;
    city: string;
    country: string;
    address: string;
    sport_surface: string;
    capacity: number;
    description: string;
    image_url: string | null;
    svg_config: Record<string, unknown>;
  }>(
    `SELECT id, name, slug, city, country, address, sport_surface, capacity, description, image_url, svg_config
     FROM stadiums
     WHERE ${isUuid ? 'id = $1' : 'slug = $1'}`,
    [idOrSlug]
  );

  const stadium = res.rows[0];
  if (!stadium) {
    throw new NotFoundError('Stadium not found');
  }

  const sectionsRes = await query<{
    id: string;
    name: string;
    code: string;
    stand: string;
    tier: string;
    base_price: string;
    color_hex: string;
    rows_count: number;
    seats_per_row: number;
    layout_meta: Record<string, unknown>;
    seat_count: number;
  }>(
    `SELECT
       sec.id, sec.name, sec.code, sec.stand, sec.tier,
       sec.base_price, sec.color_hex, sec.rows_count, sec.seats_per_row, sec.layout_meta,
       COUNT(s.id)::INT AS seat_count
     FROM stadium_sections sec
     LEFT JOIN seats s ON s.section_id = sec.id
     WHERE sec.stadium_id = $1
     GROUP BY sec.id
     ORDER BY sec.stand ASC, sec.base_price DESC`,
    [stadium.id]
  );

  const eventsRes = await query<{
    id: string;
    slug: string;
    title: string;
    sport_type: string;
    tournament: string;
    event_date: Date;
    status: string;
  }>(
    `SELECT id, slug, title, sport_type, tournament, event_date, status
     FROM events
     WHERE stadium_id = $1 AND status != 'cancelled'
     ORDER BY event_date ASC`,
    [stadium.id]
  );

  return {
    id: stadium.id,
    name: stadium.name,
    slug: stadium.slug,
    city: stadium.city,
    country: stadium.country,
    address: stadium.address,
    sportSurface: stadium.sport_surface,
    capacity: stadium.capacity,
    description: stadium.description,
    imageUrl: stadium.image_url,
    svgConfig: stadium.svg_config,
    sections: sectionsRes.rows.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      stand: s.stand,
      tier: s.tier,
      basePrice: Number(s.base_price),
      colorHex: s.color_hex,
      rowsCount: s.rows_count,
      seatsPerRow: s.seats_per_row,
      layoutMeta: s.layout_meta,
      seatCount: s.seat_count,
    })),
    events: eventsRes.rows.map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      sportType: e.sport_type,
      tournament: e.tournament,
      eventDate: e.event_date.toISOString(),
      status: e.status,
    })),
  };
}

export async function getStadiumSeats(params: {
  stadiumIdOrSlug: string;
  eventId?: string;
  stand?: string;
  tier?: string;
  currentUserId?: string;
}) {
  const isUuid = UUID_REGEX.test(params.stadiumIdOrSlug);
  const stadiumRes = await query<{
    id: string;
    name: string;
    slug: string;
    sport_surface: string;
    svg_config: Record<string, unknown>;
  }>(
    `SELECT id, name, slug, sport_surface, svg_config
     FROM stadiums
     WHERE ${isUuid ? 'id = $1' : 'slug = $1'}`,
    [params.stadiumIdOrSlug]
  );

  const stadium = stadiumRes.rows[0];
  if (!stadium) {
    throw new NotFoundError('Stadium not found');
  }

  let priceMultiplier = 1;
  if (params.eventId) {
    const evRes = await query<{ id: string; stadium_id: string; price_multiplier: string }>(
      'SELECT id, stadium_id, price_multiplier FROM events WHERE id = $1',
      [params.eventId]
    );
    if (!evRes.rows[0] || evRes.rows[0].stadium_id !== stadium.id) {
      throw new NotFoundError('Event not found for this stadium');
    }
    priceMultiplier = Number(evRes.rows[0].price_multiplier);
  }

  const sectionsRes = await query<{
    id: string;
    name: string;
    code: string;
    stand: string;
    tier: string;
    base_price: string;
    color_hex: string;
    rows_count: number;
    seats_per_row: number;
    layout_meta: Record<string, unknown>;
  }>(
    `SELECT id, name, code, stand, tier, base_price, color_hex, rows_count, seats_per_row, layout_meta
     FROM stadium_sections
     WHERE stadium_id = $1
     ORDER BY stand ASC, base_price DESC`,
    [stadium.id]
  );

  const conditions: string[] = ['s.stadium_id = $1'];
  const queryParams: unknown[] = [stadium.id];
  let idx = 2;

  if (params.eventId) {
    queryParams.push(params.eventId);
    idx++;
  }
  if (params.currentUserId) {
    queryParams.push(params.currentUserId);
    idx++;
  }

  const eventJoin = params.eventId
    ? `LEFT JOIN event_seats es ON es.seat_id = s.id AND es.event_id = $2`
    : '';

  const userExpr =
    params.eventId && params.currentUserId
      ? `(es.status = 'held' AND es.hold_expires_at > NOW() AND es.held_by_user_id = $3)`
      : 'FALSE';

  if (params.stand) {
    conditions.push(`sec.stand = $${idx}`);
    queryParams.push(params.stand);
    idx++;
  }
  if (params.tier) {
    conditions.push(`sec.tier = $${idx}`);
    queryParams.push(params.tier);
    idx++;
  }

  const seatsRes = await query<{
    id: string;
    section_id: string;
    section_code: string;
    section_name: string;
    stand: string;
    tier: string;
    color_hex: string;
    row_label: string;
    seat_number: number;
    seat_code: string;
    is_accessible: boolean;
    is_active: boolean;
    pos_x: string;
    pos_y: string;
    price: string;
    effective_status: 'available' | 'held' | 'booked' | 'blocked';
    held_by_me: boolean;
    hold_id: string | null;
    hold_expires_at: Date | null;
  }>(
    `SELECT
       s.id,
       s.section_id,
       sec.code AS section_code,
       sec.name AS section_name,
       sec.stand,
       sec.tier,
       sec.color_hex,
       s.row_label,
       s.seat_number,
       s.seat_code,
       s.is_accessible,
       s.is_active,
       s.pos_x,
       s.pos_y,
       ${params.eventId ? 'COALESCE(es.price, sec.base_price)' : 'sec.base_price'} AS price,
       ${
         params.eventId
           ? `CASE
                WHEN NOT s.is_active OR es.status = 'blocked' THEN 'blocked'
                WHEN es.status = 'booked' THEN 'booked'
                WHEN es.status = 'held' AND es.hold_expires_at > NOW() THEN 'held'
                ELSE 'available'
              END`
           : `CASE WHEN s.is_active THEN 'available' ELSE 'blocked' END`
       } AS effective_status,
       ${userExpr} AS held_by_me,
       ${params.eventId ? `CASE WHEN ${userExpr} THEN es.hold_id ELSE NULL END` : 'NULL'} AS hold_id,
       ${params.eventId ? `CASE WHEN ${userExpr} THEN es.hold_expires_at ELSE NULL END` : 'NULL'} AS hold_expires_at
     FROM seats s
     JOIN stadium_sections sec ON sec.id = s.section_id
     ${eventJoin}
     WHERE ${conditions.join(' AND ')}
     ORDER BY sec.stand ASC, sec.tier ASC, s.row_label ASC, s.seat_number ASC`,
    queryParams
  );

  const sectionCounts = new Map<
    string,
    { available: number; held: number; booked: number; blocked: number; total: number }
  >();

  for (const row of seatsRes.rows) {
    const entry = sectionCounts.get(row.section_id) ?? {
      available: 0,
      held: 0,
      booked: 0,
      blocked: 0,
      total: 0,
    };
    entry.total++;
    entry[row.effective_status]++;
    sectionCounts.set(row.section_id, entry);
  }

  return {
    stadium: {
      id: stadium.id,
      name: stadium.name,
      slug: stadium.slug,
      sportSurface: stadium.sport_surface,
      svgConfig: stadium.svg_config,
    },
    eventId: params.eventId ?? null,
    sections: sectionsRes.rows.map((sec) => {
      const counts = sectionCounts.get(sec.id) ?? {
        available: 0,
        held: 0,
        booked: 0,
        blocked: 0,
        total: 0,
      };
      return {
        id: sec.id,
        name: sec.name,
        code: sec.code,
        stand: sec.stand,
        tier: sec.tier,
        basePrice: Number((Number(sec.base_price) * priceMultiplier).toFixed(2)),
        colorHex: sec.color_hex,
        rowsCount: sec.rows_count,
        seatsPerRow: sec.seats_per_row,
        layoutMeta: sec.layout_meta,
        counts,
      };
    }),
    seats: seatsRes.rows.map((r) => ({
      id: r.id,
      sectionId: r.section_id,
      sectionCode: r.section_code,
      sectionName: r.section_name,
      stand: r.stand,
      tier: r.tier,
      colorHex: r.color_hex,
      rowLabel: r.row_label,
      seatNumber: r.seat_number,
      seatCode: r.seat_code,
      isAccessible: r.is_accessible,
      posX: Number(r.pos_x),
      posY: Number(r.pos_y),
      price: Number(r.price),
      status: r.effective_status,
      heldByMe: Boolean(r.held_by_me),
      holdId: r.hold_id,
      holdExpiresAt: r.hold_expires_at ? r.hold_expires_at.toISOString() : null,
    })),
  };
}

export async function createStadium(
  input: {
    name: string;
    city: string;
    country: string;
    address: string;
    sportSurface: 'football_pitch' | 'cricket_oval' | 'arena_court' | 'tennis_court';
    capacity: number;
    description: string;
    imageUrl?: string;
    priceScale: number;
  },
  actorUserId: string
) {
  const createdId = await withTransaction(async (client) => {
    const slug = `${slugify(input.name)}-${Date.now().toString(36).slice(-4)}`;
    const defaultImg =
      input.sportSurface === 'cricket_oval'
        ? '/images/cricket-oval.jpg'
        : input.sportSurface === 'arena_court'
          ? '/images/arena-court.jpg'
          : input.sportSurface === 'tennis_court'
            ? '/images/tennis-arena.jpg'
            : '/images/hero-stadium.jpg';

    const stadiumRes = await client.query<{ id: string }>(
      `INSERT INTO stadiums (
         name, slug, city, country, address, sport_surface, capacity, description, image_url, svg_config
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
       RETURNING id`,
      [
        input.name,
        slug,
        input.city,
        input.country,
        input.address,
        input.sportSurface,
        input.capacity,
        input.description,
        input.imageUrl || defaultImg,
        JSON.stringify({ viewBoxWidth: 1000, viewBoxHeight: 760, surface: input.sportSurface }),
      ]
    );
    const stadiumId = stadiumRes.rows[0].id;

    const blueprints = createDefaultSectionBlueprints(input.priceScale);
    for (const bp of blueprints) {
      const secRes = await client.query<{ id: string }>(
        `INSERT INTO stadium_sections (
           stadium_id, name, code, stand, tier, base_price, color_hex, rows_count, seats_per_row, layout_meta
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
         RETURNING id`,
        [
          stadiumId,
          bp.name,
          bp.code,
          bp.stand,
          bp.tier,
          bp.basePrice,
          bp.colorHex,
          bp.rowsCount,
          bp.seatsPerRow,
          JSON.stringify(bp.layoutMeta),
        ]
      );
      const sectionId = secRes.rows[0].id;
      const seats = generateSeatsForSection(bp);
      for (const seat of seats) {
        await client.query(
          `INSERT INTO seats (
             stadium_id, section_id, row_label, seat_number, seat_code, is_accessible, is_active, pos_x, pos_y
           ) VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $8)`,
          [
            stadiumId,
            sectionId,
            seat.rowLabel,
            seat.seatNumber,
            seat.seatCode,
            seat.isAccessible,
            seat.posX,
            seat.posY,
          ]
        );
      }
    }

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'STADIUM_CREATED', 'stadium', $2, $3::jsonb)`,
      [actorUserId, stadiumId, JSON.stringify({ name: input.name })]
    );

    return stadiumId;
  });

  return getStadiumById(createdId);
}

export async function updateStadium(
  stadiumId: string,
  input: Partial<{
    name: string;
    city: string;
    country: string;
    address: string;
    sportSurface: string;
    capacity: number;
    description: string;
    imageUrl: string;
  }>,
  actorUserId: string
) {
  const res = await query<{ id: string }>(
    `UPDATE stadiums
     SET
       name = COALESCE($2, name),
       city = COALESCE($3, city),
       country = COALESCE($4, country),
       address = COALESCE($5, address),
       sport_surface = COALESCE($6, sport_surface),
       capacity = COALESCE($7, capacity),
       description = COALESCE($8, description),
       image_url = COALESCE($9, image_url)
     WHERE id = $1
     RETURNING id`,
    [
      stadiumId,
      input.name ?? null,
      input.city ?? null,
      input.country ?? null,
      input.address ?? null,
      input.sportSurface ?? null,
      input.capacity ?? null,
      input.description ?? null,
      input.imageUrl ?? null,
    ]
  );

  if (!res.rows[0]) {
    throw new NotFoundError('Stadium not found');
  }

  await query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
     VALUES ($1, 'STADIUM_UPDATED', 'stadium', $2, $3::jsonb)`,
    [actorUserId, stadiumId, JSON.stringify(input)]
  );

  return getStadiumById(stadiumId);
}
