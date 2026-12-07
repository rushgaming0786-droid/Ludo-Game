"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Heart,
  Loader2,
  MessageCircleHeart,
  RotateCcw,
  Sparkles,
  Users,
  Wifi,
} from "lucide-react";
import { RomanticBackground } from "./RomanticBackground";
import { PlayerAvatar } from "./PlayerAvatar";
import {
  clearRoomSession,
  extractRoomCodeFromInput,
  getLastActiveSession,
  resizeAvatarFile,
  saveRoomSession,
  type SavedSession,
} from "@/lib/client-storage";
import type { PlayerRole } from "@/lib/types";

export function WelcomeClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialJoinCode = searchParams.get("join")?.toUpperCase() ?? "";

  const [mode, setMode] = useState<"create" | "join">(
    initialJoinCode ? "join" : "create"
  );
  const [selectedRole, setSelectedRole] = useState<PlayerRole>("mr");
  const [roomCodeInput, setRoomCodeInput] = useState(initialJoinCode);
  const [customAvatar, setCustomAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<
    (SavedSession & { status: string }) | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Check if player has an active game they can seamlessly reconnect to
  useEffect(() => {
    const saved = getLastActiveSession();
    if (!saved) return;
    let cancelled = false;
    fetch(`/api/rooms/${encodeURIComponent(saved.code)}`, {
      headers: { "x-player-token": saved.token },
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const st = data?.room?.status;
        if (data?.room?.myRole && (st === "waiting" || st === "playing" || st === "finished")) {
          setActiveSession({ ...saved, status: st });
        } else if (st === "closed" || !data) {
          clearRoomSession(saved.code);
        }
      })
      .catch(() => {
        // Ignore offline check error
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await resizeAvatarFile(file);
      setCustomAvatar(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process photo");
    }
  };

  const handleCreateRoom = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: selectedRole,
          avatar: customAvatar ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not create room");
      }
      saveRoomSession(data.code, data.role, data.playerToken);
      router.push(`/room/${encodeURIComponent(data.code)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room");
      setLoading(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = extractRoomCodeFromInput(roomCodeInput);
    if (!cleaned) {
      setError("Please enter your partner's Room ID or paste the invite link ❤️");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(cleaned)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          avatar: customAvatar ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not join room");
      }
      saveRoomSession(data.code, data.role, data.playerToken);
      router.push(`/room/${encodeURIComponent(data.code)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room");
      setLoading(false);
    }
  };

  const mrAvatarSrc =
    selectedRole === "mr" && customAvatar ? customAvatar : "/images/avatar-mr.png";
  const mrsAvatarSrc =
    selectedRole === "mrs" && customAvatar ? customAvatar : "/images/avatar-mrs.png";

  return (
    <main className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-6 sm:py-10">
      <RomanticBackground />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleAvatarUpload(e)}
        className="hidden"
      />

      <div className="w-full max-w-[440px] space-y-4">
        {/* Hero Header */}
        <header className="flex flex-col items-center text-center">
          <div className="relative mb-3.5 h-24 w-24 overflow-hidden rounded-[26px] border-2 border-white shadow-[0_14px_34px_rgba(230,36,76,0.22)] sm:h-28 sm:w-28">
            <Image
              src="/images/couple-hero.png"
              alt="Ruby red and blush pink couple Ludo dice and heart pawns"
              fill
              sizes="112px"
              priority
              className="object-cover"
            />
            <div className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-[#F9B8D5]/60" />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F7C6D9] bg-white/85 px-3 py-1 text-[11px] font-bold tracking-wide text-[#B0175D] shadow-sm backdrop-blur-sm">
            <Sparkles className="h-3 w-3 text-[#E7B966]" />
            Online Couple Ludo
          </div>

          <h1 className="mt-2 font-serif text-[32px] font-extrabold leading-tight tracking-tight text-[#3A1525] sm:text-4xl">
            Mr.{" "}
            <span className="inline-block animate-heartbeat text-[#E6244C]">
              ❤️
            </span>{" "}
            Mrs.
          </h1>
          <p className="mt-0.5 font-script text-[24px] font-bold leading-none text-[#D81B4A] sm:text-[28px]">
            I Love You Mushkan ❤️
          </p>
          <p className="mt-2 max-w-[320px] text-xs leading-relaxed text-[#7A4B5F] sm:text-[13px]">
            Play together in real time from any two phones, no matter how many
            miles apart.
          </p>
        </header>

        {/* Seamless Reconnect Card if active session exists */}
        {activeSession && (
          <div className="animate-soft-pop flex items-center justify-between gap-3 rounded-2xl border border-[#F49AC0] bg-gradient-to-r from-[#FFF0F6] to-[#FFE4EE] px-4 py-3 shadow-sm">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B91036]">
                Active Game Found 💕
              </p>
              <p className="truncate text-xs font-semibold text-[#3A1525]">
                Room <span className="font-mono font-bold">{activeSession.code}</span>{" "}
                as {activeSession.role === "mr" ? "Mr. ❤️" : "Mrs. ❤️"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                saveRoomSession(
                  activeSession.code,
                  activeSession.role,
                  activeSession.token
                );
                router.push(`/room/${encodeURIComponent(activeSession.code)}`);
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6244C] to-[#F44E92] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Rejoin
            </button>
          </div>
        )}

        {/* Main Glass Action Card */}
        <section className="romantic-glass rounded-[28px] p-5 sm:p-6">
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#FCE7F0]/80 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("create");
                setError(null);
              }}
              className={`cursor-pointer rounded-xl py-2.5 text-xs font-extrabold transition-all sm:text-[13px] ${
                mode === "create"
                  ? "bg-white text-[#A61131] shadow-[0_4px_12px_rgba(230,36,76,0.14)]"
                  : "text-[#7A4B5F] hover:text-[#3A1525]"
              }`}
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("join");
                setError(null);
              }}
              className={`cursor-pointer rounded-xl py-2.5 text-xs font-extrabold transition-all sm:text-[13px] ${
                mode === "join"
                  ? "bg-white text-[#B0175D] shadow-[0_4px_12px_rgba(244,78,146,0.15)]"
                  : "text-[#7A4B5F] hover:text-[#3A1525]"
              }`}
            >
              Join Room
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-3.5 rounded-xl border border-[#FDA4AF] bg-[#FFF1F2] px-3.5 py-2.5 text-center text-xs font-semibold text-[#9F1239]"
            >
              {error}
            </div>
          )}

          {mode === "create" ? (
            <div className="mt-5 space-y-4">
              <div>
                <p className="mb-2.5 text-center text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8A5A6E]">
                  Who is creating this room?
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {/* Mr. Card */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole("mr");
                      setCustomAvatar(null);
                    }}
                    className={`relative flex cursor-pointer flex-col items-center rounded-2xl border-2 p-3.5 transition-all ${
                      selectedRole === "mr"
                        ? "border-[#E6244C] bg-gradient-to-b from-[#FFF3F6] to-[#FFE2EA] shadow-[0_8px_20px_rgba(230,36,76,0.16)]"
                        : "border-[#F5D2E0] bg-white/80 hover:border-[#F2A6B8]"
                    }`}
                  >
                    <PlayerAvatar
                      role="mr"
                      src={mrAvatarSrc}
                      alt="Mr. ❤️"
                      size="lg"
                      active={selectedRole === "mr"}
                    />
                    <span className="mt-2 text-sm font-extrabold text-[#3A1525]">
                      Mr. ❤️
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#C8163C]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#E6244C]" />
                      Red Tokens
                    </span>
                  </button>

                  {/* Mrs. Card */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole("mrs");
                      setCustomAvatar(null);
                    }}
                    className={`relative flex cursor-pointer flex-col items-center rounded-2xl border-2 p-3.5 transition-all ${
                      selectedRole === "mrs"
                        ? "border-[#F44E92] bg-gradient-to-b from-[#FFF3F9] to-[#FFE2F0] shadow-[0_8px_20px_rgba(244,78,146,0.18)]"
                        : "border-[#F5D2E0] bg-white/80 hover:border-[#F5A8CA]"
                    }`}
                  >
                    <PlayerAvatar
                      role="mrs"
                      src={mrsAvatarSrc}
                      alt="Mrs. ❤️"
                      size="lg"
                      active={selectedRole === "mrs"}
                    />
                    <span className="mt-2 text-sm font-extrabold text-[#3A1525]">
                      Mrs. ❤️
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#C2186A]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F44E92]" />
                      Pink Tokens
                    </span>
                  </button>
                </div>
              </div>

              {/* Optional custom photo upload */}
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F3C2D6] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#7A3852] transition hover:bg-[#FFF0F6]"
                >
                  <Camera className="h-3.5 w-3.5 text-[#E6244C]" />
                  {customAvatar ? "Change my photo ✓" : "Upload my selfie (optional)"}
                </button>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleCreateRoom()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6244C] via-[#ED356A] to-[#F44E92] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_12px_28px_rgba(230,36,76,0.32)] transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating Private Room...
                  </>
                ) : (
                  <>
                    <Heart className="h-4 w-4 fill-current" />
                    Create Room &amp; Get Direct Link ❤️
                  </>
                )}
              </button>
              <p className="text-center text-[11px] text-[#8A5A6E]">
                Share on WhatsApp in 1 tap — your partner joins instantly!
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handleJoinRoom(e)} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="room-id-input"
                  className="mb-2 block text-center text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8A5A6E]"
                >
                  Room ID or Invite Link
                </label>
                <input
                  id="room-id-input"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={180}
                  value={roomCodeInput}
                  onChange={(e) =>
                    setRoomCodeInput(extractRoomCodeFromInput(e.target.value))
                  }
                  placeholder="LOVE-4821 or paste link"
                  className="w-full rounded-2xl border-2 border-[#F3C0D5] bg-[#FFF8FB] px-4 py-3.5 text-center font-mono text-2xl font-extrabold tracking-[0.14em] text-[#3A1525] placeholder:font-sans placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-[#C596AA] focus:border-[#F44E92] focus:bg-white focus:outline-none"
                />
                <p className="mt-2 text-center text-[11px] text-[#8A5A6E]">
                  Paste your partner&apos;s shared link or type the Room ID.
                </p>
              </div>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F3C2D6] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#7A3852] transition hover:bg-[#FFF0F6]"
                >
                  <Camera className="h-3.5 w-3.5 text-[#F44E92]" />
                  {customAvatar ? "Photo ready ✓" : "Add my photo (optional)"}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || !roomCodeInput.trim()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F44E92] via-[#ED356A] to-[#E6244C] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_12px_28px_rgba(244,78,146,0.34)] transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Joining Partner...
                  </>
                ) : (
                  <>
                    Join Room
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </section>

        {/* Minimal Romantic Feature Pills */}
        <footer className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-[#7A4B5F]">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-3 py-1 ring-1 ring-[#F5C9DB]">
            <Users className="h-3 w-3 text-[#E6244C]" />
            2 Players Only
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-3 py-1 ring-1 ring-[#F5C9DB]">
            <Wifi className="h-3 w-3 text-emerald-600" />
            Real-Time Sync
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-3 py-1 ring-1 ring-[#F5C9DB]">
            <MessageCircleHeart className="h-3 w-3 text-[#F44E92]" />
            Chat &amp; Hearts
          </span>
        </footer>
      </div>
    </main>
  );
}
