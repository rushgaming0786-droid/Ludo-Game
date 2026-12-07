import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { emitRoomEvent } from "@/lib/realtime";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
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
      return NextResponse.json({ ok: false }, { status: 401 });
    }

    const [room] = await db.select().from(rooms).where(eq(rooms.code, code)).limit(1);
    if (!room) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }

    const role = resolvePlayerRole(room, token);
    if (!role) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }

    const now = new Date();
    const wasOffline =
      role === "mr"
        ? !room.mrLastSeenAt || now.getTime() - room.mrLastSeenAt.getTime() > 24_000 || room.mrLeft
        : !room.mrsLastSeenAt || now.getTime() - room.mrsLastSeenAt.getTime() > 24_000 || room.mrsLeft;

    await db
      .update(rooms)
      .set(
        role === "mr"
          ? { mrLastSeenAt: now, mrLeft: false }
          : { mrsLastSeenAt: now, mrsLeft: false }
      )
      .where(eq(rooms.id, room.id));

    if (wasOffline) {
      emitRoomEvent(room.code, { kind: "presence", at: Date.now() });
    }

    return NextResponse.json({ ok: true, serverTime: now.toISOString() });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
