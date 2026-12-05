import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const blacklistPlayers = sqliteTable('blacklist_players', {
  uid: text('uid').primaryKey(),
  nickname: text('nickname').notNull(),
  reason: text('reason').notNull(),
  evidence: text('evidence').notNull(),
  updatedAt: text('updated_at').notNull(),
  addedBy: text('added_by').notNull(),
});
export const blacklistOverrides = sqliteTable('blacklist_overrides', {
  uid: text('uid').primaryKey(),
  nickname: text('nickname').notNull(),
  aliases: text('aliases').notNull(),
  reason: text('reason').notNull(),
  evidence: text('evidence').notNull(),
  updatedAt: text('updated_at').notNull(),
  updatedBy: text('updated_by').notNull(),
  deleted: integer('deleted').notNull().default(0),
});
