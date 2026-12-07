import crypto from "node:crypto";
import type { MessageRow, ReactionRow, RoomRow } from "@/db/schema";
import type {
  ChatMessageDTO,
  PlayerRole,
  PublicRoomState,
  ReactionDTO,
  RoomStatus,
} from "./types";

const ONLINE_WINDOW_MS = 28_000;

export function generatePlayerToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function generateRoomCode(): string {
  const prefixes = ["LOVE", "ROSE", "DEAR", "KISS", "SOUL", "HUGS"];
  const prefix = prefixes[crypto.randomInt(0, prefixes.length)];
  const digits = crypto.randomInt(1000, 9999);
  return `${prefix}-${digits}`;
}

export function normalizeRoomCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (/^[A-Z]{4}\d{4}$/.test(cleaned)) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
  }
  return cleaned;
}

export function secureCompare(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function resolvePlayerRole(room: RoomRow, token: string | null | undefined): PlayerRole | null {
  if (!token) return null;
  if (secureCompare(room.mrToken, token)) return "mr";
  if (secureCompare(room.mrsToken, token)) return "mrs";
  return null;
}

export function extractPlayerToken(req: Request): string | null {
  const headerToken = req.headers.get("x-player-token")?.trim();
  if (headerToken) return headerToken;
  const url = new URL(req.url);
  const queryToken = url.searchParams.get("token")?.trim();
  return queryToken || null;
}

export function isValidAvatarInput(avatar: string | undefined): avatar is string {
  if (!avatar) return false;
  if (avatar === "/images/avatar-mr.png" || avatar === "/images/avatar-mrs.png") {
    return true;
  }
  // Allow safe client-resized JPEG/PNG/WEBP data URLs up to ~160KB
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar) &&
    avatar.length <= 220_000
  ) {
    return true;
  }
  return false;
}

export function rollFairDice(): number {
  return crypto.randomInt(1, 7);
}

export function serializeRoom(room: RoomRow, myRole: PlayerRole | null): PublicRoomState {
  const now = Date.now();
  const mrOnline = Boolean(
    room.mrToken &&
      !room.mrLeft &&
      room.mrLastSeenAt &&
      now - room.mrLastSeenAt.getTime() < ONLINE_WINDOW_MS
  );
  const mrsOnline = Boolean(
    room.mrsToken &&
      !room.mrsLeft &&
      room.mrsLastSeenAt &&
      now - room.mrsLastSeenAt.getTime() < ONLINE_WINDOW_MS
  );

  return {
    code: room.code,
    status: room.status as RoomStatus,
    creatorRole: (room.creatorRole === "mrs" ? "mrs" : "mr") as PlayerRole,
    version: room.version,
    winner: room.winner === "mr" || room.winner === "mrs" ? room.winner : null,
    matchCount: room.matchCount,
    mrWins: room.mrWins,
    mrsWins: room.mrsWins,
    startedAt: room.startedAt ? room.startedAt.toISOString() : null,
    finishedAt: room.finishedAt ? room.finishedAt.toISOString() : null,
    createdAt: room.createdAt.toISOString(),
    updatedAt: room.updatedAt.toISOString(),
    players: {
      mr: {
        role: "mr",
        name: room.mrName || "Mr. ❤️",
        avatar: room.mrAvatar || "/images/avatar-mr.png",
        joined: Boolean(room.mrToken),
        online: mrOnline,
        lastSeenAt: room.mrLastSeenAt ? room.mrLastSeenAt.toISOString() : null,
        left: room.mrLeft,
      },
      mrs: {
        role: "mrs",
        name: room.mrsName || "Mrs. ❤️",
        avatar: room.mrsAvatar || "/images/avatar-mrs.png",
        joined: Boolean(room.mrsToken),
        online: mrsOnline,
        lastSeenAt: room.mrsLastSeenAt ? room.mrsLastSeenAt.toISOString() : null,
        left: room.mrsLeft,
      },
    },
    gameState: room.gameState,
    myRole,
  };
}

export function serializeMessage(row: MessageRow): ChatMessageDTO {
  return {
    id: row.id,
    senderRole: row.senderRole === "mrs" ? "mrs" : "mr",
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializeReaction(row: ReactionRow): ReactionDTO {
  return {
    id: row.id,
    senderRole: row.senderRole === "mrs" ? "mrs" : "mr",
    emoji: row.emoji,
    createdAt: row.createdAt.toISOString(),
  };
}
