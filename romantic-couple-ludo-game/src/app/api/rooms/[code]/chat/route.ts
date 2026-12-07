import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { messages, rooms } from "@/db/schema";
import { emitRoomEvent } from "@/lib/realtime";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeMessage,
} from "@/lib/server-utils";

export const dynamic = "force-dynamic";

const chatSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(500, "Message is too long"),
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
    const parsed = chatSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 }
      );
    }

    const [room] = await db.select().from(rooms).where(eq(rooms.code, code)).limit(1);
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    if (room.status === "closed") {
      return NextResponse.json({ error: "Room is closed" }, { status: 410 });
    }

    const role = resolvePlayerRole(room, token);
    if (!role) {
      return NextResponse.json({ error: "Unauthorized player" }, { status: 403 });
    }

    const now = new Date();
    const [inserted] = await db
      .insert(messages)
      .values({
        roomId: room.id,
        senderRole: role,
        body: parsed.data.body,
        createdAt: now,
      })
      .returning();

    await db
      .update(rooms)
      .set({
        updatedAt: now,
        ...(role === "mr" ? { mrLastSeenAt: now } : { mrsLastSeenAt: now }),
      })
      .where(eq(rooms.id, room.id));

    emitRoomEvent(room.code, {
      kind: "chat",
      messageId: inserted.id,
      at: Date.now(),
    });

    return NextResponse.json({ message: serializeMessage(inserted) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/rooms/[code]/chat error:", err);
    return NextResponse.json({ error: "Could not send message" }, { status: 500 });
  }
}
