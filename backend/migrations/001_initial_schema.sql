-- StadiumX PostgreSQL Schema (Migration 001)
-- Enforces strict relational integrity and atomic seat-level concurrency control.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Automatic updated_at trigger function
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  phone VARCHAR(30),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

CREATE TRIGGER set_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

-- 2. Stadiums
CREATE TABLE IF NOT EXISTS stadiums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL UNIQUE,
  slug VARCHAR(160) NOT NULL UNIQUE,
  city VARCHAR(100) NOT NULL,
  country VARCHAR(100) NOT NULL,
  address TEXT NOT NULL,
  sport_surface VARCHAR(40) NOT NULL CHECK (sport_surface IN ('football_pitch', 'cricket_oval', 'arena_court', 'tennis_court')),
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  description TEXT NOT NULL,
  image_url TEXT,
  svg_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_stadiums_updated_at
  BEFORE UPDATE ON stadiums
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

-- 3. Stadium Sections (North, South, East, West & VIP, Premium, Standard, Economy)
CREATE TABLE IF NOT EXISTS stadium_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stadium_id UUID NOT NULL REFERENCES stadiums(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(24) NOT NULL,
  stand VARCHAR(20) NOT NULL CHECK (stand IN ('north', 'south', 'east', 'west')),
  tier VARCHAR(20) NOT NULL CHECK (tier IN ('vip', 'premium', 'standard', 'economy')),
  base_price NUMERIC(10, 2) NOT NULL CHECK (base_price >= 0),
  color_hex VARCHAR(16) NOT NULL,
  rows_count INTEGER NOT NULL CHECK (rows_count > 0),
  seats_per_row INTEGER NOT NULL CHECK (seats_per_row > 0),
  layout_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stadium_id, code)
);

CREATE INDEX IF NOT EXISTS idx_sections_stadium_id ON stadium_sections (stadium_id);
CREATE INDEX IF NOT EXISTS idx_sections_stand_tier ON stadium_sections (stadium_id, stand, tier);

-- 4. Seats (Physical seats with precomputed SVG bowl coordinates)
CREATE TABLE IF NOT EXISTS seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stadium_id UUID NOT NULL REFERENCES stadiums(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES stadium_sections(id) ON DELETE CASCADE,
  row_label VARCHAR(10) NOT NULL,
  seat_number INTEGER NOT NULL CHECK (seat_number > 0),
  seat_code VARCHAR(32) NOT NULL,
  is_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  pos_x NUMERIC(8, 2) NOT NULL,
  pos_y NUMERIC(8, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (section_id, row_label, seat_number),
  UNIQUE (stadium_id, seat_code)
);

CREATE INDEX IF NOT EXISTS idx_seats_stadium_id ON seats (stadium_id);
CREATE INDEX IF NOT EXISTS idx_seats_section_id ON seats (section_id);

-- 5. Sporting Events
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stadium_id UUID NOT NULL REFERENCES stadiums(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(200) NOT NULL UNIQUE,
  sport_type VARCHAR(40) NOT NULL,
  tournament VARCHAR(120) NOT NULL,
  home_team VARCHAR(120) NOT NULL,
  away_team VARCHAR(120) NOT NULL,
  home_code VARCHAR(10) NOT NULL,
  away_code VARCHAR(10) NOT NULL,
  event_date TIMESTAMPTZ NOT NULL,
  doors_open_at TIMESTAMPTZ NOT NULL,
  price_multiplier NUMERIC(5, 2) NOT NULL DEFAULT 1.00 CHECK (price_multiplier > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'selling_fast', 'sold_out', 'completed', 'cancelled')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  banner_image TEXT,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_stadium_id ON events (stadium_id);
CREATE INDEX IF NOT EXISTS idx_events_sport_date ON events (sport_type, event_date);
CREATE INDEX IF NOT EXISTS idx_events_status ON events (status);

CREATE TRIGGER set_events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

-- 6. Seat Reservations / Temporary Holds
CREATE TABLE IF NOT EXISTS seat_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'converted', 'expired', 'released')),
  subtotal_amount NUMERIC(10, 2) NOT NULL CHECK (subtotal_amount >= 0),
  service_fee NUMERIC(10, 2) NOT NULL CHECK (service_fee >= 0),
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seat_holds_user_event ON seat_holds (user_id, event_id, status);
CREATE INDEX IF NOT EXISTS idx_seat_holds_expires_active ON seat_holds (expires_at) WHERE status = 'active';

CREATE TRIGGER set_seat_holds_updated_at
  BEFORE UPDATE ON seat_holds
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE IF NOT EXISTS seat_hold_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hold_id UUID NOT NULL REFERENCES seat_holds(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  UNIQUE (hold_id, seat_id)
);

CREATE INDEX IF NOT EXISTS idx_hold_items_hold_id ON seat_hold_items (hold_id);

-- 7. Confirmed Bookings
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref VARCHAR(24) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  hold_id UUID REFERENCES seat_holds(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'refunded')),
  payment_status VARCHAR(24) NOT NULL DEFAULT 'simulated_paid' CHECK (payment_status IN ('simulated_paid', 'refunded')),
  payment_method_label VARCHAR(80) NOT NULL DEFAULT 'Simulated Card •••• 4242',
  subtotal_amount NUMERIC(10, 2) NOT NULL CHECK (subtotal_amount >= 0),
  service_fee NUMERIC(10, 2) NOT NULL CHECK (service_fee >= 0),
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  attendee_name VARCHAR(120) NOT NULL,
  attendee_email VARCHAR(255) NOT NULL,
  qr_signature TEXT NOT NULL,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_user_created ON bookings (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_event_status ON bookings (event_id, status);

CREATE TRIGGER set_bookings_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

-- 8. Booking Seats (Snapshots seat metadata + Partial Unique Constraint prevents double-booking)
CREATE TABLE IF NOT EXISTS booking_seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  section_name VARCHAR(100) NOT NULL,
  seat_code VARCHAR(32) NOT NULL,
  tier VARCHAR(20) NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Critical DB-level invariant: Only ONE active booking seat can ever exist for an (event_id, seat_id) pair
CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_seats_active_event_seat
  ON booking_seats (event_id, seat_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_booking_seats_booking_id ON booking_seats (booking_id);

-- 9. Per-Event Seat Inventory (Row-Level Pessimistic Lock Target via SELECT ... FOR UPDATE)
CREATE TABLE IF NOT EXISTS event_seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'held', 'booked', 'blocked')),
  held_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  hold_id UUID REFERENCES seat_holds(id) ON DELETE SET NULL,
  hold_expires_at TIMESTAMPTZ,
  booked_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, seat_id)
);

CREATE INDEX IF NOT EXISTS idx_event_seats_event_status ON event_seats (event_id, status);
CREATE INDEX IF NOT EXISTS idx_event_seats_hold_id ON event_seats (hold_id) WHERE hold_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_event_seats_hold_expiry ON event_seats (hold_expires_at) WHERE status = 'held';

CREATE TRIGGER set_event_seats_updated_at
  BEFORE UPDATE ON event_seats
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

-- 10. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(64) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);
