-- ============================================================================
-- CivicPulse Demonstration Seed Data (Clearly marked is_demo = TRUE)
-- Run after 0001_initial_schema.sql
-- ============================================================================

INSERT INTO organizations (id, name, slug, country_code, default_language, supported_languages, emergency_number, timezone, is_demo)
VALUES (
  '11111111-1111-4111-8111-111111111101',
  'CivicPulse Metro Demo Council',
  'civicpulse-metro-demo',
  'IN',
  'en',
  ARRAY['en', 'hi'],
  '112',
  'Asia/Kolkata',
  TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO cities (id, organization_id, name, state_region, country_code, latitude, longitude, default_zoom, is_demo)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'New Delhi', 'Delhi NCT', 'IN', 28.6139, 77.2090, 12, TRUE),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Bengaluru', 'Karnataka', 'IN', 12.9716, 77.5946, 12, TRUE),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111101', 'Mumbai', 'Maharashtra', 'IN', 19.0760, 72.8777, 12, TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO departments (id, organization_id, code, name, description, categories, contact_email, sla_hours, is_demo)
VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', 'PUBLIC_WORKS', 'Public Works', 'Road maintenance, potholes, footpaths, bridges, and public civil infrastructure.', ARRAY['road_damage','infrastructure','other']::complaint_category[], 'pwd-demo@civicpulse.local', 48, TRUE),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', 'WASTE_MGMT', 'Waste Management', 'Solid waste pickup, garbage dumps, bins, and civic cleanliness.', ARRAY['garbage']::complaint_category[], 'waste-demo@civicpulse.local', 24, TRUE),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', 'WATER_SUPPLY', 'Water Supply', 'Piped drinking water disruptions, leaks, pressure, and contamination checks.', ARRAY['water_supply']::complaint_category[], 'water-demo@civicpulse.local', 24, TRUE),
  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111101', 'ELECTRICITY', 'Electricity & Lighting', 'Streetlights, poles, dark zones, and electrical infrastructure faults.', ARRAY['streetlight']::complaint_category[], 'lighting-demo@civicpulse.local', 36, TRUE),
  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111101', 'DRAINAGE', 'Drainage & Sanitation', 'Stormwater drains, sewer blockages, manholes, and urban waterlogging.', ARRAY['drainage','flooding']::complaint_category[], 'drainage-demo@civicpulse.local', 18, TRUE),
  ('33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111101', 'TRANSPORT', 'Transportation', 'Bus shelters, road signage, signals, and commuter corridor upkeep.', ARRAY['infrastructure','road_damage']::complaint_category[], 'transport-demo@civicpulse.local', 48, TRUE)
ON CONFLICT (organization_id, code) DO NOTHING;

-- Sample admin user (password must be set via server seed script or Supabase Auth; never commit plaintext credentials)
INSERT INTO users (id, organization_id, email, full_name, role, is_active)
VALUES (
  '44444444-4444-4444-8444-444444444401',
  '11111111-1111-4111-8111-111111111101',
  'admin@civicpulse.demo',
  'Aarav Mehta (Demo Admin)',
  'org_admin',
  TRUE
) ON CONFLICT (email) DO NOTHING;
