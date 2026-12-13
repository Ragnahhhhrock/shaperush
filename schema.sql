CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, score INTEGER NOT NULL, level INTEGER NOT NULL, cleared INTEGER NOT NULL, created INTEGER NOT NULL, ip TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_scores_score ON scores(score DESC, created ASC);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, started INTEGER NOT NULL, ip TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, mode TEXT NOT NULL DEFAULT 'endless', day TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_sessions_ip ON sessions(ip, started);
CREATE TABLE IF NOT EXISTS daily_scores (day TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, level INTEGER NOT NULL, cleared INTEGER NOT NULL, created INTEGER NOT NULL, ip TEXT NOT NULL, PRIMARY KEY (day, name));
CREATE INDEX IF NOT EXISTS idx_daily_score ON daily_scores(day, score DESC, created ASC);
CREATE TABLE IF NOT EXISTS group_scores (grp TEXT NOT NULL, day TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, level INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (grp, day, name));
CREATE INDEX IF NOT EXISTS idx_group_score ON group_scores(grp, day, score DESC);
-- Existing databases: the Worker adds sessions.mode and sessions.day automatically on first request (ensureSchema).
CREATE TABLE IF NOT EXISTS counter (id INTEGER PRIMARY KEY CHECK (id = 1), shapes INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO counter (id, shapes) VALUES (1, 0);
CREATE TABLE IF NOT EXISTS tally_ip (ip TEXT NOT NULL, hour INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (ip, hour));
CREATE TABLE IF NOT EXISTS recall_scores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, score INTEGER NOT NULL, rounds INTEGER NOT NULL, passed INTEGER NOT NULL, created INTEGER NOT NULL, ip TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_recall_score ON recall_scores(score DESC, created ASC);
