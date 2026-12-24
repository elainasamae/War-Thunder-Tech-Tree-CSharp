-- Monthly win-rate totals (/winrates/ and /api/stats/nation-winrates). Ground and air realistic
-- battles sampled from the official replay archive are summed per London calendar month; no battle is
-- kept, each one only adds to these rows.
-- Run once with a maintenance account (the runtime account has no CREATE privilege):
--   mysql -u <maintenance user> -p wt_accounts < winrate-schema.sql
CREATE TABLE IF NOT EXISTS winrate_monthly (
  -- ground | air
  mode VARCHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  -- YYYY-MM, London time
  month CHAR(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  -- battles: battles per whole room BR (in games); nation: wins and games per nation and whole room BR;
  -- br_battles and br_nation: separate counters for known individual BRs (bracket = BR * 10).
  -- Never add these to the whole-BR totals. Older samples may have only whole-BR counters.
  -- tank: wins and games per main battle tank from 12.0 (bracket 0); tank_battles: battles with one
  -- premium: the same per premium vehicle from 11.7 that is not counted as a tank (since 2026-12-24)
  kind VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  bracket TINYINT UNSIGNED NOT NULL,
  -- Nation code or vehicle id; empty for battle counts.
  item VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  wins INT UNSIGNED NOT NULL DEFAULT 0,
  games INT UNSIGNED NOT NULL DEFAULT 0,
  -- Tanks: the latest matchmaking rank seen (battle rating = rank / 3 + 1).
  vehicle_rank TINYINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (mode, month, kind, bracket, item)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
