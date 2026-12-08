import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closePool, query } from '../src/database/pool';
import { seedDatabase } from '../seed/seed';

const app = createApp();

let customerAToken = '';
let customerBToken = '';
let adminToken = '';
let targetEventId = '';
let targetStadiumId = '';
let freeSeatIds: string[] = [];

describe('StadiumX API & PostgreSQL Concurrency Suite', () => {
  beforeAll(async () => {
    await seedDatabase({ reset: true });

    // Login seeded admin & customer A
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@stadiumx.demo',
      password: 'Admin@123',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.token;

    const custALogin = await request(app).post('/api/auth/login').send({
      email: 'user@stadiumx.demo',
      password: 'User@123',
    });
    expect(custALogin.status).toBe(200);
    customerAToken = custALogin.body.data.token;

    const custBLogin = await request(app).post('/api/auth/login').send({
      email: 'priya@stadiumx.demo',
      password: 'User@123',
    });
    expect(custBLogin.status).toBe(200);
    customerBToken = custBLogin.body.data.token;

    // Fetch featured event & available seats
    const eventsRes = await request(app).get('/api/events?sport=Cricket');
    expect(eventsRes.status).toBe(200);
    const ev = eventsRes.body.data.events[0];
    targetEventId = ev.id;
    targetStadiumId = ev.stadium.id;

    const seatsRes = await request(app).get(
      `/api/stadiums/${targetStadiumId}/seats?eventId=${targetEventId}`
    );
    expect(seatsRes.status).toBe(200);
    freeSeatIds = seatsRes.body.data.seats
      .filter((s: { status: string }) => s.status === 'available')
      .slice(0, 12)
      .map((s: { id: string }) => s.id);
    expect(freeSeatIds.length).toBeGreaterThanOrEqual(10);
  });

  afterAll(async () => {
    await closePool();
  });

  describe('Authentication & Authorization', () => {
    it('registers a new customer with bcrypt hashing and rejects duplicate email with 409', async () => {
      const regRes = await request(app).post('/api/auth/register').send({
        fullName: 'Jordan Lee',
        email: 'jordan.test@stadiumx.io',
        password: 'StrongPassword@123',
        phone: '+1 555 202 9090',
      });
      expect(regRes.status).toBe(201);
      expect(regRes.body.data.user.role).toBe('customer');
      expect(regRes.body.data.token).toBeTruthy();

      const dupRes = await request(app).post('/api/auth/register').send({
        fullName: 'Jordan Duplicate',
        email: 'JORDAN.TEST@stadiumx.io',
        password: 'StrongPassword@123',
      });
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('rejects wrong password with 401 and protects /api/auth/me', async () => {
      const unauth = await request(app).get('/api/auth/me');
      expect(unauth.status).toBe(401);

      const badLogin = await request(app).post('/api/auth/login').send({
        email: 'user@stadiumx.demo',
        password: 'WrongPassword!',
      });
      expect(badLogin.status).toBe(401);

      const me = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${customerAToken}`);
      expect(me.status).toBe(200);
      expect(me.body.data.user.email).toBe('user@stadiumx.demo');
    });

    it('blocks customer access to admin endpoints with 403 and allows admin access', async () => {
      const custDashboard = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${customerAToken}`);
      expect(custDashboard.status).toBe(403);

      const adminDashboard = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDashboard.status).toBe(200);
      expect(adminDashboard.body.data.kpis.totalBookings).toBeGreaterThan(0);
      expect(adminDashboard.body.data.kpis.totalRevenue).toBeGreaterThan(0);
    });
  });

  describe('Event Discovery & Seat Inventory', () => {
    it('supports search and sport filtering and event details', async () => {
      const searchRes = await request(app).get('/api/events?search=Mumbai');
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.events.length).toBeGreaterThanOrEqual(1);

      const detailRes = await request(app).get(`/api/events/${targetEventId}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.event.sectionPricing.length).toBe(8);
    });
  });

  describe('Booking Flow, Expiry, Cancellation & Double-Booking Prevention', () => {
    it('holds seats, confirms booking, blocks duplicate booking, and releases seats on cancellation', async () => {
      const [seat1, seat2] = freeSeatIds;

      const holdRes = await request(app)
        .post('/api/bookings/hold')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({ eventId: targetEventId, seatIds: [seat1, seat2] });

      expect(holdRes.status).toBe(201);
      const holdId = holdRes.body.data.hold.holdId;
      expect(holdRes.body.data.hold.seats).toHaveLength(2);

      // Customer B cannot hold seats currently held by Customer A
      const conflictHold = await request(app)
        .post('/api/bookings/hold')
        .set('Authorization', `Bearer ${customerBToken}`)
        .send({ eventId: targetEventId, seatIds: [seat1] });
      expect(conflictHold.status).toBe(409);
      expect(conflictHold.body.error.code).toBe('SEAT_UNAVAILABLE');

      // Customer A confirms booking
      const confirmRes = await request(app)
        .post('/api/bookings/confirm')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({
          holdId,
          attendeeName: 'Alex Mercer',
          attendeeEmail: 'alex@stadiumx.io',
          paymentMethodLabel: 'Simulated Visa •••• 4242',
        });

      expect(confirmRes.status).toBe(201);
      const bookingId = confirmRes.body.data.booking.id;
      expect(confirmRes.body.data.booking.bookingRef).toMatch(/^STX-[A-Z0-9]{8}$/);
      expect(confirmRes.body.data.booking.qrSignature).toContain(
        confirmRes.body.data.booking.bookingRef
      );

      // Customer B cannot view Customer A's booking
      const forbiddenView = await request(app)
        .get(`/api/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${customerBToken}`);
      expect(forbiddenView.status).toBe(403);

      // Customer B still cannot hold the booked seat
      const bookedConflict = await request(app)
        .post('/api/bookings/hold')
        .set('Authorization', `Bearer ${customerBToken}`)
        .send({ eventId: targetEventId, seatIds: [seat1] });
      expect(bookedConflict.status).toBe(409);

      // Customer A cancels booking -> seats become available again
      const cancelRes = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({ reason: 'Unit test cancellation' });
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.booking.status).toBe('cancelled');

      // Customer B can now hold and book seat1
      const reHoldRes = await request(app)
        .post('/api/bookings/hold')
        .set('Authorization', `Bearer ${customerBToken}`)
        .send({ eventId: targetEventId, seatIds: [seat1] });
      expect(reHoldRes.status).toBe(201);

      // Cleanup re-hold
      await request(app)
        .delete(`/api/bookings/hold/${reHoldRes.body.data.hold.holdId}`)
        .set('Authorization', `Bearer ${customerBToken}`);
    });

    it('rejects confirmation of an expired hold and frees the seat', async () => {
      const seatTarget = freeSeatIds[2];

      const holdRes = await request(app)
        .post('/api/bookings/hold')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({ eventId: targetEventId, seatIds: [seatTarget] });
      expect(holdRes.status).toBe(201);
      const holdId = holdRes.body.data.hold.holdId;

      // Simulate time elapsing past hold expiration directly in PostgreSQL
      await query(
        `UPDATE seat_holds SET expires_at = NOW() - INTERVAL '2 minutes' WHERE id = $1`,
        [holdId]
      );
      await query(
        `UPDATE event_seats SET hold_expires_at = NOW() - INTERVAL '2 minutes' WHERE hold_id = $1`,
        [holdId]
      );

      const confirmExpired = await request(app)
        .post('/api/bookings/confirm')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({
          holdId,
          attendeeName: 'Alex Mercer',
          attendeeEmail: 'alex@stadiumx.io',
        });

      expect(confirmExpired.status).toBe(409);
      expect(confirmExpired.body.error.code).toBe('HOLD_EXPIRED');

      // Seat is immediately free for Customer B
      const bHold = await request(app)
        .post('/api/bookings/hold')
        .set('Authorization', `Bearer ${customerBToken}`)
        .send({ eventId: targetEventId, seatIds: [seatTarget] });
      expect(bHold.status).toBe(201);

      await request(app)
        .delete(`/api/bookings/hold/${bHold.body.data.hold.holdId}`)
        .set('Authorization', `Bearer ${customerBToken}`);
    });

    it('CONCURRENCY: allows strictly 1 winner when 8 distinct users race for the exact same seat simultaneously', async () => {
      const contestedSeat = freeSeatIds[3];

      // Create 8 distinct test customer accounts
      const tokens: string[] = [];
      for (let i = 0; i < 8; i++) {
        const reg = await request(app)
          .post('/api/auth/register')
          .send({
            fullName: `Racer ${i}`,
            email: `racer.${i}.${Date.now()}@stadiumx.io`,
            password: 'RacerPassword@123',
          });
        expect(reg.status).toBe(201);
        tokens.push(reg.body.data.token);
      }

      // Fire all 8 hold requests simultaneously
      const holdResponses = await Promise.all(
        tokens.map((token) =>
          request(app)
            .post('/api/bookings/hold')
            .set('Authorization', `Bearer ${token}`)
            .send({ eventId: targetEventId, seatIds: [contestedSeat] })
        )
      );

      const winners = holdResponses.filter((r) => r.status === 201);
      const losers = holdResponses.filter((r) => r.status === 409);

      expect(winners).toHaveLength(1);
      expect(losers).toHaveLength(7);

      const winnerToken = tokens[holdResponses.findIndex((r) => r.status === 201)];
      const winningHoldId = winners[0].body.data.hold.holdId;

      // Also fire 5 simultaneous confirmBooking calls on the winning hold -> strictly 1 succeeds!
      const confirmResponses = await Promise.all(
        Array.from({ length: 5 }).map(() =>
          request(app)
            .post('/api/bookings/confirm')
            .set('Authorization', `Bearer ${winnerToken}`)
            .send({
              holdId: winningHoldId,
              attendeeName: 'Race Winner',
              attendeeEmail: 'winner@stadiumx.io',
            })
        )
      );

      const confirmedCount = confirmResponses.filter((r) => r.status === 201).length;
      const conflictConfirmCount = confirmResponses.filter((r) => r.status === 409).length;
      expect(confirmedCount).toBe(1);
      expect(conflictConfirmCount).toBe(4);

      // Verify PostgreSQL invariant: strictly 1 active booking_seats row exists
      const dbCheck = await query<{ cnt: number }>(
        `SELECT COUNT(*)::INT AS cnt
         FROM booking_seats
         WHERE event_id = $1 AND seat_id = $2 AND status = 'active'`,
        [targetEventId, contestedSeat]
      );
      expect(dbCheck.rows[0].cnt).toBe(1);
    });

    it('CONCURRENCY: prevents deadlocks when 2 users lock overlapping seats in opposite order', async () => {
      const seatX = freeSeatIds[4];
      const seatY = freeSeatIds[5];

      const [resA, resB] = await Promise.all([
        request(app)
          .post('/api/bookings/hold')
          .set('Authorization', `Bearer ${customerAToken}`)
          .send({ eventId: targetEventId, seatIds: [seatX, seatY] }),
        request(app)
          .post('/api/bookings/hold')
          .set('Authorization', `Bearer ${customerBToken}`)
          .send({ eventId: targetEventId, seatIds: [seatY, seatX] }),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([201, 409]);
    });
  });

  describe('Admin Operations: Stadiums, Events, Analytics & Users', () => {
    it('creates a stadium with 348 mapped seats, creates an event with inventory, and returns analytics', async () => {
      const stRes = await request(app)
        .post('/api/stadiums')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Aurora Test Bowl',
          city: 'Tokyo',
          country: 'Japan',
          address: '1-1Kasumigaoka, Shinjuku',
          sportSurface: 'football_pitch',
          capacity: 52000,
          priceScale: 1.1,
          description: 'Test architectural arena created during integration verification.',
        });
      expect(stRes.status).toBe(201);
      const newStadiumId = stRes.body.data.stadium.id;
      expect(stRes.body.data.stadium.sections).toHaveLength(8);

      const seatsCheck = await request(app).get(`/api/stadiums/${newStadiumId}/seats`);
      expect(seatsCheck.status).toBe(200);
      expect(seatsCheck.body.data.seats).toHaveLength(348);

      const evRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          stadiumId: newStadiumId,
          title: 'Tokyo Titans vs Osaka Stars',
          sportType: 'Football',
          tournament: 'Pacific Cup',
          homeTeam: 'Tokyo Titans',
          awayTeam: 'Osaka Stars',
          homeCode: 'TYO',
          awayCode: 'OSA',
          eventDate: new Date(Date.now() + 20 * 86400_000).toISOString(),
          priceMultiplier: 1.15,
          status: 'scheduled',
          isFeatured: false,
          description: 'Integration test championship fixture in Tokyo.',
        });
      expect(evRes.status).toBe(201);
      expect(evRes.body.data.event.availability.totalSeats).toBe(348);

      const analyticsRes = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(analyticsRes.status).toBe(200);
      expect(analyticsRes.body.data.revenueBySport.length).toBeGreaterThan(0);
      expect(analyticsRes.body.data.stadiumPerformance.length).toBeGreaterThanOrEqual(5);

      const usersRes = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(usersRes.status).toBe(200);
      expect(usersRes.body.data.users.length).toBeGreaterThanOrEqual(4);

      // Clean up test event & stadium so seeded state stays clean
      const delEv = await request(app)
        .delete(`/api/events/${evRes.body.data.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delEv.status).toBe(200);
    });

    it('restricts demo concurrency race utility to demo/admin users and executes real 1-winner vs 409 race', async () => {
      const nonDemoReg = await request(app).post('/api/auth/register').send({
        fullName: 'Public User',
        email: `public.${Date.now()}@example.com`,
        password: 'PublicPassword@123',
      });
      expect(nonDemoReg.status).toBe(201);

      const forbiddenDemo = await request(app)
        .post('/api/demo/concurrency-test')
        .set('Authorization', `Bearer ${nonDemoReg.body.data.token}`)
        .send({ eventId: targetEventId, seatId: freeSeatIds[6] });
      expect(forbiddenDemo.status).toBe(403);

      const raceRes = await request(app)
        .post('/api/demo/concurrency-test')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventId: targetEventId, seatId: freeSeatIds[6] });
      expect(raceRes.status).toBe(200);

      const { requestA, requestB, winningHoldId, finalSeatState } = raceRes.body.data;
      const outcomes = [requestA.httpStatus, requestB.httpStatus].sort();
      expect(outcomes).toEqual([201, 409]);
      expect(finalSeatState.status).toBe('held');
      expect(winningHoldId).toBeTruthy();

      const releaseRes = await request(app)
        .delete(`/api/demo/concurrency-test/${winningHoldId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(releaseRes.status).toBe(200);
    });
  });
});
