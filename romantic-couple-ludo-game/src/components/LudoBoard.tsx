"use client";

import { useState } from "react";
import {
  getCellOccupancyKey,
  getTokenBoardCoord,
  HOME_PROGRESS,
  SAFE_CELL_KEYS,
} from "@/lib/ludo";
import type { PlayerRole } from "@/lib/types";

interface LudoBoardProps {
  tokens: {
    mr: [number, number, number, number];
    mrs: [number, number, number, number];
  };
  currentTurn: PlayerRole;
  myRole: PlayerRole | null;
  phase: "roll" | "move";
  diceValue: number | null;
  validTokenIndices: number[];
  isAnimatingMove: boolean;
  hoppingToken: { role: PlayerRole; index: number } | null;
  captureFlash: { row: number; col: number; key: number } | null;
  onSelectToken: (tokenIndex: number) => void;
  mrName?: string;
  mrsName?: string;
}

function getStackOffset(indexInGroup: number, groupSize: number): {
  dx: number;
  dy: number;
  scale: number;
} {
  if (groupSize <= 1) return { dx: 0, dy: 0, scale: 1 };
  if (groupSize === 2) {
    const pairs = [
      { dx: -0.18, dy: -0.09 },
      { dx: 0.18, dy: 0.09 },
    ];
    return { ...pairs[indexInGroup % 2], scale: 0.78 };
  }
  if (groupSize === 3) {
    const triples = [
      { dx: 0, dy: -0.19 },
      { dx: -0.19, dy: 0.15 },
      { dx: 0.19, dy: 0.15 },
    ];
    return { ...triples[indexInGroup % 3], scale: 0.71 };
  }
  const quads = [
    { dx: -0.18, dy: -0.18 },
    { dx: 0.18, dy: -0.18 },
    { dx: -0.18, dy: 0.18 },
    { dx: 0.18, dy: 0.18 },
  ];
  return { ...quads[indexInGroup % 4], scale: 0.65 };
}

function SafeStarIcon({ light = false }: { light?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[62%] w-[62%] pointer-events-none select-none"
      fill={light ? "rgba(255,255,255,0.92)" : "#E2AD52"}
      stroke={light ? "rgba(255,255,255,0.4)" : "#C48A2D"}
      strokeWidth="1"
    >
      <path d="M12 2.4l2.75 5.57 6.15.9-4.45 4.34 1.05 6.12L12 16.44l-5.5 2.89 1.05-6.12L3.1 8.87l6.15-.9L12 2.4z" />
    </svg>
  );
}

function TokenPinSvg({
  role,
  finished,
}: {
  role: PlayerRole;
  finished: boolean;
}) {
  const isMr = role === "mr";
  const idPrefix = isMr ? "mrPawn" : "mrsPawn";

  return (
    <svg
      viewBox="0 0 40 48"
      className={`h-full w-full drop-shadow-[0_3px_4px_rgba(74,14,38,0.34)] ${
        finished ? "opacity-95" : ""
      }`}
    >
      <defs>
        <radialGradient id={`${idPrefix}Head`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor={isMr ? "#FF7C9C" : "#FFB5D7"} />
          <stop offset="48%" stopColor={isMr ? "#E6244C" : "#F44E92"} />
          <stop offset="100%" stopColor={isMr ? "#9A0D2E" : "#B0175D"} />
        </radialGradient>
        <linearGradient id={`${idPrefix}Rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor={isMr ? "#FFD2DE" : "#FFD9EC"} />
        </linearGradient>
      </defs>

      {/* Soft ground shadow ellipse */}
      <ellipse cx="20" cy="43" rx="12" ry="3.8" fill="rgba(58,21,37,0.22)" />

      {/* Outer pearl pin silhouette */}
      <path
        d="M20 42 C13 33 7 26.5 7 18 C7 10.2 12.8 4 20 4 C27.2 4 33 10.2 33 18 C33 26.5 27 33 20 42 Z"
        fill={`url(#${idPrefix}Rim)`}
        stroke={isMr ? "#9E0E30" : "#B0175D"}
        strokeWidth="1.6"
      />

      {/* Rich glossy ruby/pink jewel body */}
      <path
        d="M20 38.8 C14.4 31.2 9.5 25.4 9.5 18 C9.5 11.7 14.2 6.8 20 6.8 C25.8 6.8 30.5 11.7 30.5 18 C30.5 25.4 25.6 31.2 20 38.8 Z"
        fill={`url(#${idPrefix}Head)`}
      />

      {/* Specular gloss highlight */}
      <ellipse
        cx="15.2"
        cy="12.6"
        rx="3.3"
        ry="1.8"
        transform="rotate(-28 15.2 12.6)"
        fill="rgba(255,255,255,0.58)"
      />

      {/* Tiny pearl heart embedded in crown */}
      <path
        d="M20 24.4l-.92-.84C15.8 20.6 13.7 18.68 13.7 16.3c0-1.92 1.5-3.42 3.42-3.42 1.09 0 2.13.5 2.88 1.32.75-.82 1.79-1.32 2.88-1.32 1.92 0 3.42 1.5 3.42 3.42 0 2.38-2.1 4.3-5.38 7.26L20 24.4z"
        fill="rgba(255,255,255,0.94)"
      />
    </svg>
  );
}

export function LudoBoard({
  tokens,
  currentTurn,
  myRole,
  phase,
  diceValue,
  validTokenIndices,
  isAnimatingMove,
  hoppingToken,
  captureFlash,
  onSelectToken,
  mrName = "Mr. ❤️",
  mrsName = "Mrs. ❤️",
}: LudoBoardProps) {
  const [hoveredTokenIdx, setHoveredTokenIdx] = useState<number | null>(null);

  const isMyMovePhase =
    myRole !== null &&
    currentTurn === myRole &&
    phase === "move" &&
    diceValue !== null &&
    !isAnimatingMove;

  // Build individual track/arm cells excluding the 4 corner 6x6 yards and 3x3 center
  const trackCells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= 9;
      const inBottomLeft = r >= 9 && c < 6;
      const inBottomRight = r >= 9 && c >= 9;
      const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
      if (inTopLeft || inTopRight || inBottomLeft || inBottomRight || inCenter) {
        continue;
      }
      trackCells.push({ r, c });
    }
  }

  // Group all 8 tokens by cell occupancy for crisp stacking offsets
  const allTokens: Array<{
    role: PlayerRole;
    index: number;
    progress: number;
    key: string;
    occKey: string | null;
  }> = [];

  (["mr", "mrs"] as const).forEach((role) => {
    for (let i = 0; i < 4; i++) {
      const progress = tokens[role][i];
      allTokens.push({
        role,
        index: i,
        progress,
        key: `${role}-${i}`,
        occKey: getCellOccupancyKey(role, progress),
      });
    }
  });

  const occupancyMap = new Map<string, string[]>();
  for (const t of allTokens) {
    if (!t.occKey) continue;
    const list = occupancyMap.get(t.occKey) ?? [];
    list.push(t.key);
    occupancyMap.set(t.occKey, list);
  }

  // Optional subtle ghost destination preview for hovered or sole selectable token
  let previewCoord: [number, number] | null = null;
  if (isMyMovePhase && myRole && diceValue !== null) {
    const previewIdx =
      hoveredTokenIdx !== null && validTokenIndices.includes(hoveredTokenIdx)
        ? hoveredTokenIdx
        : validTokenIndices.length === 1
          ? validTokenIndices[0]
          : null;
    if (previewIdx !== null) {
      const curr = tokens[myRole][previewIdx];
      const next = curr === -1 ? 0 : curr + diceValue;
      if (next <= HOME_PROGRESS) {
        previewCoord = getTokenBoardCoord(myRole, previewIdx, next);
      }
    }
  }

  return (
    <div className="romantic-board-shadow relative aspect-square w-full select-none rounded-[22px] bg-gradient-to-br from-[#FFFFFF] via-[#FFF2F7] to-[#FBD6E6] p-[5px] sm:rounded-[26px] sm:p-[8px]">
      {/* Subtle decorative outer rose shimmer border */}
      <div className="relative h-full w-full overflow-hidden rounded-[17px] border-[1.5px] border-[#F0B9CE] bg-white sm:rounded-[20px]">
        {/* 15x15 Classic Ludo Grid */}
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: "repeat(15, minmax(0, 1fr))",
            gridTemplateRows: "repeat(15, minmax(0, 1fr))",
          }}
        >
          {/* TOP-LEFT 6x6: Mr. ❤️ (Red) Home Yard */}
          <div
            style={{ gridColumn: "1 / 7", gridRow: "1 / 7" }}
            className={`relative border-b border-r border-[#E7B6C8] bg-gradient-to-br from-[#F02E59] via-[#E11D48] to-[#B50F34] transition-all duration-300 ${
              currentTurn === "mr"
                ? "shadow-[inset_0_0_24px_rgba(255,255,255,0.42)]"
                : "opacity-[0.94]"
            }`}
          >
            {/* Subtle glowing active-turn border pulse */}
            {currentTurn === "mr" && (
              <div className="pointer-events-none absolute inset-[3px] rounded-[13px] border-2 border-white/80 animate-pulse" />
            )}

            {/* Yard Label */}
            <div className="pointer-events-none absolute inset-x-0 top-[3.5%] flex justify-center">
              <span className="rounded-full bg-white/95 px-2 py-[1px] text-[8.5px] font-extrabold tracking-tight text-[#A61131] shadow-sm sm:px-2.5 sm:text-[10.5px]">
                {mrName}
              </span>
            </div>

            {/* Inner crisp pearl-white pad with 4 exact circular token bases */}
            <div className="absolute inset-[16%] rounded-[14px] bg-gradient-to-br from-white to-[#FFF3F6] shadow-[inset_0_2px_6px_rgba(181,15,52,0.14),0_4px_12px_rgba(110,8,30,0.18)] sm:rounded-[18px]" />
            {[
              { top: "35%", left: "35%" },
              { top: "35%", left: "65%" },
              { top: "65%", left: "35%" },
              { top: "65%", left: "65%" },
            ].map((pos, idx) => (
              <div
                key={idx}
                style={{ top: pos.top, left: pos.left }}
                className="pointer-events-none absolute h-[20.5%] w-[20.5%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[#F6A5B8] bg-gradient-to-br from-[#FFE4EC] to-[#FFCBD8] shadow-[inset_0_2px_4px_rgba(181,15,52,0.18)]"
              />
            ))}
          </div>

          {/* TOP-RIGHT 6x6: Decorative Classic Romantic Quadrant (Champagne Pearl) */}
          <div
            style={{ gridColumn: "10 / 16", gridRow: "1 / 7" }}
            className="relative border-b border-l border-[#EFCCD9] bg-gradient-to-br from-[#FFF1E9] via-[#FCE6DC] to-[#F7D7CD]"
          >
            <div className="absolute inset-[16%] flex flex-col items-center justify-center rounded-[14px] border border-[#F3CFC3]/80 bg-gradient-to-br from-white/95 to-[#FFF7F3] shadow-[inset_0_2px_6px_rgba(217,155,56,0.1)] sm:rounded-[18px]">
              <svg
                viewBox="0 0 40 40"
                className="h-[46%] w-[46%] text-[#E8A598]/70"
                fill="currentColor"
              >
                <path d="M20 34.2l-2.1-1.9C10.2 25.4 5.2 20.8 5.2 15.2c0-4.6 3.6-8.2 8.2-8.2 2.6 0 5.1 1.2 6.6 3.2 1.5-2 4-3.2 6.6-3.2 4.6 0 8.2 3.6 8.2 8.2 0 5.6-5 10.2-12.7 17.1L20 34.2z" />
              </svg>
              <span className="mt-0.5 font-script text-[10px] font-bold text-[#B87D6F]/85 sm:text-[13px]">
                Forever
              </span>
            </div>
          </div>

          {/* BOTTOM-LEFT 6x6: Decorative Classic Romantic Quadrant (Petal Blush) */}
          <div
            style={{ gridColumn: "1 / 7", gridRow: "10 / 16" }}
            className="relative border-r border-t border-[#EFCCD9] bg-gradient-to-br from-[#FBEAF4] via-[#F7DCEB] to-[#F2CBE1]"
          >
            <div className="absolute inset-[16%] flex flex-col items-center justify-center rounded-[14px] border border-[#EFC3DA]/80 bg-gradient-to-br from-white/95 to-[#FFF6FB] shadow-[inset_0_2px_6px_rgba(219,39,119,0.08)] sm:rounded-[18px]">
              <svg
                viewBox="0 0 40 40"
                className="h-[46%] w-[46%] text-[#E69BC1]/75"
                fill="currentColor"
              >
                <path d="M20 34.2l-2.1-1.9C10.2 25.4 5.2 20.8 5.2 15.2c0-4.6 3.6-8.2 8.2-8.2 2.6 0 5.1 1.2 6.6 3.2 1.5-2 4-3.2 6.6-3.2 4.6 0 8.2 3.6 8.2 8.2 0 5.6-5 10.2-12.7 17.1L20 34.2z" />
              </svg>
              <span className="mt-0.5 font-script text-[10px] font-bold text-[#AC6689]/85 sm:text-[13px]">
                Together
              </span>
            </div>
          </div>

          {/* BOTTOM-RIGHT 6x6: Mrs. ❤️ (Pink) Home Yard */}
          <div
            style={{ gridColumn: "10 / 16", gridRow: "10 / 16" }}
            className={`relative border-l border-t border-[#E7B6C8] bg-gradient-to-br from-[#FF6CAB] via-[#F44E92] to-[#C8236A] transition-all duration-300 ${
              currentTurn === "mrs"
                ? "shadow-[inset_0_0_24px_rgba(255,255,255,0.44)]"
                : "opacity-[0.94]"
            }`}
          >
            {currentTurn === "mrs" && (
              <div className="pointer-events-none absolute inset-[3px] rounded-[13px] border-2 border-white/80 animate-pulse" />
            )}

            <div className="absolute inset-[16%] rounded-[14px] bg-gradient-to-br from-white to-[#FFF4FA] shadow-[inset_0_2px_6px_rgba(200,35,106,0.14),0_4px_12px_rgba(131,24,67,0.16)] sm:rounded-[18px]" />
            {[
              { top: "35%", left: "35%" },
              { top: "35%", left: "65%" },
              { top: "65%", left: "35%" },
              { top: "65%", left: "65%" },
            ].map((pos, idx) => (
              <div
                key={idx}
                style={{ top: pos.top, left: pos.left }}
                className="pointer-events-none absolute h-[20.5%] w-[20.5%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[#F7A9CC] bg-gradient-to-br from-[#FFE5F2] to-[#FFCBE4] shadow-[inset_0_2px_4px_rgba(200,35,106,0.18)]"
              />
            ))}

            {/* Yard Label */}
            <div className="pointer-events-none absolute inset-x-0 bottom-[3.5%] flex justify-center">
              <span className="rounded-full bg-white/95 px-2 py-[1px] text-[8.5px] font-extrabold tracking-tight text-[#B0175D] shadow-sm sm:px-2.5 sm:text-[10.5px]">
                {mrsName}
              </span>
            </div>
          </div>

          {/* ALL 72 PLAYABLE TRACK & HOME-COLUMN CELLS */}
          {trackCells.map(({ r, c }) => {
            const cellKey = `${r},${c}`;
            const isMrStart = r === 6 && c === 1;
            const isMrsStart = r === 8 && c === 13;
            const isMrHomeLane = r === 7 && c >= 1 && c <= 5;
            const isMrsHomeLane = r === 7 && c >= 9 && c <= 13;
            const isTopDecorLane = c === 7 && r >= 1 && r <= 5;
            const isBottomDecorLane = c === 7 && r >= 9 && r <= 13;
            const isMrTurnEntry = r === 7 && c === 0;
            const isMrsTurnEntry = r === 7 && c === 14;
            const isSafe = SAFE_CELL_KEYS.has(cellKey);

            let bgClass = "bg-white";
            if (isMrStart) {
              bgClass = "bg-gradient-to-br from-[#F1355F] to-[#D1163E]";
            } else if (isMrsStart) {
              bgClass = "bg-gradient-to-br from-[#FF6EAB] to-[#E0317A]";
            } else if (isMrHomeLane) {
              bgClass = "bg-gradient-to-r from-[#FFCFD9] to-[#FFA6BA]";
            } else if (isMrsHomeLane) {
              bgClass = "bg-gradient-to-l from-[#FFD4E8] to-[#FFA6CF]";
            } else if (isTopDecorLane) {
              bgClass = "bg-[#FFF5EE]";
            } else if (isBottomDecorLane) {
              bgClass = "bg-[#FDF1F7]";
            } else if (isSafe) {
              bgClass = "bg-gradient-to-br from-[#FFF9ED] to-[#FFEFF4]";
            }

            return (
              <div
                key={cellKey}
                style={{ gridColumn: c + 1, gridRow: r + 1 }}
                className={`relative flex items-center justify-center border-[0.5px] border-[#F0CFD9] ${bgClass}`}
              >
                {isMrStart && <SafeStarIcon light />}
                {isMrsStart && <SafeStarIcon light />}
                {!isMrStart && !isMrsStart && isSafe && <SafeStarIcon />}

                {/* Subtle home-column entry arrows */}
                {isMrTurnEntry && (
                  <svg
                    viewBox="0 0 16 16"
                    className="h-[58%] w-[58%] text-[#E6244C]"
                    fill="currentColor"
                  >
                    <path d="M5 3l6 5-6 5V3z" />
                  </svg>
                )}
                {isMrsTurnEntry && (
                  <svg
                    viewBox="0 0 16 16"
                    className="h-[58%] w-[58%] text-[#F44E92]"
                    fill="currentColor"
                  >
                    <path d="M11 3L5 8l6 5V3z" />
                  </svg>
                )}

                {/* Tiny heart accents in colored home lanes */}
                {(isMrHomeLane || isMrsHomeLane) && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none text-[7px] opacity-35 sm:text-[9px] ${
                      isMrHomeLane ? "text-[#9F1239]" : "text-[#9D174D]"
                    }`}
                  >
                    ♥
                  </span>
                )}
              </div>
            );
          })}

          {/* CENTER 3x3 HOME BOX with Classic Triangles & Mandatory Romantic Text */}
          <div
            style={{ gridColumn: "7 / 10", gridRow: "7 / 10" }}
            className="relative flex items-center justify-center overflow-visible border border-[#E6B3C7]"
          >
            {/* Classic 4-triangle diagonal background */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="triLeft" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#E6244C" />
                  <stop offset="100%" stopColor="#FF7596" />
                </linearGradient>
                <linearGradient id="triRight" x1="1" y1="0" x2="0" y2="0">
                  <stop offset="0%" stopColor="#F44E92" />
                  <stop offset="100%" stopColor="#FF97C5" />
                </linearGradient>
                <linearGradient id="triTop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FBE6DA" />
                  <stop offset="100%" stopColor="#FFF7F2" />
                </linearGradient>
                <linearGradient id="triBottom" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#F8D9EA" />
                  <stop offset="100%" stopColor="#FFF4F9" />
                </linearGradient>
              </defs>
              <polygon points="0,0 50,50 0,100" fill="url(#triLeft)" />
              <polygon points="100,0 100,100 50,50" fill="url(#triRight)" />
              <polygon points="0,0 100,0 50,50" fill="url(#triTop)" />
              <polygon points="0,100 50,50 100,100" fill="url(#triBottom)" />
              <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
              <line x1="100" y1="0" x2="0" y2="100" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
            </svg>

            {/* Luminous Frosted Pearl Centerpiece displaying exact required romantic text */}
            <div className="center-love-glow pointer-events-none relative z-[4] flex h-[84%] w-[86%] flex-col items-center justify-center rounded-[12px] border border-[#F7B6CF]/95 bg-white/92 px-1 text-center backdrop-blur-[3px] sm:rounded-[14px]">
              <p className="font-script text-[10px] font-bold leading-[1.05] tracking-[0.01em] text-[#A61131] drop-shadow-[0_1px_0_rgba(255,255,255,0.95)] min-[380px]:text-[11px] sm:text-[14.5px] md:text-[16px]">
                I Love You Mushkan ❤️
              </p>
            </div>
          </div>
        </div>

        {/* Faint luminous romantic watermark across board center background (non-blocking) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center"
        >
          <div
            className="h-[34%] w-[34%] rounded-full blur-md"
            style={{
              background:
                "radial-gradient(circle, rgba(255,92,158,0.16) 0%, rgba(230,36,76,0.06) 50%, transparent 72%)",
            }}
          />
        </div>

        {/* Destination preview halo when player selects/hovers a movable token */}
        {previewCoord && myRole && (
          <div
            aria-hidden="true"
            style={{
              left: `${(previewCoord[1] / 15) * 100}%`,
              top: `${(previewCoord[0] / 15) * 100}%`,
            }}
            className="pointer-events-none absolute z-[12] h-[5.2%] w-[5.2%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed animate-ping"
          >
            <span
              className={`block h-full w-full rounded-full ${
                myRole === "mr" ? "bg-[#E6244C]/35" : "bg-[#F44E92]/35"
              }`}
            />
          </div>
        )}

        {/* Capture heart-burst flash */}
        {captureFlash && (
          <div
            key={captureFlash.key}
            aria-hidden="true"
            style={{
              left: `${(captureFlash.col / 15) * 100}%`,
              top: `${(captureFlash.row / 15) * 100}%`,
            }}
            className="animate-capture-burst pointer-events-none absolute z-40 flex h-[8%] w-[8%] items-center justify-center rounded-full border-2 border-[#E6244C] bg-[#FF5C9E]/25 text-base"
          >
            💘
          </div>
        )}

        {/* TOKENS OVERLAY LAYER (8 Luxury Heart-Crowned Pawns) */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {allTokens.map((t) => {
            const [baseRow, baseCol] = getTokenBoardCoord(t.role, t.index, t.progress);
            const group = t.occKey ? occupancyMap.get(t.occKey) ?? [t.key] : [t.key];
            const idxInGroup = group.indexOf(t.key);
            const { dx, dy, scale } = getStackOffset(idxInGroup, group.length);

            const isFinished = t.progress === HOME_PROGRESS;
            const isSelectable =
              isMyMovePhase &&
              t.role === myRole &&
              validTokenIndices.includes(t.index);
            const isHopping =
              hoppingToken?.role === t.role && hoppingToken?.index === t.index;

            const leftPct = ((baseCol + dx) / 15) * 100;
            const topPct = ((baseRow + dy) / 15) * 100;

            const baseSizePct = isFinished ? 4.4 : t.progress === -1 ? 7.4 : 6.7;
            const finalSizePct = baseSizePct * (isSelectable && group.length > 1 ? Math.max(scale, 0.84) : scale);

            return (
              <button
                key={t.key}
                type="button"
                disabled={!isSelectable}
                onClick={() => {
                  if (isSelectable) {
                    setHoveredTokenIdx(null);
                    onSelectToken(t.index);
                  }
                }}
                onMouseEnter={() => {
                  if (isSelectable) setHoveredTokenIdx(t.index);
                }}
                onMouseLeave={() => {
                  if (hoveredTokenIdx === t.index) setHoveredTokenIdx(null);
                }}
                aria-label={`${t.role === "mr" ? "Mr." : "Mrs."} token ${t.index + 1}${
                  isSelectable ? " — tap to move" : ""
                }`}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${finalSizePct}%`,
                  height: `${finalSizePct * 1.18}%`,
                  zIndex: isHopping ? 45 : isSelectable ? 35 : t.role === currentTurn ? 24 : 20,
                  transition: isHopping
                    ? "left 115ms ease-out, top 115ms ease-out, transform 115ms ease-out"
                    : "left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms ease, height 200ms ease",
                }}
                className={`absolute flex items-center justify-center focus:outline-none ${
                  isSelectable
                    ? "token-ready-bounce pointer-events-auto cursor-pointer"
                    : "pointer-events-none -translate-x-1/2 -translate-y-1/2"
                }`}
              >
                {/* Generous invisible touch hitbox for effortless Android tapping */}
                {isSelectable && (
                  <span className="absolute -inset-3 rounded-full" />
                )}

                {/* Pulsing golden-rose selection halo */}
                {isSelectable && (
                  <>
                    <span
                      className={`token-ring-pulse pointer-events-none absolute -inset-[26%] rounded-full border-[2.5px] ${
                        t.role === "mr"
                          ? "border-[#E6244C] bg-[#FFE4EB]/40"
                          : "border-[#F44E92] bg-[#FFE4F2]/40"
                      }`}
                    />
                    <span className="pointer-events-none absolute -inset-[10%] rounded-full ring-2 ring-[#E7B966] shadow-[0_0_12px_rgba(231,185,102,0.85)]" />
                  </>
                )}

                <div
                  className={`h-full w-full transition-transform duration-100 ${
                    isHopping ? "-translate-y-2 scale-[1.22]" : "-translate-y-[8%]"
                  }`}
                >
                  <TokenPinSvg role={t.role} finished={isFinished} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
