"use client";

import { X } from "lucide-react";
import { ROMANTIC_EMOJIS, type RomanticEmoji } from "@/lib/types";

interface EmojiTrayProps {
  onSendEmoji: (emoji: RomanticEmoji) => void;
  onClose?: () => void;
  compact?: boolean;
}

export function EmojiTray({ onSendEmoji, onClose, compact = false }: EmojiTrayProps) {
  return (
    <div
      className={`animate-soft-pop rounded-[22px] border border-[#F7C2D6] bg-white/96 shadow-[0_18px_46px_rgba(185,28,99,0.22)] backdrop-blur-xl ${
        compact ? "p-2.5" : "p-3.5"
      }`}
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#9D174D]">
          Send Love Reaction ✨
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close emoji panel"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#FFF0F6] text-[#9D174D] hover:bg-[#FFE0EC]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-6">
        {ROMANTIC_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSendEmoji(emoji)}
            aria-label={`Send ${emoji} reaction`}
            className="flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-[#FFF6FA] text-2xl transition-all duration-150 hover:scale-115 hover:bg-[#FFE3EF] active:scale-90"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
