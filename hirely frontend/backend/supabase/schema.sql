-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
CREATE TYPE job_category AS ENUM ('security','driver','cook','helper','delivery');
CREATE TYPE app_status AS ENUM ('sent');
CREATE TYPE lang_code AS ENUM ('te','hi','en');

-- Jobs table
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category job_category NOT NULL,
  area TEXT NOT NULL,
  salary_monthly INTEGER NOT NULL CHECK (salary_monthly > 0),
  employer TEXT NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_jobs_category ON jobs(category) WHERE active = true;

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL CHECK (device_id ~ '^[A-Za-z0-9_-]{16,64}$'),
  language lang_code NOT NULL,
  job_category job_category NOT NULL,
  years INTEGER NOT NULL CHECK (years >= 0 AND years <= 60),
  area TEXT NOT NULL,
  expected_salary INTEGER CHECK (expected_salary IS NULL OR (expected_salary >= 1 AND expected_salary <= 1000000)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_device_id ON profiles(device_id);

-- Applications table
CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES jobs(id),
  status app_status NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(profile_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_profile_id ON applications(profile_id);

-- RLS policies
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS; anon role has no access
CREATE POLICY "service_role_jobs" ON jobs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_profiles" ON profiles FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_applications" ON applications FOR ALL TO service_role USING (true) WITH CHECK (true);
