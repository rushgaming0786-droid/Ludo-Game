"use client";

import { useEffect } from "react";
import confetti from "canvas-confetti";
import { Crown, Home, MessageCircleHeart, RotateCcw, Sparkles } from "lucide-react";
import { PlayerAvatar } from "./PlayerAvatar";
import type { PublicRoomState, RomanticEmoji } from "@/lib/types";

interface WinnerModalProps {
  room: PublicRoomState;
  messageCount: number;
  rematchLoading: boolean;
  onRematch: () => void;
  onOpenChat: () => void;
  onSendEmoji: (emoji: RomanticEmoji) => void;
  onGoHome: () => void;
}

const CELEBRATION_EMOJIS: RomanticEmoji[] = ["❤️", "😘", "🥰", "💋", "🌹", "🫂"];

function formatDuration(startIso: string | null, endIso: string | null): string {
  if (!startIso || !endIso) return "—";
  const diffSec = Math.max(
    1,
    Math.floor((new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000)
  );
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function WinnerModal({
  room,
  messageCount,
  rematchLoading,
  onRematch,
  onOpenChat,
  onSendEmoji,
  onGoHome,
}: WinnerModalProps) {
  const winnerRole = room.winner ?? "mr";
  const winner = room.players[winnerRole];
  const partnerRole = winnerRole === "mr" ? "mrs" : "mr";
  const partner = room.players[partnerRole];
  const isMeWinner = room.myRole === winnerRole;
  const stats = room.gameState.stats;

  useEffect(() => {
    const colors = ["#E6244C", "#FF5C9E", "#F9A8D4", "#E7B966", "#FFFFFF"];
    const fire = (originX: number, angle: number) => {
      void confetti({
        particleCount: 45,
        angle,
        spread: 62,
        origin: { x: originX, y: 0.65 },
        colors,
        ticks: 180,
      });
    };

    fire(0.15, 60);
    fire(0.85, 120);
    const t1 = setTimeout(() => {
      void confetti({
        particleCount: 60,
        spread: 100,
        origin: { x: 0.5, y: 0.35 },
        colors,
      });
    }, 450);

    return () => clearTimeout(t1);
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#3A1525]/45 p-4 backdrop-blur-md">
      <div className="animate-soft-pop relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[30px] border border-[#F7C2D6] bg-gradient-to-b from-white via-[#FFF7FA] to-[#FFEAF2] p-6 text-center shadow-[0_24px_64px_rgba(136,19,55,0.34)]">
        {/* Top crown badge */}
        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E7B966] to-[#D99B38] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-md">
          <Crown className="h-3.5 w-3.5" />
          Match #{room.matchCount} Complete
        </div>

        <h2 className="mt-3 font-serif text-[26px] font-bold leading-tight text-[#3A1525] sm:text-3xl">
          Congratulations, My Love! ❤️
        </h2>

        <p className="mt-1 font-script text-xl font-bold text-[#E6244C]">
          I Love You Mushkan ❤️
        </p>

        {/* Winner & Partner Portraits */}
        <div className="my-5 flex items-end justify-center gap-4">
          <div className="flex flex-col items-center opacity-90">
            <PlayerAvatar
              role={partner.role}
              src={partner.avatar}
              alt={partner.name}
              size="md"
            />
            <span className="mt-1 text-[11px] font-bold text-[#7A4B5F]">
              {partner.name}
            </span>
          </div>

          <div className="relative flex flex-col items-center">
            <Crown className="mb-1 h-7 w-7 fill-[#E7B966] text-[#C88A24] drop-shadow-sm animate-bounce" />
            <PlayerAvatar
              role={winner.role}
              src={winner.avatar}
              alt={winner.name}
              size="xl"
              active
            />
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#E6244C] to-[#F44E92] px-3 py-0.5 text-xs font-extrabold text-white shadow-sm">
              <Sparkles className="h-3 w-3" />
              {winner.name} Wins!
            </span>
          </div>
        </div>

        <p className="text-xs font-medium text-[#7A4B5F]">
          {isMeWinner
            ? "You claimed the crown — now send your partner a sweet kiss! 😘"
            : "Your sweetheart took this round — challenge them to a rematch! 💕"}
        </p>

        {/* Series Scoreboard */}
        <div className="mt-4 flex items-center justify-center gap-4 rounded-2xl border border-[#F7C6D9] bg-white/90 px-4 py-2.5 shadow-sm">
          <div className="text-center">
            <p className="text-[11px] font-bold text-[#C8163C]">Mr. ❤️</p>
            <p className="text-xl font-extrabold text-[#3A1525]">{room.mrWins}</p>
          </div>
          <span className="font-serif text-sm font-bold text-[#C78BA3]">— vs —</span>
          <div className="text-center">
            <p className="text-[11px] font-bold text-[#DB2777]">Mrs. ❤️</p>
            <p className="text-xl font-extrabold text-[#3A1525]">{room.mrsWins}</p>
          </div>
        </div>

        {/* Sweet Match Stats */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          <div className="rounded-xl bg-white/85 p-2 ring-1 ring-[#F9D3E2]">
            <p className="text-[10px] font-semibold text-[#8A5A6E]">Rolls</p>
            <p className="text-sm font-extrabold text-[#3A1525]">
              {stats.mrRolls + stats.mrsRolls}
            </p>
          </div>
          <div className="rounded-xl bg-white/85 p-2 ring-1 ring-[#F9D3E2]">
            <p className="text-[10px] font-semibold text-[#8A5A6E]">Sixes</p>
            <p className="text-sm font-extrabold text-[#E6244C]">
              {stats.mrSixes + stats.mrsSixes}
            </p>
          </div>
          <div className="rounded-xl bg-white/85 p-2 ring-1 ring-[#F9D3E2]">
            <p className="text-[10px] font-semibold text-[#8A5A6E]">Captures</p>
            <p className="text-sm font-extrabold text-[#DB2777]">
              {stats.mrCaptures + stats.mrsCaptures}
            </p>
          </div>
          <div className="rounded-xl bg-white/85 p-2 ring-1 ring-[#F9D3E2]">
            <p className="text-[10px] font-semibold text-[#8A5A6E]">Time</p>
            <p className="text-sm font-extrabold text-[#3A1525]">
              {formatDuration(room.startedAt, room.finishedAt)}
            </p>
          </div>
        </div>

        {/* Celebratory quick emoji bar */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {CELEBRATION_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => onSendEmoji(em)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#F7C6D9] bg-white text-xl shadow-sm transition hover:scale-115 hover:bg-[#FFF0F6] active:scale-90"
            >
              {em}
            </button>
          ))}
        </div>

        {/* Action buttons */}
        <div className="mt-5 space-y-2">
          <button
            type="button"
            disabled={rematchLoading}
            onClick={onRematch}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6244C] via-[#ED366C] to-[#F44E92] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_26px_rgba(230,36,76,0.34)] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
          >
            <RotateCcw className={`h-4 w-4 ${rematchLoading ? "animate-spin" : ""}`} />
            {rematchLoading ? "Starting Rematch..." : "Play Again Together ❤️"}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#F4C2D6] bg-white px-3 py-2.5 text-xs font-bold text-[#881337] transition hover:bg-[#FFF0F6]"
            >
              <MessageCircleHeart className="h-4 w-4 text-[#E6244C]" />
              Chat ({messageCount})
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#F4C2D6] bg-white px-3 py-2.5 text-xs font-bold text-[#7A4B5F] transition hover:bg-[#FFF0F6]"
            >
              <Home className="h-4 w-4" />
              Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
