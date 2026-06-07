-- ============================================================
-- Learning Center schema
-- Run this once on your Neon Postgres database
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'learner',
  color TEXT NOT NULL DEFAULT '#1f6feb',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS modules (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Incorporación',
  est_minutes INTEGER NOT NULL DEFAULT 10,
  landing JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_module_assignments (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, module_id)
);

CREATE TABLE IF NOT EXISTS module_items (
  id TEXT PRIMARY KEY,
  module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 0,
  video JSONB DEFAULT '{"kind":"none","youtubeId":"","label":""}',
  markdown TEXT DEFAULT '',
  test_type TEXT,
  mc_config JSONB,
  open_config JSONB,
  file_config JSONB
);

CREATE TABLE IF NOT EXISTS learner_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS test_results (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  mc_answers JSONB,
  mc_score_pct INTEGER,
  mc_passed BOOLEAN,
  mc_correct_count INTEGER,
  mc_total INTEGER,
  answer_text TEXT,
  file_name TEXT,
  file_size INTEGER,
  file_type TEXT,
  file_url TEXT,
  grade INTEGER,
  max_score INTEGER,
  feedback TEXT DEFAULT '',
  graded_at TIMESTAMPTZ,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_module_items_module_id ON module_items(module_id);
CREATE INDEX IF NOT EXISTS idx_learner_progress_user_id ON learner_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_test_results_user_id ON test_results(user_id);
CREATE INDEX IF NOT EXISTS idx_test_results_item_id ON test_results(item_id);
