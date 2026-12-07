import { NextResponse } from "next/server";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { messages, reactions, rooms } from "@/db/schema";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeMessage,
  serializeReaction,
  serializeRoom,
} from "@/lib/server-utils";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code: rawCode } = await context.params;
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      return NextResponse.json({ error: "Invalid Room ID" }, { status: 400 });
    }

    const [room] = await db.select().from(rooms).where(eq(rooms.code, code)).limit(1);
    if (!room) {
      return NextResponse.json(
        { error: "Room not found. Double-check the Room ID with your partner ❤️" },
        { status: 404 }
      );
    }

    const token = extractPlayerToken(req);
    const myRole = resolvePlayerRole(room, token);

    const url = new URL(req.url);
    const afterMessageId = Number(url.searchParams.get("afterMessageId") ?? "0") || 0;
    const afterReactionId = Number(url.searchParams.get("afterReactionId") ?? "0") || 0;

    // Only expose private chat messages to joined players
    let messageRows: (typeof messages.$inferSelect)[] = [];
    let reactionRows: (typeof reactions.$inferSelect)[] = [];

    if (myRole) {
      messageRows = await db
        .select()
        .from(messages)
        .where(
          afterMessageId > 0
            ? and(eq(messages.roomId, room.id), gt(messages.id, afterMessageId))
            : eq(messages.roomId, room.id)
        )
        .orderBy(asc(messages.id))
        .limit(200);

      if (afterReactionId > 0) {
        reactionRows = await db
          .select()
          .from(reactions)
          .where(and(eq(reactions.roomId, room.id), gt(reactions.id, afterReactionId)))
          .orderBy(asc(reactions.id))
          .limit(30);
      } else {
        const recent = await db
          .select()
          .from(reactions)
          .where(eq(reactions.roomId, room.id))
          .orderBy(desc(reactions.id))
          .limit(10);
        reactionRows = recent.reverse();
      }
    }

    return NextResponse.json({
      room: serializeRoom(room, myRole),
      messages: messageRows.map(serializeMessage),
      reactions: reactionRows.map(serializeReaction),
    });
  } catch (err) {
    console.error("GET /api/rooms/[code] error:", err);
    return NextResponse.json({ error: "Could not load room" }, { status: 500 });
  }
}
