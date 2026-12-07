"use client";

import type { CSSProperties } from "react";

const FLOATING_HEARTS = [
  { left: "6%", top: "24%", size: 18, dur: "14s", delay: "0s", color: "#F9A8D4" },
  { left: "16%", top: "76%", size: 14, dur: "17s", delay: "2.2s", color: "#FDA4AF" },
  { left: "28%", top: "14%", size: 12, dur: "16s", delay: "5s", color: "#FBCFE8" },
  { left: "72%", top: "18%", size: 16, dur: "15s", delay: "1.4s", color: "#FDA4AF" },
  { left: "86%", top: "36%", size: 20, dur: "18s", delay: "3.6s", color: "#F9A8D4" },
  { left: "92%", top: "74%", size: 15, dur: "13s", delay: "0.8s", color: "#FECDD3" },
  { left: "44%", top: "86%", size: 13, dur: "19s", delay: "4.2s", color: "#FBCFE8" },
  { left: "62%", top: "82%", size: 16, dur: "15s", delay: "6.4s", color: "#FDA4AF" },
];

export function RomanticBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Ambient blush glow orbs */}
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#FFD1E3]/45 blur-3xl" />
      <div className="absolute -right-24 top-1/4 h-80 w-80 rounded-full bg-[#FFC8D7]/40 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-[#FFE2EE]/55 blur-3xl" />

      {/* Subtle drifting hearts */}
      {FLOATING_HEARTS.map((h, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          fill={h.color}
          className="animate-ambient-heart absolute opacity-0"
          style={
            {
              left: h.left,
              top: h.top,
              width: h.size,
              height: h.size,
              "--dur": h.dur,
              "--delay": h.delay,
            } as CSSProperties
          }
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      ))}
    </div>
  );
}
