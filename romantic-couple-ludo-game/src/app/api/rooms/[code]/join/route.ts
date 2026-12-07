import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { createInitialGameState } from "@/lib/ludo";
import { emitRoomEvent } from "@/lib/realtime";
import {
  generatePlayerToken,
  isValidAvatarInput,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeRoom,
} from "@/lib/server-utils";
import type { PlayerRole } from "@/lib/types";

export const dynamic = "force-dynamic";

const joinSchema = z.object({
  reconnectToken: z.string().optional(),
  avatar: z.string().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code: rawCode } = await context.params;
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      return NextResponse.json({ error: "Please enter a valid Room ID" }, { status: 400 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = joinSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid join request" }, { status: 400 });
    }

    const { reconnectToken, avatar } = parsed.data;
    const validAvatar = isValidAvatarInput(avatar) ? avatar : undefined;

    const result = await db.transaction(async (tx) => {
      const [room] = await tx
        .select()
        .from(rooms)
        .where(eq(rooms.code, code))
        .for("update");

      if (!room) {
        return { error: "Room not found. Check the Room ID with your partner ❤️", status: 404 as const };
      }
      if (room.status === "closed") {
        return { error: "This private room has ended. Create a new one together ❤️", status: 410 as const };
      }

      const now = new Date();

      // Reconnect existing player if token matches
      const existingRole = resolvePlayerRole(room, reconnectToken);
      if (existingRole) {
        const [updated] = await tx
          .update(rooms)
          .set({
            ...(existingRole === "mr"
              ? {
                  mrLastSeenAt: now,
                  mrLeft: false,
                  ...(validAvatar ? { mrAvatar: validAvatar } : {}),
                }
              : {
                  mrsLastSeenAt: now,
                  mrsLeft: false,
                  ...(validAvatar ? { mrsAvatar: validAvatar } : {}),
                }),
            version: room.version + 1,
            updatedAt: now,
          })
          .where(eq(rooms.id, room.id))
          .returning();

        return {
          status: 200 as const,
          room: updated,
          role: existingRole,
          playerToken: reconnectToken!,
          reconnected: true,
        };
      }

      // Join open second slot
      let assignedRole: PlayerRole | null = null;
      if (!room.mrToken) {
        assignedRole = "mr";
      } else if (!room.mrsToken) {
        assignedRole = "mrs";
      }

      if (!assignedRole) {
        return {
          error: "This private room already has both Mr. ❤️ and Mrs. ❤️ inside!",
          status: 409 as const,
        };
      }

      const newToken = generatePlayerToken();
      const startState = createInitialGameState("mr", "start");

      const [updated] = await tx
        .update(rooms)
        .set({
          status: "playing",
          startedAt: room.startedAt ?? now,
          ...(assignedRole === "mr"
            ? {
                mrToken: newToken,
                mrLastSeenAt: now,
                mrLeft: false,
                ...(validAvatar ? { mrAvatar: validAvatar } : {}),
              }
            : {
                mrsToken: newToken,
                mrsLastSeenAt: now,
                mrsLeft: false,
                ...(validAvatar ? { mrsAvatar: validAvatar } : {}),
              }),
          gameState: room.status === "waiting" ? startState : room.gameState,
          version: room.version + 1,
          updatedAt: now,
        })
        .where(eq(rooms.id, room.id))
        .returning();

      return {
        status: 200 as const,
        room: updated,
        role: assignedRole,
        playerToken: newToken,
        reconnected: false,
      };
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
      code: result.room.code,
      role: result.role,
      playerToken: result.playerToken,
      reconnected: result.reconnected,
      room: serializeRoom(result.room, result.role),
    });
  } catch (err) {
    console.error("POST /api/rooms/[code]/join error:", err);
    return NextResponse.json(
      { error: "Could not join room. Please try again." },
      { status: 500 }
    );
  }
}
