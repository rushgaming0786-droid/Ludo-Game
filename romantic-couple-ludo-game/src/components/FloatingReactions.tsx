"use client";

import type { CSSProperties } from "react";
import type { PlayerRole } from "@/lib/types";
import { getPlayerLabel } from "@/lib/ludo";

export interface FloatingParticle {
  uid: string;
  emoji: string;
  leftPct: number;
  driftX: number;
  duration: number;
  delay: number;
  fontSize: number;
  peakScale: number;
  rotStart: number;
  rotMid: number;
  rotEnd: number;
}

export interface ReactionBanner {
  uid: string;
  senderRole: PlayerRole;
  emoji: string;
}

interface FloatingReactionsProps {
  particles: FloatingParticle[];
  banners: ReactionBanner[];
}

export function FloatingReactions({
  particles,
  banners,
}: FloatingReactionsProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* Subtle sender reaction pills */}
      <div className="absolute left-1/2 top-16 flex -translate-x-1/2 flex-col items-center gap-1.5">
        {banners.map((b) => (
          <div
            key={b.uid}
            className={`animate-soft-pop flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-lg backdrop-blur-md ${
              b.senderRole === "mr"
                ? "border-[#FDA4AF] bg-[#FFF0F4]/95 text-[#9F1239]"
                : "border-[#F9A8D4] bg-[#FFF0F8]/95 text-[#9D174D]"
            }`}
          >
            <span>{getPlayerLabel(b.senderRole)}</span>
            <span className="text-lg leading-none">{b.emoji}</span>
          </div>
        ))}
      </div>

      {/* Floating hearts and emoji bursts */}
      {particles.map((p) => (
        <span
          key={p.uid}
          className="animate-reaction-float absolute bottom-12 select-none drop-shadow-[0_6px_14px_rgba(230,36,76,0.28)]"
          style={
            {
              left: `${p.leftPct}%`,
              fontSize: `${p.fontSize}px`,
              "--drift-x": `${p.driftX}px`,
              "--float-dur": `${p.duration}s`,
              "--float-delay": `${p.delay}s`,
              "--peak-scale": p.peakScale,
              "--rot-start": `${p.rotStart}deg`,
              "--rot-mid": `${p.rotMid}deg`,
              "--rot-end": `${p.rotEnd}deg`,
            } as CSSProperties
          }
        >
          {p.emoji}
        </span>
      ))}
    </div>
  );
}
