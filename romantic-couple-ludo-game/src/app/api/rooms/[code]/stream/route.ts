import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { messages, reactions, rooms } from "@/db/schema";
import { subscribeRoomEvents } from "@/lib/realtime";
import {
  extractPlayerToken,
  normalizeRoomCode,
  resolvePlayerRole,
  serializeMessage,
  serializeReaction,
  serializeRoom,
} from "@/lib/server-utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const code = normalizeRoomCode(rawCode);
  const token = extractPlayerToken(req);

  const [initialRoom] = await db.select().from(rooms).where(eq(rooms.code, code)).limit(1);
  if (!initialRoom) {
    return new Response("Room not found", { status: 404 });
  }

  const myRole = resolvePlayerRole(initialRoom, token);
  const url = new URL(req.url);
  let lastMessageId = Number(url.searchParams.get("afterMessageId") ?? "0") || 0;
  let lastReactionId = Number(url.searchParams.get("afterReactionId") ?? "0") || 0;
  let lastVersion = initialRoom.version;

  // Mark player online right as stream opens
  if (myRole) {
    const now = new Date();
    await db
      .update(rooms)
      .set(myRole === "mr" ? { mrLastSeenAt: now } : { mrsLastSeenAt: now })
      .where(eq(rooms.id, initialRoom.id))
      .catch(() => undefined);
  }

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (eventName: string, data: unknown) => {
        if (closed) return;
        try {
          const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          closed = true;
        }
      };

      const pushDelta = async (forceRoom = false) => {
        if (closed) return;
        try {
          const [room] = await db.select().from(rooms).where(eq(rooms.code, code)).limit(1);
          if (!room) return;

          if (forceRoom || room.version !== lastVersion) {
            lastVersion = room.version;
            send("state", { room: serializeRoom(room, myRole) });
          }

          if (myRole) {
            const newMsgs = await db
              .select()
              .from(messages)
              .where(and(eq(messages.roomId, room.id), gt(messages.id, lastMessageId)))
              .orderBy(asc(messages.id))
              .limit(50);

            for (const m of newMsgs) {
              lastMessageId = Math.max(lastMessageId, m.id);
              send("chat", { message: serializeMessage(m) });
            }

            const newReacts = await db
              .select()
              .from(reactions)
              .where(and(eq(reactions.roomId, room.id), gt(reactions.id, lastReactionId)))
              .orderBy(asc(reactions.id))
              .limit(20);

            for (const r of newReacts) {
              lastReactionId = Math.max(lastReactionId, r.id);
              send("reaction", { reaction: serializeReaction(r) });
            }
          }
        } catch {
          // Transient DB hiccup; next tick or event will recover
        }
      };

      // Push initial snapshot immediately
      send("state", { room: serializeRoom(initialRoom, myRole) });
      if (myRole) {
        const initMsgs = await db
          .select()
          .from(messages)
          .where(and(eq(messages.roomId, initialRoom.id), gt(messages.id, lastMessageId)))
          .orderBy(asc(messages.id))
          .limit(100)
          .catch(() => []);
        if (initMsgs.length > 0) {
          lastMessageId = initMsgs[initMsgs.length - 1].id;
          send("messages", { messages: initMsgs.map(serializeMessage) });
        }
      }

      const unsubscribe = subscribeRoomEvents(code, (evt) => {
        if (evt.kind === "presence") {
          void pushDelta(true);
        } else {
          void pushDelta(false);
        }
      });

      // Keep-alive heartbeat + cross-worker safety check
      const heartbeatTimer = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          closed = true;
        }
      }, 15_000);

      const presenceTimer = setInterval(() => {
        void pushDelta(true);
      }, 12_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe();
        clearInterval(heartbeatTimer);
        clearInterval(presenceTimer);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      req.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
