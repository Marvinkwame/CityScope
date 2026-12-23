-- Migration 006: supermarket opening hours, one compressed file per city.
-- A row belongs to the city's published reach: reach:build, reach:calibrate and
-- a place reload delete that payload and, through the key, these hours with it,
-- so the two never disagree. Publishing again updates the payload in place and
-- leaves the hours alone.
-- Safe to rerun: the one statement is IF NOT EXISTS.

BEGIN;

CREATE TABLE IF NOT EXISTS reach_hours (
  city_id varchar(50) PRIMARY KEY REFERENCES reach_payloads(city_id) ON DELETE CASCADE,
  body bytea NOT NULL,
  etag text NOT NULL,
  built_at timestamptz NOT NULL
);

COMMIT;
