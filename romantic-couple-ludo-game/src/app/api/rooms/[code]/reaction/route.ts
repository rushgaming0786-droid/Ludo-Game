import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reactions, rooms } from "@/db/schema";
import { emitRoomEvent } from "@/lib/realtime";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeReaction,
} from "@/lib/server-utils";
import { ROMANTIC_EMOJIS } from "@/lib/types";

export const dynamic = "force-dynamic";

const reactionSchema = z.object({
  emoji: z.enum(ROMANTIC_EMOJIS),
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
    const parsed = reactionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid emoji reaction" }, { status: 400 });
    }

    const [room] = await db.select().from(rooms).where(eq(rooms.code, code)).limit(1);
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const role = resolvePlayerRole(room, token);
    if (!role) {
      return NextResponse.json({ error: "Unauthorized player" }, { status: 403 });
    }

    const now = new Date();
    const [inserted] = await db
      .insert(reactions)
      .values({
        roomId: room.id,
        senderRole: role,
        emoji: parsed.data.emoji,
        createdAt: now,
      })
      .returning();

    await db
      .update(rooms)
      .set(role === "mr" ? { mrLastSeenAt: now } : { mrsLastSeenAt: now })
      .where(eq(rooms.id, room.id));

    emitRoomEvent(room.code, {
      kind: "reaction",
      reactionId: inserted.id,
      at: Date.now(),
    });

    return NextResponse.json({ reaction: serializeReaction(inserted) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/rooms/[code]/reaction error:", err);
    return NextResponse.json({ error: "Could not send reaction" }, { status: 500 });
  }
}
