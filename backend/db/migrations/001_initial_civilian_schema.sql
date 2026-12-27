-- e-Likas Civilian-Only PostgreSQL Schema (Migration 001)
-- Single user type: Civilian. Zero admin, responder, or rescue dispatch tables or columns.

BEGIN;

CREATE TABLE IF NOT EXISTS civilian_profiles (
  uid TEXT PRIMARY KEY,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  home_address TEXT NOT NULL DEFAULT '',
  municipality TEXT NOT NULL DEFAULT '',
  barangay TEXT NOT NULL DEFAULT '',
  accessibility_needs JSONB NOT NULL DEFAULT '[]'::jsonb,
  other_accessibility_note TEXT NOT NULL DEFAULT '',
  accessibility_prefs JSONB NOT NULL DEFAULT '{"largeText":false,"highContrast":false,"simplifiedNavigation":false,"largeTouchTargets":false}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  uid TEXT PRIMARY KEY REFERENCES civilian_profiles(uid) ON DELETE CASCADE,
  critical_safety_alerts_locked BOOLEAN NOT NULL DEFAULT TRUE CHECK (critical_safety_alerts_locked = TRUE),
  typhoon_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  flood_warnings BOOLEAN NOT NULL DEFAULT TRUE,
  earthquake_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  volcanic_advisories BOOLEAN NOT NULL DEFAULT TRUE,
  extreme_heat_warnings BOOLEAN NOT NULL DEFAULT TRUE,
  evacuation_advisories BOOLEAN NOT NULL DEFAULT TRUE,
  route_safety_warnings BOOLEAN NOT NULL DEFAULT TRUE,
  all_clear_announcements BOOLEAN NOT NULL DEFAULT TRUE,
  monitoring_radius_km INTEGER NOT NULL DEFAULT 10 CHECK (monitoring_radius_km BETWEEN 1 AND 200),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS push_tokens (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL REFERENCES civilian_profiles(uid) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_uid, token)
);

CREATE TABLE IF NOT EXISTS emergency_contacts (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL REFERENCES civilian_profiles(uid) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'Family',
  phone TEXT NOT NULL,
  email TEXT,
  is_app_user BOOLEAN NOT NULL DEFAULT FALSE,
  invite_status TEXT NOT NULL DEFAULT 'not_invited'
    CHECK (invite_status IN ('not_invited', 'pending', 'accepted', 'declined', 'revoked')),
  linked_user_uid TEXT,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (invite_status <> 'accepted' OR linked_user_uid IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_contacts_owner ON emergency_contacts(owner_uid);
CREATE INDEX IF NOT EXISTS idx_contacts_invited_email ON emergency_contacts(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_contacts_linked_uid ON emergency_contacts(linked_user_uid);

-- Permanently binds each contact ID to its originating owner so contact IDs can never be reused across owners even after deletion
CREATE TABLE IF NOT EXISTS contact_id_owners (
  contact_id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL REFERENCES civilian_profiles(uid) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS location_share_sessions (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL REFERENCES civilian_profiles(uid) ON DELETE CASCADE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  consent_confirmed_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  last_lat DOUBLE PRECISION,
  last_lng DOUBLE PRECISION,
  last_shared_at TIMESTAMPTZ,
  destination_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (revoked_at IS NULL OR active = FALSE),
  CHECK (expires_at <= consent_confirmed_at + INTERVAL '48 hours')
);

CREATE TABLE IF NOT EXISTS location_share_recipients (
  share_id TEXT NOT NULL REFERENCES location_share_sessions(id) ON DELETE CASCADE,
  contact_id TEXT NOT NULL REFERENCES emergency_contacts(id) ON DELETE CASCADE,
  recipient_uid TEXT NOT NULL,
  PRIMARY KEY (share_id, contact_id)
);

CREATE INDEX IF NOT EXISTS idx_share_recipients_uid ON location_share_recipients(recipient_uid);

CREATE TABLE IF NOT EXISTS personal_check_ins (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL REFERENCES civilian_profiles(uid) ON DELETE CASCADE,
  idempotency_key TEXT,
  status TEXT NOT NULL CHECK (status IN ('safe', 'evacuating', 'sheltering', 'need_help')),
  center_id TEXT,
  center_name TEXT,
  include_location_consent BOOLEAN NOT NULL DEFAULT FALSE,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  note TEXT NOT NULL DEFAULT '',
  notified_contact_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (include_location_consent = TRUE OR (lat IS NULL AND lng IS NULL)),
  UNIQUE (owner_uid, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_check_ins_owner_created ON personal_check_ins(owner_uid, created_at DESC);

-- Public read-only disaster reference tables (populated by server-side verified ingestors only)
CREATE TABLE IF NOT EXISTS hazard_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  severity TEXT NOT NULL,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  radius_meters DOUBLE PRECISION NOT NULL CHECK (radius_meters > 0),
  municipality TEXT NOT NULL,
  affected_barangays JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL,
  precautionary_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_official_advisory BOOLEAN NOT NULL DEFAULT FALSE,
  data_origin TEXT NOT NULL CHECK (data_origin IN ('official_api', 'verified_backend')),
  source_name TEXT NOT NULL,
  source_url TEXT,
  advisory_ref TEXT,
  issued_at TIMESTAMPTZ NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'unverified'))
);

CREATE TABLE IF NOT EXISTS civilian_alerts (
  id TEXT PRIMARY KEY,
  source_alert_id TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL,
  disaster_type TEXT NOT NULL,
  affected_area TEXT NOT NULL,
  municipality TEXT NOT NULL,
  affected_barangays JSONB NOT NULL DEFAULT '[]'::jsonb,
  center_lat DOUBLE PRECISION,
  center_lng DOUBLE PRECISION,
  radius_km DOUBLE PRECISION,
  recommended_action TEXT NOT NULL,
  is_official_advisory BOOLEAN NOT NULL DEFAULT FALSE,
  data_origin TEXT NOT NULL CHECK (data_origin IN ('official_api', 'verified_backend')),
  source_name TEXT NOT NULL,
  source_url TEXT,
  advisory_ref TEXT,
  issued_at TIMESTAMPTZ NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'unverified'))
);

CREATE TABLE IF NOT EXISTS evacuation_centers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  municipality TEXT NOT NULL,
  barangay TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  nearest_node_id TEXT NOT NULL,
  elevation_meters INTEGER NOT NULL,
  -- NULL explicitly represents "Capacity information unavailable" (never 0 unless verified full)
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  current_occupancy INTEGER CHECK (current_occupancy IS NULL OR current_occupancy >= 0),
  operational_status TEXT NOT NULL CHECK (operational_status IN ('open', 'full', 'closed', 'damaged', 'unconfirmed')),
  last_verified_at TIMESTAMPTZ,
  equipped_for JSONB NOT NULL DEFAULT '[]'::jsonb,
  facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  accessibility JSONB NOT NULL DEFAULT '{}'::jsonb,
  contact_number TEXT,
  notes TEXT,
  data_origin TEXT NOT NULL CHECK (data_origin IN ('official_api', 'verified_backend')),
  source_name TEXT NOT NULL,
  source_url TEXT,
  issued_at TIMESTAMPTZ NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'unverified'))
);

CREATE TABLE IF NOT EXISTS road_segments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  from_node_id TEXT NOT NULL,
  to_node_id TEXT NOT NULL,
  distance_km DOUBLE PRECISION NOT NULL CHECK (distance_km > 0),
  is_bridge BOOLEAN NOT NULL DEFAULT FALSE,
  is_elevated BOOLEAN NOT NULL DEFAULT FALSE,
  paved_for_wheelchair BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL CHECK (status IN ('passable', 'congested', 'flooded', 'collapsed', 'debris_blocked', 'unconfirmed')),
  flood_depth_cm INTEGER,
  condition_note TEXT,
  data_origin TEXT NOT NULL CHECK (data_origin IN ('official_api', 'verified_backend')),
  source_name TEXT NOT NULL,
  source_url TEXT,
  issued_at TIMESTAMPTZ NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'unverified'))
);

COMMIT;
