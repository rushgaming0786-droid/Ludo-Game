"use client";

import { Camera } from "lucide-react";
import type { PlayerRole } from "@/lib/types";

interface PlayerAvatarProps {
  role: PlayerRole;
  src: string;
  alt: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  active?: boolean;
  online?: boolean;
  showPresence?: boolean;
  editable?: boolean;
  onEditClick?: () => void;
  className?: string;
}

const SIZE_MAP = {
  xs: "h-7 w-7",
  sm: "h-9 w-9",
  md: "h-11 w-11",
  lg: "h-16 w-16",
  xl: "h-24 w-24",
};

export function PlayerAvatar({
  role,
  src,
  alt,
  size = "md",
  active = false,
  online = false,
  showPresence = false,
  editable = false,
  onEditClick,
  className = "",
}: PlayerAvatarProps) {
  const isDefaultMr = src === "/images/avatar-mr.png";
  const ringStyle =
    role === "mr"
      ? active
        ? "ring-[3px] ring-[#E6244C] shadow-[0_0_16px_rgba(230,36,76,0.45)]"
        : "ring-2 ring-[#F8B4C4]"
      : active
        ? "ring-[3px] ring-[#F44E92] shadow-[0_0_16px_rgba(244,78,146,0.48)]"
        : "ring-2 ring-[#F9B8D5]";

  const content = (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} relative overflow-hidden rounded-full bg-[#FFE8F0] transition-all duration-300 ${ringStyle}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- supports uploaded base64 data URLs */}
        <img
          src={src}
          alt={alt}
          className={`h-full w-full object-cover ${isDefaultMr ? "scale-[1.12]" : "scale-[1.02]"}`}
          draggable={false}
        />
      </div>

      {showPresence && (
        <span
          title={online ? "Online now" : "Reconnecting..."}
          className={`absolute -bottom-0.5 -right-0.5 block rounded-full border-2 border-white ${
            size === "xs" || size === "sm" ? "h-2.5 w-2.5" : "h-3.5 w-3.5"
          } ${
            online
              ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]"
              : "bg-amber-400"
          }`}
        />
      )}

      {editable && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[#3A1525] text-white shadow-sm transition group-hover:scale-110">
          <Camera className="h-2.5 w-2.5" />
        </span>
      )}
    </div>
  );

  if (editable && onEditClick) {
    return (
      <button
        type="button"
        onClick={onEditClick}
        title="Change profile photo"
        className="group relative inline-flex cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E6244C]"
      >
        {content}
      </button>
    );
  }

  return content;
}
