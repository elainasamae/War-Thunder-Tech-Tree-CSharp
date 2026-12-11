-- War Thunder items on the Gaijin Market (/market/): prices sampled from trade.gaijin.net every 15
-- minutes. A tick is stored only when an item's lowest sell price, highest buy order or order counts
-- change; a run row per sampling holds the market index.
-- Run once with a maintenance account (the runtime account has no CREATE privilege):
--   mysql -u <maintenance user> -p wt_accounts < market-schema.sql
CREATE TABLE IF NOT EXISTS market_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  appid INT UNSIGNED NOT NULL,
  hash_name VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  name VARCHAR(255) NOT NULL,
  -- Rarity colour (hex) and icon URL as the market gives them.
  color VARCHAR(16) CHARACTER SET ascii NULL,
  icon VARCHAR(512) CHARACTER SET ascii NULL,
  first_seen INT UNSIGNED NOT NULL,
  last_seen INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY market_items_key (appid, hash_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS market_ticks (
  item_id INT UNSIGNED NOT NULL,
  ts INT UNSIGNED NOT NULL,
  -- Lowest sell price and highest buy order in GJN × 1e8; null when none is listed.
  price BIGINT UNSIGNED NULL,
  buy_price BIGINT UNSIGNED NULL,
  depth INT UNSIGNED NOT NULL,
  buy_depth INT UNSIGNED NOT NULL,
  PRIMARY KEY (item_id, ts),
  KEY market_ticks_ts (ts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS market_runs (
  ts INT UNSIGNED NOT NULL,
  items INT UNSIGNED NOT NULL,
  -- Equal-weight chained index of the lowest sell prices, 1000 at the first run.
  idx DOUBLE NOT NULL,
  up INT UNSIGNED NOT NULL,
  down INT UNSIGNED NOT NULL,
  flat INT UNSIGNED NOT NULL,
  seconds FLOAT NOT NULL,
  PRIMARY KEY (ts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
