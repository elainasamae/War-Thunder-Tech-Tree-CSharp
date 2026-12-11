-- Long-term replay statistics. The official archive keeps about two weeks of replays, so every
-- battle the site reads is kept here and later queries only fetch new battles.
-- Run once with a maintenance account (the runtime account has no CREATE privilege):
--   mysql -u <maintenance user> -p wt_accounts < battle-history-schema.sql
CREATE TABLE IF NOT EXISTS replay_battles (
  user_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  replay_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nickname VARCHAR(64) NOT NULL,
  nickname_lower VARCHAR(64) NOT NULL,
  start_time INT UNSIGNED NOT NULL,
  -- The replay list row and the validated scoreboard (no cookie or upstream body).
  item JSON NOT NULL,
  performance JSON NOT NULL,
  details_complete TINYINT NOT NULL DEFAULT 0,
  -- Kills by target class per vehicle, parsed from the replay events.
  vehicle_stats JSON NULL,
  stats_complete TINYINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, replay_id),
  KEY replay_battles_nickname (nickname_lower, replay_id),
  KEY replay_battles_time (user_id, start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
