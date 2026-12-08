-- StadiumX Views & Helper Functions (Migration 002)

-- Migration tracking table for idempotent runner
CREATE TABLE IF NOT EXISTS schema_migrations (
  filename VARCHAR(255) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Event availability summary view used for fast listing & admin occupancy analytics
CREATE OR REPLACE VIEW v_event_occupancy AS
SELECT
  e.id AS event_id,
  e.title,
  e.sport_type,
  e.event_date,
  e.status,
  e.stadium_id,
  COUNT(es.id)::INT AS total_seats,
  COUNT(es.id) FILTER (WHERE es.status = 'available' OR (es.status = 'held' AND es.hold_expires_at <= NOW()))::INT AS available_seats,
  COUNT(es.id) FILTER (WHERE es.status = 'held' AND es.hold_expires_at > NOW())::INT AS held_seats,
  COUNT(es.id) FILTER (WHERE es.status = 'booked')::INT AS booked_seats,
  COUNT(es.id) FILTER (WHERE es.status = 'blocked')::INT AS blocked_seats,
  COALESCE(MIN(es.price) FILTER (WHERE es.status != 'blocked'), 0)::NUMERIC(10, 2) AS min_price,
  COALESCE(MAX(es.price) FILTER (WHERE es.status != 'blocked'), 0)::NUMERIC(10, 2) AS max_price,
  CASE
    WHEN COUNT(es.id) FILTER (WHERE es.status != 'blocked') = 0 THEN 0
    ELSE ROUND(
      (COUNT(es.id) FILTER (WHERE es.status = 'booked')::NUMERIC /
       NULLIF(COUNT(es.id) FILTER (WHERE es.status != 'blocked'), 0)) * 100,
      2
    )
  END AS occupancy_pct
FROM events e
LEFT JOIN event_seats es ON es.event_id = e.id
GROUP BY e.id;
