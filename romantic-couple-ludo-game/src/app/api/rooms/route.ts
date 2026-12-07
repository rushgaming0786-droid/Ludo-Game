import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { createInitialGameState } from "@/lib/ludo";
import {
  generatePlayerToken,
  generateRoomCode,
  isValidAvatarInput,
  serializeRoom,
} from "@/lib/server-utils";

export const dynamic = "force-dynamic";

const createRoomSchema = z.object({
  role: z.enum(["mr", "mrs"]).default("mr"),
  avatar: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json().catch(() => ({}));
    const parsed = createRoomSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const { role, avatar } = parsed.data;
    const validAvatar = isValidAvatarInput(avatar) ? avatar : undefined;

    // Generate a guaranteed unique room code
    let code = generateRoomCode();
    for (let attempt = 0; attempt < 8; attempt++) {
      const existing = await db
        .select({ id: rooms.id })
        .from(rooms)
        .where(eq(rooms.code, code))
        .limit(1);
      if (existing.length === 0) break;
      code = generateRoomCode();
    }

    const playerToken = generatePlayerToken();
    const now = new Date();
    const initialGameState = createInitialGameState("mr", "start");

    const [created] = await db
      .insert(rooms)
      .values({
        code,
        status: "waiting",
        creatorRole: role,
        mrToken: role === "mr" ? playerToken : null,
        mrsToken: role === "mrs" ? playerToken : null,
        mrName: "Mr. ❤️",
        mrsName: "Mrs. ❤️",
        mrAvatar: role === "mr" && validAvatar ? validAvatar : "/images/avatar-mr.png",
        mrsAvatar: role === "mrs" && validAvatar ? validAvatar : "/images/avatar-mrs.png",
        mrLastSeenAt: role === "mr" ? now : null,
        mrsLastSeenAt: role === "mrs" ? now : null,
        gameState: initialGameState,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json(
      {
        code: created.code,
        role,
        playerToken,
        room: serializeRoom(created, role),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/rooms error:", err);
    return NextResponse.json(
      { error: "Could not create room right now. Please try again." },
      { status: 500 }
    );
  }
}
