"use client";

import type { PlayerRole } from "./types";

const ACTIVE_ROOM_KEY = "couple_ludo_active_room";
const SESSION_PREFIX = "couple_ludo_session_";
const LOCAL_PREFIX = "couple_ludo_local_";
const MUTE_KEY = "couple_ludo_muted";

export interface SavedSession {
  code: string;
  role: PlayerRole;
  token: string;
  savedAt: number;
}

export function saveRoomSession(code: string, role: PlayerRole, token: string): void {
  if (typeof window === "undefined") return;
  const upper = code.toUpperCase();
  const payload: SavedSession = { code: upper, role, token, savedAt: Date.now() };
  try {
    window.sessionStorage.setItem(`${SESSION_PREFIX}${upper}`, JSON.stringify(payload));
  } catch {
    // Ignore private mode errors
  }
  try {
    window.localStorage.setItem(`${LOCAL_PREFIX}${upper}`, JSON.stringify(payload));
    window.localStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRoomSession(code: string): SavedSession | null {
  if (typeof window === "undefined") return null;
  const upper = code.toUpperCase();
  // Prefer sessionStorage so two tabs in the same browser can play Mr. & Mrs. cleanly
  try {
    const rawSession = window.sessionStorage.getItem(`${SESSION_PREFIX}${upper}`);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as SavedSession;
      if (parsed?.token && parsed?.role) return parsed;
    }
  } catch {
    // Fallback to localStorage
  }
  // Fallback to localStorage for seamless reconnect after closing mobile browser
  try {
    const rawLocal = window.localStorage.getItem(`${LOCAL_PREFIX}${upper}`);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as SavedSession;
      if (parsed?.token && parsed?.role) return parsed;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function getLastActiveSession(): SavedSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (parsed?.code && parsed?.token && parsed?.role) return parsed;
  } catch {
    // Ignore
  }
  return null;
}

export function clearRoomSession(code: string): void {
  if (typeof window === "undefined") return;
  const upper = code.toUpperCase();
  try {
    window.sessionStorage.removeItem(`${SESSION_PREFIX}${upper}`);
  } catch {
    // Ignore
  }
  try {
    window.localStorage.removeItem(`${LOCAL_PREFIX}${upper}`);
    const last = getLastActiveSession();
    if (last?.code === upper) {
      window.localStorage.removeItem(ACTIVE_ROOM_KEY);
    }
  } catch {
    // Ignore
  }
}

export function getSavedMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSavedMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore
  }
}

/**
 * Build the clean, direct 1-tap auto-join invite URL for a private room.
 */
export function buildDirectJoinUrl(code: string): string {
  const upper = code.trim().toUpperCase();
  if (typeof window === "undefined") return `/join/${encodeURIComponent(upper)}`;
  return `${window.location.origin}/join/${encodeURIComponent(upper)}`;
}

/**
 * Extract a Room ID whether the user types "LOVE-4821" or pastes a full invite link.
 */
export function extractRoomCodeFromInput(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/(?:join|room)\/([A-Za-z0-9-]{4,16})/i);
  if (urlMatch?.[1]) {
    return urlMatch[1].toUpperCase();
  }
  const queryMatch = trimmed.match(/[?&]join=([A-Za-z0-9-]{4,16})/i);
  if (queryMatch?.[1]) {
    return queryMatch[1].toUpperCase();
  }
  const inlineCodeMatch = trimmed.match(/\b([A-Za-z]{4}-\d{4})\b/);
  if (inlineCodeMatch?.[1]) {
    return inlineCodeMatch[1].toUpperCase();
  }
  return trimmed.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
}

/**
 * Reliable copy helper with textarea fallback for Android WebViews & iframes.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.select();
    el.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Resize and center-crop a user-selected profile image file to a crisp 180x180 JPEG data URL.
 */
export async function resizeAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Image must be smaller than 10 MB");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
