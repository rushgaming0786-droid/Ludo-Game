import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { createInitialGameState, getOpponent } from "@/lib/ludo";
import { emitRoomEvent } from "@/lib/realtime";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeRoom,
} from "@/lib/server-utils";
import type { PlayerRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code: rawCode } = await context.params;
    const code = normalizeRoomCode(rawCode);
    const token = extractPlayerToken(req);

    if (!token) {
      return NextResponse.json({ error: "Missing player session" }, { status: 401 });
    }

    const result = await db.transaction(async (tx) => {
      const [room] = await tx
        .select()
        .from(rooms)
        .where(eq(rooms.code, code))
        .for("update");

      if (!room) {
        return { error: "Room not found", status: 404 as const };
      }

      const role = resolvePlayerRole(room, token);
      if (!role) {
        return { error: "Unauthorized player", status: 403 as const };
      }

      if (!room.mrToken || !room.mrsToken) {
        return { error: "Both players must be in the room to start a rematch", status: 409 as const };
      }

      // Alternate who rolls first — give runner-up first roll in the rematch!
      const prevWinner: PlayerRole = room.winner === "mrs" ? "mrs" : "mr";
      const nextStarter = getOpponent(prevWinner);
      const nextGameState = createInitialGameState(nextStarter, "rematch");
      const now = new Date();

      const [updated] = await tx
        .update(rooms)
        .set({
          status: "playing",
          winner: null,
          finishedAt: null,
          startedAt: now,
          matchCount: room.matchCount + 1,
          gameState: nextGameState,
          version: room.version + 1,
          updatedAt: now,
          mrLeft: false,
          mrsLeft: false,
          ...(role === "mr" ? { mrLastSeenAt: now } : { mrsLastSeenAt: now }),
        })
        .where(eq(rooms.id, room.id))
        .returning();

      return { status: 200 as const, room: updated, role };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    emitRoomEvent(result.room.code, {
      kind: "state",
      version: result.room.version,
      at: Date.now(),
    });

    return NextResponse.json({ room: serializeRoom(result.room, result.role) });
  } catch (err) {
    console.error("POST /api/rooms/[code]/rematch error:", err);
    return NextResponse.json({ error: "Could not start rematch" }, { status: 500 });
  }
}
