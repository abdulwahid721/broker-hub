-- NexusBroker Relational PostgreSQL Schema (Neon-ready)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  organization TEXT,
  phone TEXT,
  location TEXT NOT NULL,
  bio TEXT NOT NULL,
  experience_years INTEGER,
  status TEXT NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS joiner_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  headline TEXT NOT NULL,
  location TEXT NOT NULL,
  education TEXT NOT NULL,
  experience_years INTEGER NOT NULL DEFAULT 0,
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  languages JSONB NOT NULL DEFAULT '[]'::jsonb,
  cv_file_name TEXT NOT NULL,
  expected_rate NUMERIC NOT NULL DEFAULT 0,
  rate_unit TEXT NOT NULL DEFAULT 'year',
  availability TEXT NOT NULL DEFAULT 'Immediate'
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  employer_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  arrangement TEXT NOT NULL,
  salary_min NUMERIC NOT NULL DEFAULT 0,
  salary_max NUMERIC NOT NULL DEFAULT 0,
  rate_unit TEXT NOT NULL DEFAULT 'year',
  vacancies INTEGER NOT NULL DEFAULT 1,
  requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS worker_requests (
  id TEXT PRIMARY KEY,
  employer_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  broker_id TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  headcount INTEGER NOT NULL DEFAULT 1,
  budget_rate NUMERIC NOT NULL DEFAULT 0,
  rate_unit TEXT NOT NULL DEFAULT 'year',
  requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  job_title TEXT NOT NULL,
  employer_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  joiner_id TEXT NOT NULL,
  joiner_name TEXT NOT NULL,
  expected_rate NUMERIC NOT NULL DEFAULT 0,
  cover_note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'applied',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS candidate_matches (
  id TEXT PRIMARY KEY,
  worker_request_id TEXT NOT NULL REFERENCES worker_requests(id) ON DELETE CASCADE,
  request_title TEXT NOT NULL,
  broker_id TEXT NOT NULL,
  broker_name TEXT NOT NULL,
  employer_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  joiner_id TEXT NOT NULL,
  joiner_name TEXT NOT NULL,
  match_score INTEGER NOT NULL DEFAULT 90,
  proposed_rate NUMERIC NOT NULL DEFAULT 0,
  rate_unit TEXT NOT NULL DEFAULT 'year',
  broker_notes TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'recommended',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  broker_id TEXT,
  broker_name TEXT,
  title TEXT NOT NULL,
  listing_type TEXT NOT NULL,
  property_type TEXT NOT NULL,
  location TEXT NOT NULL,
  map_x INTEGER NOT NULL DEFAULT 50,
  map_y INTEGER NOT NULL DEFAULT 50,
  price NUMERIC NOT NULL DEFAULT 0,
  price_unit TEXT NOT NULL DEFAULT 'month',
  bedrooms INTEGER NOT NULL DEFAULT 0,
  bathrooms INTEGER NOT NULL DEFAULT 1,
  area_sqft INTEGER NOT NULL DEFAULT 900,
  image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT,
  verification_doc TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending',
  verification_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reported_count INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS property_inquiries (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  property_title TEXT NOT NULL,
  listing_type TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  broker_id TEXT,
  broker_name TEXT,
  buyer_id TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  offer_price NUMERIC NOT NULL DEFAULT 0,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, property_id)
);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  title TEXT NOT NULL,
  broker_id TEXT NOT NULL,
  broker_name TEXT NOT NULL,
  party_a_name TEXT NOT NULL,
  party_b_name TEXT NOT NULL,
  scheduled_at TEXT NOT NULL,
  location_or_link TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  receipt_number TEXT NOT NULL UNIQUE,
  market TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  title TEXT NOT NULL,
  broker_id TEXT NOT NULL,
  broker_name TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  seeker_name TEXT NOT NULL,
  gross_amount NUMERIC NOT NULL DEFAULT 0,
  fee_percent NUMERIC NOT NULL DEFAULT 10,
  commission_amount NUMERIC NOT NULL DEFAULT 0,
  paid_amount NUMERIC NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  status TEXT NOT NULL DEFAULT 'active',
  agreement_summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  channel_key TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  recipient_label TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  target_role TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  target_name TEXT NOT NULL,
  target_role TEXT NOT NULL,
  author_name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
