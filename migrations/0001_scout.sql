-- HEX Scout Hub: Cloudflare D1 schema (database name: hex-scout, binding: SCOUT_DB)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  pass_hash TEXT NOT NULL DEFAULT '',
  pass_salt TEXT NOT NULL DEFAULT '',
  pass_iters INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'invited',
  created_at INTEGER NOT NULL,
  last_login INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS invites (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'invite',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_invites_user ON invites(user_id);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  device TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS throttle (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  first_at INTEGER NOT NULL DEFAULT 0,
  until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  scout_id TEXT NOT NULL,
  claim_key TEXT NOT NULL,
  claim_until INTEGER NOT NULL DEFAULT 0,
  business TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_role TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  best_time TEXT NOT NULL DEFAULT '',
  setup TEXT NOT NULL DEFAULT '',
  pain TEXT NOT NULL DEFAULT '',
  devices TEXT NOT NULL DEFAULT '',
  temp TEXT NOT NULL DEFAULT 'cold',
  status TEXT NOT NULL DEFAULT 'new',
  next_step TEXT NOT NULL DEFAULT '',
  next_date TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  server_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  won_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_leads_scout ON leads(scout_id, server_at);
CREATE INDEX IF NOT EXISTS idx_leads_server ON leads(server_at);
CREATE INDEX IF NOT EXISTS idx_leads_claim ON leads(claim_key);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL,
  scout_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'note',
  text TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  server_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_acts_scout ON activities(scout_id, server_at);
CREATE INDEX IF NOT EXISTS idx_acts_server ON activities(server_at);

-- The pay statement Command Center worked out for each scout (opaque JSON, written only by the admin key).
CREATE TABLE IF NOT EXISTS statements (
  scout_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
