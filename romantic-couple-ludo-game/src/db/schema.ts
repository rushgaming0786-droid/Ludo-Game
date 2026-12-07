import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import type { GameState } from "@/lib/types";

export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 16 }).notNull().unique(),
  status: varchar("status", { length: 16 }).notNull().default("waiting"),
  creatorRole: varchar("creator_role", { length: 8 }).notNull().default("mr"),
  mrToken: varchar("mr_token", { length: 64 }),
  mrsToken: varchar("mrs_token", { length: 64 }),
  mrName: varchar("mr_name", { length: 40 }).notNull().default("Mr. ❤️"),
  mrsName: varchar("mrs_name", { length: 40 }).notNull().default("Mrs. ❤️"),
  mrAvatar: text("mr_avatar").notNull().default("/images/avatar-mr.png"),
  mrsAvatar: text("mrs_avatar").notNull().default("/images/avatar-mrs.png"),
  mrLastSeenAt: timestamp("mr_last_seen_at", { withTimezone: true }),
  mrsLastSeenAt: timestamp("mrs_last_seen_at", { withTimezone: true }),
  mrLeft: boolean("mr_left").notNull().default(false),
  mrsLeft: boolean("mrs_left").notNull().default(false),
  gameState: jsonb("game_state").$type<GameState>().notNull(),
  version: integer("version").notNull().default(1),
  winner: varchar("winner", { length: 8 }),
  matchCount: integer("match_count").notNull().default(1),
  mrWins: integer("mr_wins").notNull().default(0),
  mrsWins: integer("mrs_wins").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    senderRole: varchar("sender_role", { length: 8 }).notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("messages_room_id_idx").on(table.roomId, table.id)]
);

export const reactions = pgTable(
  "reactions",
  {
    id: serial("id").primaryKey(),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    senderRole: varchar("sender_role", { length: 8 }).notNull(),
    emoji: varchar("emoji", { length: 16 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("reactions_room_id_idx").on(table.roomId, table.id)]
);

export type RoomRow = typeof rooms.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;
export type ReactionRow = typeof reactions.$inferSelect;
