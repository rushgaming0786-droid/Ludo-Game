import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { applyDiceRoll } from "@/lib/ludo";
import { emitRoomEvent } from "@/lib/realtime";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
  rollFairDice,
  serializeRoom,
} from "@/lib/server-utils";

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

      if (room.status !== "playing") {
        return {
          error:
            room.status === "waiting"
              ? "Wait for your partner to join first ❤️"
              : "This match has already ended!",
          status: 409 as const,
        };
      }

      const dice = rollFairDice();
      const { nextState, error } = applyDiceRoll(room.gameState, role, dice);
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
          ...(role === "mr" ? { mrLastSeenAt: now } : { mrsLastSeenAt: now }),
        })
        .where(eq(rooms.id, room.id))
        .returning();

      return { status: 200 as const, room: updated, role, dice };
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
      dice: result.dice,
      room: serializeRoom(result.room, result.role),
    });
  } catch (err) {
    console.error("POST /api/rooms/[code]/roll error:", err);
    return NextResponse.json({ error: "Failed to roll dice" }, { status: 500 });
  }
}
