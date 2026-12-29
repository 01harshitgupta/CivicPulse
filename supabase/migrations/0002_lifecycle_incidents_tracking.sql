-- ============================================================================
-- CivicPulse Incremental Migration: 0002_lifecycle_incidents_tracking.sql
-- Non-destructive additive upgrade for:
--   - Full complaint lifecycle (closed, reopened statuses + officer + resolution)
--   - Enriched assignment history (previous/new department & officer + reason)
--   - Incident groups & duplicate suggestions (admin-approved grouping)
--   - Secure public tracking tokens (no PII exposed on public lookup)
--
-- Safe to run on existing databases with live rows.
-- ============================================================================

-- 1. Extend complaint_status enum non-destructively
ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'closed';
ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'reopened';

-- 2. Extend complaints table with lifecycle, officer, resolution & tracking fields
ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS assigned_officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS resolution_notes TEXT,
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reopened_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS tracking_token TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS incident_group_id UUID;

CREATE INDEX IF NOT EXISTS idx_complaints_officer ON complaints(assigned_officer_id);
CREATE INDEX IF NOT EXISTS idx_complaints_incident_group ON complaints(incident_group_id);
CREATE INDEX IF NOT EXISTS idx_complaints_tracking_token ON complaints(tracking_token) WHERE tracking_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_complaints_resolved_at ON complaints(resolved_at) WHERE resolved_at IS NOT NULL;

-- Backfill tracking_token for any existing rows that don't have one yet
UPDATE complaints
SET tracking_token = encode(gen_random_bytes(12), 'hex')
WHERE tracking_token IS NULL;

-- 3. Extend assignments table for full previous/new department & officer audit history
ALTER TABLE assignments
  ADD COLUMN IF NOT EXISTS previous_department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS previous_officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reason TEXT;

-- 4. Incident Groups (Admin-approved duplicate complaint groups — preserves all original tickets)
CREATE TABLE IF NOT EXISTS incident_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  primary_complaint_id UUID REFERENCES complaints(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category complaint_category NOT NULL,
  location_text TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  report_count INTEGER NOT NULL DEFAULT 1 CHECK (report_count >= 0),
  first_reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incident_groups_org ON incident_groups(organization_id, last_reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_incident_groups_category ON incident_groups(category);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_incident_groups_updated_at'
  ) THEN
    CREATE TRIGGER trg_incident_groups_updated_at
      BEFORE UPDATE ON incident_groups
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END $$;

-- Add FK from complaints.incident_group_id -> incident_groups(id) safely if missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_complaints_incident_group' AND table_name = 'complaints'
  ) THEN
    ALTER TABLE complaints
      ADD CONSTRAINT fk_complaints_incident_group
      FOREIGN KEY (incident_group_id) REFERENCES incident_groups(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 5. Duplicate Suggestions (pending admin review — never auto-merges/deletes complaints)
CREATE TABLE IF NOT EXISTS duplicate_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  primary_complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  candidate_complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  similarity_score NUMERIC(4, 3) NOT NULL CHECK (similarity_score BETWEEN 0 AND 1),
  distance_meters INTEGER,
  reason TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending', 'approved', 'rejected')),
  decided_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, primary_complaint_id, candidate_complaint_id)
);

CREATE INDEX IF NOT EXISTS idx_dup_suggestions_org_decision ON duplicate_suggestions(organization_id, decision);

-- 6. Enable RLS on new tables (organization-level isolation)
ALTER TABLE incident_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE duplicate_suggestions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'org_isolation_incident_groups' AND tablename = 'incident_groups'
  ) THEN
    CREATE POLICY org_isolation_incident_groups ON incident_groups
      FOR ALL USING (organization_id = current_user_org_id());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'org_isolation_duplicate_suggestions' AND tablename = 'duplicate_suggestions'
  ) THEN
    CREATE POLICY org_isolation_duplicate_suggestions ON duplicate_suggestions
      FOR ALL USING (organization_id = current_user_org_id());
  END IF;
END $$;
