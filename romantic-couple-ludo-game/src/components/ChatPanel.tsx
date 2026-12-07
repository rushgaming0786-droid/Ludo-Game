"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, Send, X } from "lucide-react";
import { PlayerAvatar } from "./PlayerAvatar";
import type { ChatMessageDTO, PlayerInfo, PlayerRole } from "@/lib/types";

interface ChatPanelProps {
  messages: ChatMessageDTO[];
  myRole: PlayerRole;
  players: { mr: PlayerInfo; mrs: PlayerInfo };
  onSendMessage: (body: string) => Promise<void>;
  onClose?: () => void;
  variant?: "docked" | "sheet";
}

const QUICK_LOVE_NOTES = [
  "I love you ❤️",
  "Miss you 😘",
  "Your turn love!",
  "Lucky 6! 😜",
  "Oh no! 🥺",
  "Love you Mushkan 💖",
];

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function ChatPanel({
  messages,
  myRole,
  players,
  onSendMessage,
  onClose,
  variant = "docked",
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSubmit = async (textOverride?: string) => {
    const text = (textOverride ?? draft).trim();
    if (!text || sending) return;
    setSending(true);
    try {
      if (!textOverride) setDraft("");
      await onSendMessage(text);
    } catch {
      if (!textOverride) setDraft(text);
    } finally {
      setSending(false);
    }
  };

  const partner = myRole === "mr" ? players.mrs : players.mr;

  return (
    <div
      className={`flex flex-col overflow-hidden bg-white/95 backdrop-blur-xl ${
        variant === "sheet"
          ? "h-[74dvh] max-h-[600px] w-full rounded-t-[28px] border-t border-[#F7C5D8] shadow-[0_-16px_48px_rgba(136,19,55,0.2)]"
          : "h-full rounded-[24px] border border-[#F7C5D8] shadow-[0_14px_38px_rgba(190,24,93,0.1)]"
      }`}
    >
      {/* Drag pill indicator for mobile sheet */}
      {variant === "sheet" && (
        <div className="flex justify-center pt-2.5">
          <span className="h-1 w-10 rounded-full bg-[#F3BDD2]" />
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#FCE0EB] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <PlayerAvatar
            role={partner.role}
            src={partner.avatar}
            alt={partner.name}
            size="sm"
            online={partner.online}
            showPresence={partner.joined}
          />
          <div>
            <h3 className="text-sm font-bold leading-tight text-[#3A1525]">
              Private Chat 💕
            </h3>
            <p className="text-[11px] font-medium text-[#8A5A6E]">
              {partner.joined
                ? partner.online
                  ? `${partner.name} is online now`
                  : `${partner.name} is reconnecting...`
                : "Waiting for your partner..."}
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FFF0F6] text-[#881337] transition hover:bg-[#FFE0EC]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Message list */}
      <div className="rose-scroll flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center px-4 text-center">
            <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE4EE] to-[#FFD1E3] text-[#E6244C]">
              <Heart className="h-5 w-5 fill-current" />
            </div>
            <p className="text-sm font-semibold text-[#5C243D]">
              Your private love chat
            </p>
            <p className="mt-1 text-xs text-[#8A5A6E]">
              Whisper sweet messages while playing Ludo together ❤️
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderRole === myRole;
            const isMr = msg.senderRole === "mr";
            const sender = isMr ? players.mr : players.mrs;
            return (
              <div
                key={msg.id}
                className={`animate-soft-pop flex items-end gap-2 ${
                  isMine ? "justify-end" : "justify-start"
                }`}
              >
                {!isMine && (
                  <PlayerAvatar
                    role={sender.role}
                    src={sender.avatar}
                    alt={sender.name}
                    size="xs"
                  />
                )}
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2 shadow-sm ${
                    isMr
                      ? isMine
                        ? "rounded-br-sm bg-gradient-to-br from-[#E6244C] to-[#C8163C] text-white"
                        : "rounded-bl-sm border border-[#FBC4D2] bg-[#FFF0F4] text-[#4C1124]"
                      : isMine
                        ? "rounded-br-sm bg-gradient-to-br from-[#F44E92] to-[#DB2777] text-white"
                        : "rounded-bl-sm border border-[#FBC7E0] bg-[#FFF0F8] text-[#501031]"
                  }`}
                >
                  <div
                    className={`mb-0.5 flex items-center gap-1.5 text-[10px] font-bold ${
                      isMine ? "text-white/80" : isMr ? "text-[#C8163C]" : "text-[#C2186A]"
                    }`}
                  >
                    <span>{sender.name}</span>
                    <span className="font-normal opacity-75">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="break-words text-[13px] leading-snug">{msg.body}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick romantic replies */}
      <div className="rose-scroll flex gap-1.5 overflow-x-auto border-t border-[#FCE6EF] bg-[#FFF9FB] px-3 py-2">
        {QUICK_LOVE_NOTES.map((note) => (
          <button
            key={note}
            type="button"
            disabled={sending}
            onClick={() => void handleSubmit(note)}
            className="shrink-0 cursor-pointer rounded-full border border-[#F7C6D9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#881337] transition hover:border-[#F44E92] hover:bg-[#FFF0F6] active:scale-95"
          >
            {note}
          </button>
        ))}
      </div>

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="flex items-center gap-2 border-t border-[#FCE0EB] bg-white px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={500}
          placeholder="Write something sweet..."
          className="flex-1 rounded-full border border-[#F4C4D8] bg-[#FFF7FA] px-4 py-2 text-sm text-[#3A1525] placeholder:text-[#A87A8E] focus:border-[#E6244C] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#E6244C] to-[#F44E92] text-white shadow-[0_6px_16px_rgba(230,36,76,0.3)] transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Send className="h-4 w-4 -translate-x-[1px]" />
        </button>
      </form>
    </div>
  );
}
