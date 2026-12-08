import bcrypt from 'bcrypt';
import { PoolClient } from 'pg';
import { env } from '../src/config/env';
import { closePool, withTransaction } from '../src/database/pool';
import { runMigrations } from '../src/database/migrate';
import {
  createDefaultSectionBlueprints,
  generateSeatsForSection,
  SeatTier,
} from '../src/utils/seatGeometry';
import { generateBookingRef } from '../src/utils/bookingRef';
import { signQrPayload } from '../src/utils/qrPayload';

interface SeedStadiumSpec {
  name: string;
  slug: string;
  city: string;
  country: string;
  address: string;
  sportSurface: 'football_pitch' | 'cricket_oval' | 'arena_court' | 'tennis_court';
  capacity: number;
  description: string;
  imageUrl: string;
  priceScale: number;
}

const STADIUMS: SeedStadiumSpec[] = [
  {
    name: 'M. Chinnaswamy Stadium',
    slug: 'm-chinnaswamy-stadium-bengaluru',
    city: 'Bengaluru',
    country: 'India',
    address: 'Mahatma Gandhi Road, Cubbon Park, Bengaluru 560001',
    sportSurface: 'cricket_oval',
    capacity: 40000,
    description:
      'High-altitude electric cricket fortress in the heart of Bengaluru, famed for intimate boundary proximity, solar-powered roof canopies, and deafening night-match acoustics.',
    imageUrl: '/images/cricket-oval.jpg',
    priceScale: 1.0,
  },
  {
    name: 'Narendra Modi Stadium',
    slug: 'narendra-modi-stadium-ahmedabad',
    city: 'Ahmedabad',
    country: 'India',
    address: 'Motera Stadium Road, Sabarmati, Ahmedabad 380005',
    sportSurface: 'cricket_oval',
    capacity: 132000,
    description:
      'World’s largest cricket coliseum featuring column-free 360-degree sightlines, LED perimeter bowl lighting, and twin cantilevered upper hospitality tiers.',
    imageUrl: '/images/cricket-oval.jpg',
    priceScale: 1.15,
  },
  {
    name: 'Wankhede Stadium',
    slug: 'wankhede-stadium-mumbai',
    city: 'Mumbai',
    country: 'India',
    address: 'D Road, Churchgate, Marine Drive, Mumbai 400020',
    sportSurface: 'cricket_oval',
    capacity: 33108,
    description:
      'Iconic sea-breeze stadium overlooking Marine Drive, engineered for marquee international showdowns and high-voltage coastal T20 rivalries.',
    imageUrl: '/images/tennis-arena.jpg',
    priceScale: 1.1,
  },
  {
    name: 'Eden Gardens',
    slug: 'eden-gardens-kolkata',
    city: 'Kolkata',
    country: 'India',
    address: 'Maidan, BBD Bagh, Kolkata 700021',
    sportSurface: 'cricket_oval',
    capacity: 68000,
    description:
      'Historic grand amphitheatre of Indian cricket with tiered club pavilions, sweeping floodlight towers, and iconic tournament finals heritage.',
    imageUrl: '/images/arena-court.jpg',
    priceScale: 0.95,
  },
  {
    name: 'Sree Kanteerava Stadium',
    slug: 'sree-kanteerava-stadium-bengaluru',
    city: 'Bengaluru',
    country: 'India',
    address: 'Kasturba Road, Sampangi Rama Nagar, Bengaluru 560001',
    sportSurface: 'football_pitch',
    capacity: 24000,
    description:
      'Premier Indian Super League football fortress featuring steep West Block supporter stands, floodlit turf pitch, and roaring matchday atmosphere.',
    imageUrl: '/images/hero-stadium.jpg',
    priceScale: 0.85,
  },
];

function addDays(base: Date, days: number, hour = 19, minute = 30): Date {
  const dt = new Date(base);
  dt.setDate(dt.getDate() + days);
  dt.setHours(hour, minute, 0, 0);
  return dt;
}

async function seedBookingForUser(
  client: PoolClient,
  params: {
    userId: string;
    attendeeName: string;
    attendeeEmail: string;
    eventId: string;
    seatIds: string[];
    status: 'confirmed' | 'cancelled';
    daysAgo: number;
    cancellationReason?: string;
  }
): Promise<void> {
  if (params.seatIds.length === 0) return;

  const seatsRes = await client.query<{
    seat_id: string;
    price: string;
    seat_code: string;
    section_name: string;
    tier: SeatTier;
  }>(
    `SELECT es.seat_id, es.price, s.seat_code, sec.name AS section_name, sec.tier
     FROM event_seats es
     JOIN seats s ON s.id = es.seat_id
     JOIN stadium_sections sec ON sec.id = s.section_id
     WHERE es.event_id = $1 AND es.seat_id = ANY($2::uuid[])
       AND es.status = 'available'
     ORDER BY es.seat_id ASC
     FOR UPDATE`,
    [params.eventId, params.seatIds]
  );

  if (seatsRes.rows.length === 0) return;

  const subtotal = Number(
    seatsRes.rows.reduce((sum, r) => sum + Number(r.price), 0).toFixed(2)
  );
  const serviceFee = Number((subtotal * env.serviceFeeRate).toFixed(2));
  const total = Number((subtotal + serviceFee).toFixed(2));
  const bookingRef = generateBookingRef();
  const createdAt = new Date(Date.now() - params.daysAgo * 86400_000);
  const qrSignature = signQrPayload({
    bookingRef,
    eventId: params.eventId,
    seats: seatsRes.rows.map((r) => r.seat_code),
    issuedAt: createdAt.toISOString(),
  });

  const bookingRes = await client.query<{ id: string }>(
    `INSERT INTO bookings (
       booking_ref, user_id, event_id, status, payment_status,
       payment_method_label, subtotal_amount, service_fee, total_amount,
       attendee_name, attendee_email, qr_signature, cancelled_at, cancellation_reason,
       created_at, updated_at
     ) VALUES (
       $1, $2, $3, $4, $5,
       'Simulated Card •••• 4242', $6, $7, $8,
       $9, $10, $11, $12, $13,
       $14, $14
     )
     RETURNING id`,
    [
      bookingRef,
      params.userId,
      params.eventId,
      params.status,
      params.status === 'cancelled' ? 'refunded' : 'simulated_paid',
      subtotal,
      serviceFee,
      total,
      params.attendeeName,
      params.attendeeEmail,
      qrSignature,
      params.status === 'cancelled' ? new Date(createdAt.getTime() + 3600_000) : null,
      params.cancellationReason || null,
      createdAt,
    ]
  );

  const bookingId = bookingRes.rows[0].id;
  const seatStatus = params.status === 'cancelled' ? 'cancelled' : 'active';

  for (const seat of seatsRes.rows) {
    await client.query(
      `INSERT INTO booking_seats (
         booking_id, event_id, seat_id, section_name, seat_code, tier, unit_price, status, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        bookingId,
        params.eventId,
        seat.seat_id,
        seat.section_name,
        seat.seat_code,
        seat.tier,
        Number(seat.price),
        seatStatus,
        createdAt,
      ]
    );

    if (params.status === 'confirmed') {
      await client.query(
        `UPDATE event_seats
         SET status = 'booked', booked_by_user_id = $3, booking_id = $4, version = version + 1
         WHERE event_id = $1 AND seat_id = $2`,
        [params.eventId, seat.seat_id, params.userId, bookingId]
      );
    }
  }
}

export async function seedDatabase(options: { reset?: boolean } = {}): Promise<void> {
  if (env.nodeEnv === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error(
      'Refusing to seed development demo accounts in production without ALLOW_DEMO_SEED=true'
    );
  }

  await runMigrations();

  const shouldReset = options.reset ?? true;

  await withTransaction(async (client) => {
    if (shouldReset) {
      await client.query(`
        TRUNCATE TABLE
          audit_logs,
          booking_seats,
          bookings,
          seat_hold_items,
          seat_holds,
          event_seats,
          events,
          seats,
          stadium_sections,
          stadiums,
          users
        RESTART IDENTITY CASCADE
      `);
    }

    // 1. Seed Users (Demo Admin + Demo Customers)
    const adminHash = await bcrypt.hash('Admin@123', env.bcryptRounds);
    const customerHash = await bcrypt.hash('User@123', env.bcryptRounds);

    const adminRes = await client.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, 'admin', '+91 98200 10001')
       RETURNING id`,
      ['Vikram Rathore', 'admin@stadiumx.demo', adminHash]
    );
    const adminId = adminRes.rows[0].id;

    const demoUserRes = await client.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, 'customer', '+91 98450 22190')
       RETURNING id`,
      ['Aarav Mehta', 'user@stadiumx.demo', customerHash]
    );
    const demoUserId = demoUserRes.rows[0].id;

    const priyaRes = await client.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, 'customer', '+91 98201 44210')
       RETURNING id`,
      ['Priya Nair', 'priya@stadiumx.demo', customerHash]
    );
    const priyaId = priyaRes.rows[0].id;

    const rohanRes = await client.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, 'customer', '+91 97112 88340')
       RETURNING id`,
      ['Rohan Kulkarni', 'rohan@stadiumx.demo', customerHash]
    );
    const rohanId = rohanRes.rows[0].id;

    const ananyaRes = await client.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, 'customer', '+91 99004 51209')
       RETURNING id`,
      ['Ananya Sen', 'ananya@stadiumx.demo', customerHash]
    );
    const ananyaId = ananyaRes.rows[0].id;

    // 2. Seed Stadiums, Sections & Mapped Seats
    const stadiumIdBySlug = new Map<string, string>();

    for (const spec of STADIUMS) {
      const stadiumRes = await client.query<{ id: string }>(
        `INSERT INTO stadiums (name, slug, city, country, address, sport_surface, capacity, description, image_url, svg_config)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
         RETURNING id`,
        [
          spec.name,
          spec.slug,
          spec.city,
          spec.country,
          spec.address,
          spec.sportSurface,
          spec.capacity,
          spec.description,
          spec.imageUrl,
          JSON.stringify({ viewBoxWidth: 1000, viewBoxHeight: 760, surface: spec.sportSurface }),
        ]
      );

      const stadiumId = stadiumRes.rows[0].id;
      stadiumIdBySlug.set(spec.slug, stadiumId);

      const blueprints = createDefaultSectionBlueprints(spec.priceScale);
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
        const generatedSeats = generateSeatsForSection(bp);

        for (const seat of generatedSeats) {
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
    }

    // 3. Seed Sporting Events (Upcoming + Past Completed History)
    const now = new Date();
    const eventsSpec = [
      {
        stadiumSlug: 'm-chinnaswamy-stadium-bengaluru',
        title: 'Royal Challengers Bengaluru vs Mumbai Indians',
        slug: 'rcb-vs-mumbai-indians',
        sportType: 'Cricket',
        tournament: 'Premier T20 League • Match 18',
        homeTeam: 'Royal Challengers Bengaluru',
        awayTeam: 'Mumbai Indians',
        homeCode: 'RCB',
        awayCode: 'MI',
        eventDate: addDays(now, 5, 19, 30),
        doorsOpenOffsetHours: 2.5,
        priceMultiplier: 1.2,
        status: 'selling_fast',
        isFeatured: true,
        bannerImage: '/images/cricket-oval.jpg',
        description:
          'Electric prime-time T20 blockbuster under Bengaluru floodlights as Royal Challengers Bengaluru take on five-time champions Mumbai Indians.',
      },
      {
        stadiumSlug: 'narendra-modi-stadium-ahmedabad',
        title: 'India vs Australia – International Match',
        slug: 'india-vs-australia-international-match',
        sportType: 'Cricket',
        tournament: 'Champions ODI Trophy • Finale',
        homeTeam: 'India',
        awayTeam: 'Australia',
        homeCode: 'IND',
        awayCode: 'AUS',
        eventDate: addDays(now, 9, 14, 0),
        doorsOpenOffsetHours: 2.5,
        priceMultiplier: 1.35,
        status: 'selling_fast',
        isFeatured: true,
        bannerImage: '/images/cricket-oval.jpg',
        description:
          'Over 130,000 spectators converge at Narendra Modi Stadium as Team India clashes with Australia in the marquee One-Day International decider.',
      },
      {
        stadiumSlug: 'wankhede-stadium-mumbai',
        title: 'Mumbai Indians vs Chennai Super Kings',
        slug: 'mumbai-indians-vs-chennai-super-kings',
        sportType: 'Cricket',
        tournament: 'Premier T20 League • El Clasico',
        homeTeam: 'Mumbai Indians',
        awayTeam: 'Chennai Super Kings',
        homeCode: 'MI',
        awayCode: 'CSK',
        eventDate: addDays(now, 13, 19, 30),
        doorsOpenOffsetHours: 2,
        priceMultiplier: 1.3,
        status: 'selling_fast',
        isFeatured: true,
        bannerImage: '/images/tennis-arena.jpg',
        description:
          'Cricket’s fiercest franchise rivalry returns to Wankhede Stadium under coastal twilight skies with full VIP pavilion hospitality.',
      },
      {
        stadiumSlug: 'eden-gardens-kolkata',
        title: 'Kolkata Knight Riders vs Rajasthan Royals',
        slug: 'kolkata-knight-riders-vs-rajasthan-royals',
        sportType: 'Cricket',
        tournament: 'Premier T20 League • Match 31',
        homeTeam: 'Kolkata Knight Riders',
        awayTeam: 'Rajasthan Royals',
        homeCode: 'KKR',
        awayCode: 'RR',
        eventDate: addDays(now, 17, 19, 30),
        doorsOpenOffsetHours: 2,
        priceMultiplier: 1.05,
        status: 'scheduled',
        isFeatured: false,
        bannerImage: '/images/arena-court.jpg',
        description:
          'Spin wizardry meets explosive top-order batting beneath the iconic Eden Gardens floodlights in Kolkata.',
      },
      {
        stadiumSlug: 'wankhede-stadium-mumbai',
        title: 'India vs England – T20 Match',
        slug: 'india-vs-england-t20-match',
        sportType: 'Cricket',
        tournament: 'Bilateral T20I Series • 3rd T20I',
        homeTeam: 'India',
        awayTeam: 'England',
        homeCode: 'IND',
        awayCode: 'ENG',
        eventDate: addDays(now, 21, 19, 0),
        doorsOpenOffsetHours: 2,
        priceMultiplier: 1.15,
        status: 'scheduled',
        isFeatured: false,
        bannerImage: '/images/cricket-oval.jpg',
        description:
          'High-octane twenty-over international battle featuring rapid powerplay striking at historic Wankhede Stadium.',
      },
      {
        stadiumSlug: 'sree-kanteerava-stadium-bengaluru',
        title: 'Bengaluru FC vs Kerala Blasters',
        slug: 'bengaluru-fc-vs-kerala-blasters',
        sportType: 'Football',
        tournament: 'Indian Super League • Southern Derby',
        homeTeam: 'Bengaluru FC',
        awayTeam: 'Kerala Blasters',
        homeCode: 'BFC',
        awayCode: 'KBFC',
        eventDate: addDays(now, 25, 19, 30),
        doorsOpenOffsetHours: 2,
        priceMultiplier: 0.95,
        status: 'scheduled',
        isFeatured: true,
        bannerImage: '/images/hero-stadium.jpg',
        description:
          'Passionate southern football derby at Sree Kanteerava Stadium with roaring West Block atmosphere and pitch-side suites.',
      },
      {
        stadiumSlug: 'narendra-modi-stadium-ahmedabad',
        title: 'India vs South Africa – Test Day 1',
        slug: 'india-vs-south-africa-test-day-1',
        sportType: 'Cricket',
        tournament: 'Freedom Test Trophy • Opening Day',
        homeTeam: 'India',
        awayTeam: 'South Africa',
        homeCode: 'IND',
        awayCode: 'SA',
        eventDate: addDays(now, 31, 9, 30),
        doorsOpenOffsetHours: 1.5,
        priceMultiplier: 0.9,
        status: 'scheduled',
        isFeatured: false,
        bannerImage: '/images/cricket-oval.jpg',
        description:
          'Classic five-day red-ball test cricket opening session in Ahmedabad across all four stands.',
      },
      {
        stadiumSlug: 'm-chinnaswamy-stadium-bengaluru',
        title: 'India vs New Zealand – Champions Night',
        slug: 'india-vs-new-zealand-champions-night',
        sportType: 'Cricket',
        tournament: 'International T20 Trophy • Completed',
        homeTeam: 'India',
        awayTeam: 'New Zealand',
        homeCode: 'IND',
        awayCode: 'NZ',
        eventDate: addDays(now, -10, 19, 30),
        doorsOpenOffsetHours: 2,
        priceMultiplier: 1.1,
        status: 'completed',
        isFeatured: false,
        bannerImage: '/images/cricket-oval.jpg',
        description:
          'Completed international night fixture archived for match history and attendance analytics.',
      },
      {
        stadiumSlug: 'sree-kanteerava-stadium-bengaluru',
        title: 'Bengaluru FC vs Mohun Bagan SG',
        slug: 'bengaluru-fc-vs-mohun-bagan-sg',
        sportType: 'Football',
        tournament: 'Super Cup • Semifinal (Completed)',
        homeTeam: 'Bengaluru FC',
        awayTeam: 'Mohun Bagan SG',
        homeCode: 'BFC',
        awayCode: 'MBSG',
        eventDate: addDays(now, -18, 19, 30),
        doorsOpenOffsetHours: 2,
        priceMultiplier: 1.0,
        status: 'completed',
        isFeatured: false,
        bannerImage: '/images/hero-stadium.jpg',
        description:
          'Completed semifinal thriller archived for historical revenue and seat-tier analytics.',
      },
    ];

    const eventIds: string[] = [];
    for (const ev of eventsSpec) {
      const stadiumId = stadiumIdBySlug.get(ev.stadiumSlug)!;
      const doorsOpenAt = new Date(
        ev.eventDate.getTime() - ev.doorsOpenOffsetHours * 3600_000
      );

      const evRes = await client.query<{ id: string }>(
        `INSERT INTO events (
           stadium_id, title, slug, sport_type, tournament,
           home_team, away_team, home_code, away_code,
           event_date, doors_open_at, price_multiplier, status,
           is_featured, banner_image, description
         ) VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, $9,
           $10, $11, $12, $13,
           $14, $15, $16
         )
         RETURNING id`,
        [
          stadiumId,
          ev.title,
          ev.slug,
          ev.sportType,
          ev.tournament,
          ev.homeTeam,
          ev.awayTeam,
          ev.homeCode,
          ev.awayCode,
          ev.eventDate,
          doorsOpenAt,
          ev.priceMultiplier,
          ev.status,
          ev.isFeatured,
          ev.bannerImage,
          ev.description,
        ]
      );

      const eventId = evRes.rows[0].id;
      eventIds.push(eventId);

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
        [eventId, ev.priceMultiplier, stadiumId]
      );
    }

    // 4. Mark camera-rig / broadcast buffer seats as blocked in flagship Event 0
    await client.query(
      `UPDATE event_seats
       SET status = 'blocked'
       WHERE event_id = $1
         AND seat_id IN (
           SELECT id FROM seats
           WHERE stadium_id = (SELECT stadium_id FROM events WHERE id = $1)
             AND seat_code IN ('N-PRM-A8', 'N-PRM-A9', 'S-ECO-D9', 'S-ECO-D10')
         )`,
      [eventIds[0]]
    );

    const pickSeatsByTier = async (
      eventId: string,
      tier: SeatTier,
      offset: number,
      limit: number
    ): Promise<string[]> => {
      const res = await client.query<{ seat_id: string }>(
        `SELECT es.seat_id
         FROM event_seats es
         JOIN seats s ON s.id = es.seat_id
         JOIN stadium_sections sec ON sec.id = s.section_id
         WHERE es.event_id = $1 AND es.status = 'available' AND sec.tier = $2
         ORDER BY s.seat_code ASC
         OFFSET $3 LIMIT $4`,
        [eventId, tier, offset, limit]
      );
      return res.rows.map((r) => r.seat_id);
    };

    // 5. Demo Customer (`user@stadiumx.demo`) Multi-Scenario Bookings
    // Upcoming multi-seat VIP booking on RCB vs MI
    await seedBookingForUser(client, {
      userId: demoUserId,
      attendeeName: 'Aarav Mehta',
      attendeeEmail: 'user@stadiumx.demo',
      eventId: eventIds[0],
      seatIds: await pickSeatsByTier(eventIds[0], 'vip', 2, 2),
      status: 'confirmed',
      daysAgo: 2,
    });

    // Upcoming single-seat Premium booking on India vs Australia
    await seedBookingForUser(client, {
      userId: demoUserId,
      attendeeName: 'Aarav Mehta',
      attendeeEmail: 'user@stadiumx.demo',
      eventId: eventIds[1],
      seatIds: await pickSeatsByTier(eventIds[1], 'premium', 4, 1),
      status: 'confirmed',
      daysAgo: 1,
    });

    // Completed past booking for booking history
    await seedBookingForUser(client, {
      userId: demoUserId,
      attendeeName: 'Aarav Mehta',
      attendeeEmail: 'user@stadiumx.demo',
      eventId: eventIds[7],
      seatIds: await pickSeatsByTier(eventIds[7], 'standard', 0, 2),
      status: 'confirmed',
      daysAgo: 12,
    });

    // Cancelled booking scenario (seats stay available!)
    await seedBookingForUser(client, {
      userId: demoUserId,
      attendeeName: 'Aarav Mehta',
      attendeeEmail: 'user@stadiumx.demo',
      eventId: eventIds[2],
      seatIds: await pickSeatsByTier(eventIds[2], 'economy', 6, 2),
      status: 'cancelled',
      daysAgo: 3,
      cancellationReason: 'Travel schedule updated — full simulated refund',
    });

    // 6. Additional Customer Bookings across All Tiers & Days for Analytics Trends
    const extraCustomers = [
      { id: priyaId, name: 'Priya Nair', email: 'priya@stadiumx.demo' },
      { id: rohanId, name: 'Rohan Kulkarni', email: 'rohan@stadiumx.demo' },
      { id: ananyaId, name: 'Ananya Sen', email: 'ananya@stadiumx.demo' },
    ];

    const distributionPlan: Array<{
      evIdx: number;
      tier: SeatTier;
      count: number;
      daysAgo: number;
      status?: 'confirmed' | 'cancelled';
    }> = [
      { evIdx: 0, tier: 'vip', count: 6, daysAgo: 6 },
      { evIdx: 0, tier: 'premium', count: 10, daysAgo: 5 },
      { evIdx: 0, tier: 'standard', count: 14, daysAgo: 3 },
      { evIdx: 0, tier: 'economy', count: 18, daysAgo: 1 },
      { evIdx: 1, tier: 'vip', count: 8, daysAgo: 7 },
      { evIdx: 1, tier: 'premium', count: 12, daysAgo: 4 },
      { evIdx: 1, tier: 'standard', count: 10, daysAgo: 2 },
      { evIdx: 1, tier: 'economy', count: 16, daysAgo: 0 },
      { evIdx: 2, tier: 'vip', count: 4, daysAgo: 5 },
      { evIdx: 2, tier: 'premium', count: 8, daysAgo: 3 },
      { evIdx: 2, tier: 'standard', count: 12, daysAgo: 1 },
      { evIdx: 3, tier: 'premium', count: 6, daysAgo: 4 },
      { evIdx: 3, tier: 'economy', count: 12, daysAgo: 2 },
      { evIdx: 4, tier: 'standard', count: 8, daysAgo: 1 },
      { evIdx: 5, tier: 'vip', count: 4, daysAgo: 6 },
      { evIdx: 5, tier: 'standard', count: 10, daysAgo: 2 },
      { evIdx: 5, tier: 'economy', count: 14, daysAgo: 0 },
      { evIdx: 6, tier: 'economy', count: 6, daysAgo: 3 },
      { evIdx: 7, tier: 'vip', count: 10, daysAgo: 13 },
      { evIdx: 7, tier: 'premium', count: 16, daysAgo: 11 },
      { evIdx: 8, tier: 'standard', count: 14, daysAgo: 19 },
      { evIdx: 8, tier: 'economy', count: 18, daysAgo: 18 },
      { evIdx: 3, tier: 'standard', count: 2, daysAgo: 4, status: 'cancelled' },
      { evIdx: 5, tier: 'premium', count: 1, daysAgo: 1, status: 'cancelled' },
    ];

    for (let i = 0; i < distributionPlan.length; i++) {
      const plan = distributionPlan[i];
      const cust = extraCustomers[i % extraCustomers.length];
      const seats = await pickSeatsByTier(eventIds[plan.evIdx], plan.tier, 0, plan.count);
      await seedBookingForUser(client, {
        userId: cust.id,
        attendeeName: cust.name,
        attendeeEmail: cust.email,
        eventId: eventIds[plan.evIdx],
        seatIds: seats,
        status: plan.status ?? 'confirmed',
        daysAgo: plan.daysAgo,
        cancellationReason:
          plan.status === 'cancelled' ? 'Demo cancelled ticket record' : undefined,
      });
    }

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, metadata)
       VALUES ($1, 'DATABASE_SEEDED', 'system', $2::jsonb)`,
      [
        adminId,
        JSON.stringify({
          stadiums: STADIUMS.length,
          events: eventsSpec.length,
          demoAdmin: 'admin@stadiumx.demo',
          demoUser: 'user@stadiumx.demo',
        }),
      ]
    );
  });
}

if (require.main === module) {
  seedDatabase({ reset: true })
    .then(async () => {
      console.log('[Seed] StadiumX live demo database seeded successfully.');
      await closePool();
    })
    .catch(async (err) => {
      console.error('[Seed] Seeding failed:', err);
      await closePool();
      process.exit(1);
    });
}
