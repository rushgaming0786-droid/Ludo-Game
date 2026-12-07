"use client";

import type { CSSProperties } from "react";
import type { PlayerRole } from "@/lib/types";

interface Dice3DProps {
  value: number;
  rolling: boolean;
  canRoll: boolean;
  rollerRole: PlayerRole;
  size?: number;
  onRoll?: () => void;
  label?: string;
}

const FACE_ROTATIONS: Record<number, string> = {
  1: "rotateX(0deg) rotateY(0deg)",
  2: "rotateX(0deg) rotateY(-90deg)",
  3: "rotateX(-90deg) rotateY(0deg)",
  4: "rotateX(90deg) rotateY(0deg)",
  5: "rotateX(0deg) rotateY(90deg)",
  6: "rotateX(0deg) rotateY(180deg)",
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({
  face,
  isMr,
}: {
  face: number;
  isMr: boolean;
}) {
  const pips = PIP_LAYOUTS[face] ?? [4];
  const pipColor =
    face === 6 || face === 1
      ? isMr
        ? "bg-gradient-to-br from-[#FF4772] to-[#B91036]"
        : "bg-gradient-to-br from-[#FF6CAB] to-[#C2186A]"
      : "bg-gradient-to-br from-[#522036] to-[#2A0E1A]";

  const faceBg = isMr
    ? "bg-gradient-to-br from-white via-[#FFF7F9] to-[#FFE4EB] border border-[#F8B8C8]"
    : "bg-gradient-to-br from-white via-[#FFF7FB] to-[#FFE3F0] border border-[#F9BBD8]";

  return (
    <div className={`dice-face dice-face-${face} ${faceBg}`}>
      {Array.from({ length: 9 }).map((_, idx) => {
        const active = pips.includes(idx);
        return (
          <div key={idx} className="flex items-center justify-center">
            {active ? (
              face === 1 ? (
                <svg
                  viewBox="0 0 24 24"
                  className="h-[115%] w-[115%] drop-shadow-[0_1px_1px_rgba(159,18,57,0.3)]"
                  fill={isMr ? "#E6244C" : "#F44E92"}
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              ) : (
                <span
                  className={`block h-[82%] w-[82%] rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)] ${pipColor}`}
                />
              )
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function Dice3D({
  value,
  rolling,
  canRoll,
  rollerRole,
  size = 54,
  onRoll,
  label,
}: Dice3DProps) {
  const safeValue = value >= 1 && value <= 6 ? value : 6;
  const isMr = rollerRole === "mr";
  const isSix = !rolling && safeValue === 6;

  return (
    <button
      type="button"
      onClick={canRoll ? onRoll : undefined}
      disabled={!canRoll}
      aria-label={label ?? (canRoll ? "Roll dice" : `Dice showing ${safeValue}`)}
      className={`group relative flex flex-col items-center justify-center rounded-2xl p-2.5 transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6244C] ${
        canRoll
          ? isMr
            ? "cursor-pointer bg-gradient-to-br from-[#FFF0F4] to-[#FFD8E3] ring-2 ring-[#E6244C] shadow-[0_8px_24px_rgba(230,36,76,0.34)] hover:scale-[1.04] active:scale-95"
            : "cursor-pointer bg-gradient-to-br from-[#FFF0F7] to-[#FFD8EB] ring-2 ring-[#F44E92] shadow-[0_8px_24px_rgba(244,78,146,0.36)] hover:scale-[1.04] active:scale-95"
          : "cursor-default bg-white/80 ring-1 ring-[#F4CDDD] opacity-90"
      }`}
    >
      {/* Active pulsing halo when it is your turn to roll */}
      {canRoll && !rolling && (
        <span
          className={`pointer-events-none absolute -inset-1 rounded-[18px] opacity-40 blur-sm transition-opacity group-hover:opacity-70 ${
            isMr ? "bg-[#E6244C]/40" : "bg-[#F44E92]/40"
          }`}
        />
      )}

      {/* Golden sparkle badge on rolling 6 */}
      {isSix && (
        <span className="pointer-events-none absolute -right-1.5 -top-1.5 z-10 rounded-full bg-gradient-to-r from-[#E7B966] to-[#D99B38] px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-sm">
          6✨
        </span>
      )}

      <div
        className="dice-scene relative z-[1]"
        style={
          {
            width: size,
            height: size,
            "--dice-half": `${size / 2}px`,
          } as CSSProperties
        }
      >
        <div
          className={`dice-cube ${rolling ? "rolling" : ""}`}
          style={rolling ? undefined : { transform: FACE_ROTATIONS[safeValue] }}
        >
          <DiceFace face={1} isMr={isMr} />
          <DiceFace face={2} isMr={isMr} />
          <DiceFace face={3} isMr={isMr} />
          <DiceFace face={4} isMr={isMr} />
          <DiceFace face={5} isMr={isMr} />
          <DiceFace face={6} isMr={isMr} />
        </div>
      </div>

      {label && (
        <span
          className={`relative z-[1] mt-1.5 whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wider ${
            canRoll
              ? isMr
                ? "text-[#B91036]"
                : "text-[#B91C63]"
              : "text-[#8A5A6E]"
          }`}
        >
          {label}
        </span>
      )}
    </button>
  );
}
