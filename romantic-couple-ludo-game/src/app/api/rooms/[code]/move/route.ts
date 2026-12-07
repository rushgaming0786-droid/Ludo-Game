import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { applyTokenMove } from "@/lib/ludo";
import { emitRoomEvent } from "@/lib/realtime";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeRoom,
} from "@/lib/server-utils";

export const dynamic = "force-dynamic";

const moveSchema = z.object({
  tokenIndex: z.number().int().min(0).max(3),
});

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

    const rawBody = await req.json().catch(() => ({}));
    const parsed = moveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid token index" }, { status: 400 });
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

      if (room.status !== "playing") {
        return { error: "Game is not currently playing", status: 409 as const };
      }

      const { nextState, winner, error } = applyTokenMove(
        room.gameState,
        role,
        parsed.data.tokenIndex
      );
      if (error) {
        return { error, status: 409 as const };
      }

      const now = new Date();
      const [updated] = await tx
        .update(rooms)
        .set({
          gameState: nextState,
          version: room.version + 1,
          updatedAt: now,
          ...(winner
            ? {
                status: "finished",
                winner,
                finishedAt: now,
                mrWins: winner === "mr" ? room.mrWins + 1 : room.mrWins,
                mrsWins: winner === "mrs" ? room.mrsWins + 1 : room.mrsWins,
              }
            : {}),
          ...(role === "mr" ? { mrLastSeenAt: now } : { mrsLastSeenAt: now }),
        })
        .where(eq(rooms.id, room.id))
        .returning();

      return { status: 200 as const, room: updated, role, winner };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    emitRoomEvent(result.room.code, {
      kind: "state",
      version: result.room.version,
      at: Date.now(),
    });

    return NextResponse.json({
      winner: result.winner,
      room: serializeRoom(result.room, result.role),
    });
  } catch (err) {
    console.error("POST /api/rooms/[code]/move error:", err);
    return NextResponse.json({ error: "Failed to move token" }, { status: 500 });
  }
}
