-- ============================================================================
-- CivicPulse Initial Relational Schema (PostgreSQL / Supabase)
-- Migration: 0001_initial_schema.sql
--
-- Tables (12):
--   1. organizations
--   2. cities
--   3. users
--   4. departments
--   5. citizens
--   6. issue_clusters
--   7. complaints
--   8. assignments
--   9. call_sessions
--  10. conversation_messages
--  11. complaint_status_history
--  12. audit_logs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------- ENUM TYPES ----------
CREATE TYPE user_role AS ENUM ('super_admin', 'org_admin', 'operator', 'viewer');
CREATE TYPE complaint_category AS ENUM (
  'road_damage', 'garbage', 'water_supply', 'streetlight',
  'drainage', 'flooding', 'infrastructure', 'other'
);
CREATE TYPE complaint_priority AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE complaint_status AS ENUM (
  'reported', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected'
);
CREATE TYPE complaint_source AS ENUM (
  'voice_twilio', 'voice_simulator', 'web_admin', 'web_portal'
);
CREATE TYPE call_channel AS ENUM ('twilio_voice', 'web_simulator');
CREATE TYPE call_status AS ENUM ('active', 'completed', 'escalated_emergency', 'failed');
CREATE TYPE message_role AS ENUM ('caller', 'assistant', 'tool');
CREATE TYPE assignment_source AS ENUM ('admin', 'ai_tool', 'system');

-- ---------- UPDATED_AT TRIGGER ----------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------- 1. ORGANIZATIONS ----------
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  country_code CHAR(2) NOT NULL DEFAULT 'IN',
  default_language TEXT NOT NULL DEFAULT 'en',
  supported_languages TEXT[] NOT NULL DEFAULT ARRAY['en', 'hi'],
  emergency_number TEXT NOT NULL DEFAULT '112',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- 2. CITIES ----------
CREATE TABLE cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  state_region TEXT NOT NULL,
  country_code CHAR(2) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  default_zoom SMALLINT NOT NULL DEFAULT 12 CHECK (default_zoom BETWEEN 3 AND 18),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, name, country_code)
);

CREATE INDEX idx_cities_org ON cities(organization_id);
CREATE TRIGGER trg_cities_updated_at
  BEFORE UPDATE ON cities
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- 3. USERS ----------
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  auth_uid UUID UNIQUE, -- Maps to Supabase auth.users(id) when enabled
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,   -- Used only for local dev auth mode (never returned in API)
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'operator',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_org ON users(organization_id);
CREATE INDEX idx_users_auth_uid ON users(auth_uid);
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- 4. DEPARTMENTS ----------
CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  city_id UUID REFERENCES cities(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  categories complaint_category[] NOT NULL DEFAULT ARRAY[]::complaint_category[],
  contact_email TEXT,
  sla_hours INTEGER NOT NULL DEFAULT 48 CHECK (sla_hours BETWEEN 1 AND 720),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

CREATE INDEX idx_departments_org ON departments(organization_id);
CREATE INDEX idx_departments_categories ON departments USING GIN (categories);
CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON departments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- 5. CITIZENS ----------
-- Privacy-by-design: store a salted hash + masked display number, never raw phone unnecessarily.
CREATE TABLE citizens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  phone_hash TEXT UNIQUE,
  phone_masked TEXT NOT NULL DEFAULT 'Anonymous Caller',
  display_name TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  total_complaints INTEGER NOT NULL DEFAULT 0 CHECK (total_complaints >= 0),
  last_contact_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_citizens_org ON citizens(organization_id);
CREATE TRIGGER trg_citizens_updated_at
  BEFORE UPDATE ON citizens
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- 6. ISSUE CLUSTERS ----------
CREATE TABLE issue_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  city_id UUID REFERENCES cities(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  category complaint_category NOT NULL,
  center_latitude DOUBLE PRECISION CHECK (center_latitude IS NULL OR center_latitude BETWEEN -90 AND 90),
  center_longitude DOUBLE PRECISION CHECK (center_longitude IS NULL OR center_longitude BETWEEN -180 AND 180),
  radius_meters INTEGER NOT NULL DEFAULT 500 CHECK (radius_meters > 0),
  complaint_count INTEGER NOT NULL DEFAULT 1 CHECK (complaint_count >= 0),
  severity complaint_priority NOT NULL DEFAULT 'medium',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clusters_org ON issue_clusters(organization_id);
CREATE TRIGGER trg_clusters_updated_at
  BEFORE UPDATE ON issue_clusters
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- 7. COMPLAINTS ----------
CREATE TABLE complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id TEXT NOT NULL UNIQUE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  city_id UUID REFERENCES cities(id) ON DELETE SET NULL,
  citizen_id UUID REFERENCES citizens(id) ON DELETE SET NULL,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  cluster_id UUID REFERENCES issue_clusters(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category complaint_category NOT NULL,
  priority complaint_priority NOT NULL DEFAULT 'medium',
  status complaint_status NOT NULL DEFAULT 'reported',
  location_text TEXT NOT NULL,
  landmark TEXT,
  latitude DOUBLE PRECISION CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  source complaint_source NOT NULL DEFAULT 'voice_twilio',
  language TEXT NOT NULL DEFAULT 'en',
  citizen_contact_ref TEXT,
  ai_summary TEXT NOT NULL DEFAULT '',
  ai_confidence NUMERIC(4, 3) NOT NULL DEFAULT 0.000 CHECK (ai_confidence BETWEEN 0 AND 1),
  ai_urgency_reason TEXT NOT NULL DEFAULT '',
  ai_recommended_department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  duplicate_of_id UUID REFERENCES complaints(id) ON DELETE SET NULL,
  possible_duplicate_ids UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  is_emergency_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_complaints_org_created ON complaints(organization_id, created_at DESC);
CREATE INDEX idx_complaints_status ON complaints(status);
CREATE INDEX idx_complaints_category ON complaints(category);
CREATE INDEX idx_complaints_priority ON complaints(priority);
CREATE INDEX idx_complaints_department ON complaints(department_id);
CREATE INDEX idx_complaints_city ON complaints(city_id);
CREATE INDEX idx_complaints_geo ON complaints(latitude, longitude) WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON complaints
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- 8. ASSIGNMENTS ----------
CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  assigned_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_by_source assignment_source NOT NULL DEFAULT 'system',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_assignments_complaint ON assignments(complaint_id, created_at DESC);
CREATE INDEX idx_assignments_dept ON assignments(department_id);

-- ---------- 9. CALL SESSIONS ----------
CREATE TABLE call_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  citizen_id UUID REFERENCES citizens(id) ON DELETE SET NULL,
  external_call_sid TEXT UNIQUE,
  channel call_channel NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  status call_status NOT NULL DEFAULT 'active',
  caller_masked TEXT,
  summary TEXT,
  linked_complaint_id UUID REFERENCES complaints(id) ON DELETE SET NULL,
  tool_calls_count INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE INDEX idx_call_sessions_org ON call_sessions(organization_id, started_at DESC);
CREATE INDEX idx_call_sessions_complaint ON call_sessions(linked_complaint_id);

-- ---------- 10. CONVERSATION MESSAGES ----------
CREATE TABLE conversation_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES call_sessions(id) ON DELETE CASCADE,
  role message_role NOT NULL,
  content TEXT NOT NULL,
  tool_name TEXT,
  tool_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_conv_messages_session ON conversation_messages(session_id, created_at ASC);

-- ---------- 11. COMPLAINT STATUS HISTORY ----------
CREATE TABLE complaint_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  from_status complaint_status,
  to_status complaint_status NOT NULL,
  changed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_by_label TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_status_history_complaint ON complaint_status_history(complaint_id, created_at ASC);

-- ---------- 12. AUDIT LOGS ----------
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_label TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_org ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- ============================================================================
-- ROW LEVEL SECURITY (Organization-level data isolation for Supabase)
-- ============================================================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE citizens ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaint_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function resolving the authenticated user's organization_id from Supabase auth.uid()
CREATE OR REPLACE FUNCTION current_user_org_id()
RETURNS UUID AS $$
  SELECT organization_id FROM users WHERE auth_uid = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE POLICY org_isolation_organizations ON organizations
  FOR SELECT USING (id = current_user_org_id());

CREATE POLICY org_isolation_cities ON cities
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_users ON users
  FOR SELECT USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_departments ON departments
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_citizens ON citizens
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_clusters ON issue_clusters
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_complaints ON complaints
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_assignments ON assignments
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_call_sessions ON call_sessions
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_messages ON conversation_messages
  FOR ALL USING (
    session_id IN (SELECT id FROM call_sessions WHERE organization_id = current_user_org_id())
  );

CREATE POLICY org_isolation_status_history ON complaint_status_history
  FOR ALL USING (organization_id = current_user_org_id());

CREATE POLICY org_isolation_audit_logs ON audit_logs
  FOR SELECT USING (organization_id = current_user_org_id());
