import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { emitRoomEvent } from "@/lib/realtime";
import {
  extractPlayerToken,
  isValidAvatarInput,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeRoom,
} from "@/lib/server-utils";

export const dynamic = "force-dynamic";

const profileSchema = z.object({
  avatar: z.string(),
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
    const parsed = profileSchema.safeParse(rawBody);
    if (!parsed.success || !isValidAvatarInput(parsed.data.avatar)) {
      return NextResponse.json({ error: "Invalid profile image" }, { status: 400 });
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
    const [updated] = await db
      .update(rooms)
      .set({
        ...(role === "mr"
          ? { mrAvatar: parsed.data.avatar, mrLastSeenAt: now }
          : { mrsAvatar: parsed.data.avatar, mrsLastSeenAt: now }),
        version: room.version + 1,
        updatedAt: now,
      })
      .where(eq(rooms.id, room.id))
      .returning();

    emitRoomEvent(updated.code, {
      kind: "state",
      version: updated.version,
      at: Date.now(),
    });

    return NextResponse.json({ room: serializeRoom(updated, role) });
  } catch (err) {
    console.error("POST /api/rooms/[code]/profile error:", err);
    return NextResponse.json({ error: "Could not update photo" }, { status: 500 });
  }
}
