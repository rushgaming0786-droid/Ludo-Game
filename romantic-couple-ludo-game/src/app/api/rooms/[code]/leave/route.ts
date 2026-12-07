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

    const updatedCode = await db.transaction(async (tx) => {
      const [room] = await tx
        .select()
        .from(rooms)
        .where(eq(rooms.code, code))
        .for("update");

      if (!room) return null;

      const role = resolvePlayerRole(room, token);
      if (!role) return null;

      const nextMrLeft = role === "mr" ? true : room.mrLeft;
      const nextMrsLeft = role === "mrs" ? true : room.mrsLeft;
      const bothLeft =
        (nextMrLeft || !room.mrToken) && (nextMrsLeft || !room.mrsToken);

      const now = new Date();
      await tx
        .update(rooms)
        .set({
          mrLeft: nextMrLeft,
          mrsLeft: nextMrsLeft,
          status: bothLeft ? "closed" : room.status,
          version: room.version + 1,
          updatedAt: now,
        })
        .where(eq(rooms.id, room.id));

      return { code: room.code, version: room.version + 1 };
    });

    if (updatedCode) {
      emitRoomEvent(updatedCode.code, {
        kind: "state",
        version: updatedCode.version,
        at: Date.now(),
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
