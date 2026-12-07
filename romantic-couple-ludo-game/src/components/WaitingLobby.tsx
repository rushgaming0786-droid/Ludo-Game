"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Heart,
  Link2,
  MessageCircle,
  Share2,
  Sparkles,
} from "lucide-react";
import { PlayerAvatar } from "./PlayerAvatar";
import { buildDirectJoinUrl, copyTextToClipboard } from "@/lib/client-storage";
import type { PublicRoomState } from "@/lib/types";

interface WaitingLobbyProps {
  room: PublicRoomState;
  onEditMyAvatar: () => void;
  onLeave: () => void;
}

export function WaitingLobby({
  room,
  onEditMyAvatar,
  onLeave,
}: WaitingLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [inviteUrl, setInviteUrl] = useState(`/join/${room.code}`);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setInviteUrl(buildDirectJoinUrl(room.code));
    });
    return () => {
      active = false;
    };
  }, [room.code]);

  const myRole = room.myRole ?? room.creatorRole;
  const me = room.players[myRole];
  const partnerRole = myRole === "mr" ? "mrs" : "mr";
  const partnerLabel = partnerRole === "mr" ? "Mr. ❤️" : "Mrs. ❤️";

  const inviteMessage = `Come play Couple Ludo with me! ❤️\nI Love You Mushkan ❤️\n\nTap this link to join & play directly:\n${inviteUrl}\n\n(Room ID: ${room.code})`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(inviteMessage)}`;

  const copyCode = async () => {
    const ok = await copyTextToClipboard(room.code);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const copyInviteLink = async () => {
    const url = buildDirectJoinUrl(room.code);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    }
  };

  const shareInvite = async () => {
    const url = buildDirectJoinUrl(room.code);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Mr. ❤️ Mrs. – I Love You Mushkan",
          text: `Come play Couple Ludo with me ❤️ Tap to join directly! (Room: ${room.code})`,
          url,
        });
        return;
      } catch {
        // User cancelled or unsupported — fall back to copy
      }
    }
    await copyInviteLink();
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center px-4 py-6">
      <div className="romantic-glass relative w-full overflow-hidden rounded-[30px] p-5 text-center sm:p-7">
        {/* Top bar */}
        <div className="mb-3.5 flex items-center justify-between">
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F5C7D9] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#7A3852] transition hover:bg-[#FFF0F6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Leave
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Room Active
          </span>
        </div>

        <p className="font-script text-xl font-bold text-[#E6244C]">
          I Love You Mushkan ❤️
        </p>
        <h1 className="mt-0.5 font-serif text-2xl font-bold text-[#3A1525] sm:text-[26px]">
          Waiting for your partner ❤️
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#7A4B5F] sm:text-[13px]">
          Send this direct link to {partnerLabel}. One tap &amp; they join right
          into the live Ludo board automatically!
        </p>

        {/* Dual Heart Connection Visual */}
        <div className="my-5 flex items-center justify-center gap-4">
          <div className="flex flex-col items-center gap-1.5">
            <PlayerAvatar
              role={me.role}
              src={me.avatar}
              alt={me.name}
              size="lg"
              active
              editable
              onEditClick={onEditMyAvatar}
            />
            <span className="text-xs font-extrabold text-[#3A1525]">
              {me.name}
            </span>
            <span className="rounded-full bg-[#FFE4EE] px-2 py-0.5 text-[10px] font-bold text-[#B91036]">
              Ready ✨
            </span>
          </div>

          <div className="flex flex-col items-center gap-1 pb-6">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F44E92] animate-bounce" />
              <Heart className="animate-heartbeat h-7 w-7 fill-[#E6244C] text-[#E6244C]" />
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#E6244C] animate-bounce"
                style={{ animationDelay: "0.25s" }}
              />
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#B06C88]">
              Connecting
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-[#F48CB6] bg-[#FFF4F9]">
              <Sparkles className="h-6 w-6 text-[#F44E92] animate-pulse" />
            </div>
            <span className="text-xs font-extrabold text-[#7A4B5F]">
              {partnerLabel}
            </span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200/80">
              Joining...
            </span>
          </div>
        </div>

        {/* DIRECT 1-TAP SHARE LINK CARD */}
        <div className="rounded-2xl border border-[#F7C2D6] bg-gradient-to-br from-[#FFF6F9] to-[#FFEAF2] p-4 shadow-inner">
          <div className="flex items-center justify-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-[#E6244C]" />
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#9D174D]">
              Direct Instant-Join Link
            </p>
          </div>

          {/* Clickable full URL display box */}
          <button
            type="button"
            onClick={() => void copyInviteLink()}
            title="Tap to copy direct join link"
            className="mt-2 flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#F3B9D0] bg-white px-3 py-2.5 text-left shadow-sm transition hover:border-[#E6244C] active:scale-[0.99]"
          >
            <span
              data-testid="direct-join-link"
              className="truncate font-mono text-[11.5px] font-semibold text-[#3A1525] sm:text-xs"
            >
              {inviteUrl}
            </span>
            <span
              className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                copiedLink
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-[#FFF0F6] text-[#B91036]"
              }`}
            >
              {copiedLink ? "Copied ✓" : "Copy"}
            </span>
          </button>

          {/* Primary 1-tap WhatsApp share */}
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1FA855] to-[#16A34A] px-4 py-3 text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(22,163,74,0.28)] transition hover:brightness-105 active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4 fill-current" />
            Share Directly on WhatsApp
          </a>

          {/* Copy Link + Native Share Sheet */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void copyInviteLink()}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6244C] to-[#F44E92] px-3 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(230,36,76,0.25)] transition hover:brightness-105 active:scale-95"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Link Copied!
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  Copy Link
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void shareInvite()}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#F3B9D0] bg-white px-3 py-2.5 text-xs font-bold text-[#881337] shadow-sm transition hover:bg-[#FFF0F6] active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5 text-[#E6244C]" />
              More Share
            </button>
          </div>

          {/* Secondary Room ID row */}
          <div className="mt-3 flex items-center justify-between border-t border-[#F4C4D7] pt-2.5">
            <div className="text-left">
              <p className="text-[9.5px] font-bold uppercase tracking-widest text-[#9D174D]/80">
                Or Room ID
              </p>
              <p
                data-testid="room-code-display"
                className="select-all font-mono text-lg font-extrabold tracking-[0.12em] text-[#3A1525]"
              >
                {room.code}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyCode()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#F3B9D0] bg-white px-3 py-2 text-[11px] font-bold text-[#881337] transition hover:bg-[#FFF0F6] active:scale-95"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy ID
                </>
              )}
            </button>
          </div>
        </div>

        <p className="mt-3.5 text-[11px] text-[#9A6A7E]">
          No code typing needed — tapping the link starts the game instantly ❤️
        </p>
      </div>
    </div>
  );
}
