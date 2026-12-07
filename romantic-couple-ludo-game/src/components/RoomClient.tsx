"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Heart,
  Loader2,
  MessageCircleHeart,
  Share2,
  SmilePlus,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { RomanticBackground } from "./RomanticBackground";
import { PlayerAvatar } from "./PlayerAvatar";
import { LudoBoard } from "./LudoBoard";
import { Dice3D } from "./Dice3D";
import { ChatPanel } from "./ChatPanel";
import { EmojiTray } from "./EmojiTray";
import {
  FloatingReactions,
  type FloatingParticle,
  type ReactionBanner,
} from "./FloatingReactions";
import { WaitingLobby } from "./WaitingLobby";
import { WinnerModal } from "./WinnerModal";
import {
  buildDirectJoinUrl,
  clearRoomSession,
  copyTextToClipboard,
  getRoomSession,
  getSavedMuted,
  resizeAvatarFile,
  saveRoomSession,
  setSavedMuted,
} from "@/lib/client-storage";
import {
  countFinishedTokens,
  countRemainingTokens,
  getTokenBoardCoord,
  HOME_PROGRESS,
  progressToGlobalIndex,
  SAFE_TRACK_INDICES,
} from "@/lib/ludo";
import { soundFx } from "@/lib/sounds";
import {
  HEART_BURST_EMOJIS,
  ROMANTIC_EMOJIS,
  type ChatMessageDTO,
  type PlayerInfo,
  type PlayerRole,
  type PublicRoomState,
  type ReactionDTO,
  type RomanticEmoji,
} from "@/lib/types";

interface RoomClientProps {
  initialCode: string;
  autoJoin?: boolean;
}

function TokenStatusPips({
  role,
  tokens,
}: {
  role: PlayerRole;
  tokens: [number, number, number, number];
}) {
  const remaining = countRemainingTokens(tokens);
  const finished = countFinishedTokens(tokens);
  const isMr = role === "mr";

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-1" aria-label={`${remaining} tokens remaining`}>
        {tokens.map((prog, idx) => {
          const isHome = prog === HOME_PROGRESS;
          const isOut = prog >= 0 && prog < HOME_PROGRESS;
          return (
            <span
              key={idx}
              title={
                isHome ? "Arrived Home 👑" : isOut ? "On Board" : "In Home Yard"
              }
              className={`block h-2.5 w-2.5 rounded-full transition-all ${
                isHome
                  ? "bg-gradient-to-br from-[#E7B966] to-[#C88A24] ring-1 ring-[#FDE68A]"
                  : isOut
                    ? isMr
                      ? "bg-[#E6244C] shadow-[0_0_5px_rgba(230,36,76,0.55)]"
                      : "bg-[#F44E92] shadow-[0_0_5px_rgba(244,78,146,0.55)]"
                    : isMr
                      ? "border border-[#E6244C]/60 bg-[#FFE4EC]"
                      : "border border-[#F44E92]/60 bg-[#FFE5F2]"
              }`}
            />
          );
        })}
      </div>
      <span className="text-[10.5px] font-bold text-[#7A4B5F]">
        {finished === 4 ? "All Home! 👑" : `${remaining} left`}
      </span>
    </div>
  );
}

export function RoomClient({ initialCode, autoJoin = false }: RoomClientProps) {
  const router = useRouter();
  const roomCode = initialCode.trim().toUpperCase();

  const [playerToken, setPlayerToken] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  const [room, setRoom] = useState<PublicRoomState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinAvatar, setJoinAvatar] = useState<string | null>(null);

  // Messages & unread tracking
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [desktopChatOpen, setDesktopChatOpen] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Emoji popover & floating animations
  const [emojiTrayOpen, setEmojiTrayOpen] = useState(false);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [banners, setBanners] = useState<ReactionBanner[]>([]);

  // Dice & hop-by-hop token animation state
  const [displayTokens, setDisplayTokens] = useState<{
    mr: [number, number, number, number];
    mrs: [number, number, number, number];
  }>({ mr: [-1, -1, -1, -1], mrs: [-1, -1, -1, -1] });
  const [diceRolling, setDiceRolling] = useState(false);
  const [displayedDice, setDisplayedDice] = useState(6);
  const [displayedRoller, setDisplayedRoller] = useState<PlayerRole>("mr");
  const [rollingRequestBusy, setRollingRequestBusy] = useState(false);
  const [movingRequestBusy, setMovingRequestBusy] = useState(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [hoppingToken, setHoppingToken] = useState<{
    role: PlayerRole;
    index: number;
  } | null>(null);
  const [captureFlash, setCaptureFlash] = useState<{
    row: number;
    col: number;
    key: number;
  } | null>(null);

  // UI feedback
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<
    "connecting" | "live" | "reconnecting"
  >("connecting");
  const [copiedCode, setCopiedCode] = useState(false);
  const [sharedLinkToast, setSharedLinkToast] = useState(false);
  const [autoJoinFailed, setAutoJoinFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rematchLoading, setRematchLoading] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  // Refs to prevent duplicate sounds/animations across SSE + polling
  const lastRollSeqRef = useRef<number>(-1);
  const lastEventSeqRef = useRef<number>(-1);
  const lastStatusRef = useRef<string | null>(null);
  const lastMessageIdRef = useRef<number>(0);
  const seenMessageIdsRef = useRef<Set<number>>(new Set());
  const seenReactionIdsRef = useRef<Set<number>>(new Set());
  const initialReactionsSeededRef = useRef(false);
  const mobileChatOpenRef = useRef(false);
  const desktopChatOpenRef = useRef(true);
  const mutedRef = useRef(false);
  const myRoleRef = useRef<PlayerRole | null>(null);
  const animationTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const diceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const joinAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const autoJoinAttemptedRef = useRef(false);

  useEffect(() => {
    mobileChatOpenRef.current = mobileChatOpen;
  }, [mobileChatOpen]);

  useEffect(() => {
    desktopChatOpenRef.current = desktopChatOpen;
  }, [desktopChatOpen]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  // Read client storage asynchronously on mount to hydrate saved session & mute state without SSR mismatch
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setMuted(getSavedMuted());
      const saved = getRoomSession(roomCode);
      if (saved?.token) {
        setPlayerToken(saved.token);
      }
      setSessionChecked(true);
    });
    return () => {
      active = false;
    };
  }, [roomCode]);

  const clearMoveTimers = useCallback(() => {
    for (const t of animationTimersRef.current) clearTimeout(t);
    animationTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearMoveTimers();
      if (diceTimerRef.current) clearTimeout(diceTimerRef.current);
    };
  }, [clearMoveTimers]);

  const showToastError = useCallback((msg: string) => {
    setActionError(msg);
    setTimeout(() => {
      setActionError((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Spawn floating hearts & romantic emoji particles
  const triggerReactionBurst = useCallback((reaction: ReactionDTO) => {
    if (seenReactionIdsRef.current.has(reaction.id)) return;
    seenReactionIdsRef.current.add(reaction.id);

    soundFx.emoji(mutedRef.current);

    const bannerUid = `b-${reaction.id}-${Date.now()}`;
    const newBanner: ReactionBanner = {
      uid: bannerUid,
      senderRole: reaction.senderRole,
      emoji: reaction.emoji,
    };
    setBanners((prev) => [...prev.slice(-2), newBanner]);
    setTimeout(() => {
      setBanners((prev) => prev.filter((b) => b.uid !== bannerUid));
    }, 2500);

    const isHeartBurst = HEART_BURST_EMOJIS.has(reaction.emoji);
    const count = isHeartBurst ? 13 : 6;
    const heartMix = [reaction.emoji, "❤️", "💖", "💕", reaction.emoji];

    const spawned: FloatingParticle[] = Array.from({ length: count }).map((_, i) => ({
      uid: `p-${reaction.id}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      emoji: isHeartBurst ? heartMix[i % heartMix.length] : reaction.emoji,
      leftPct: 12 + Math.random() * 76,
      driftX: (Math.random() - 0.5) * 110,
      duration: 2.1 + Math.random() * 1.4,
      delay: i * 0.085,
      fontSize: i === 0 ? 40 : 22 + Math.floor(Math.random() * 18),
      peakScale: i === 0 ? 1.35 : 1.05 + Math.random() * 0.3,
      rotStart: (Math.random() - 0.5) * 28,
      rotMid: (Math.random() - 0.5) * 32,
      rotEnd: (Math.random() - 0.5) * 36,
    }));

    setParticles((prev) => [...prev.slice(-32), ...spawned]);
    const ids = new Set(spawned.map((s) => s.uid));
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !ids.has(p.uid)));
    }, 4500);
  }, []);

  // Merge incoming chat messages cleanly without duplicates (synchronous ref tracking for React 19)
  const appendMessages = useCallback(
    (incoming: ChatMessageDTO[], markUnread: boolean) => {
      if (incoming.length === 0) return;
      const fresh: ChatMessageDTO[] = [];
      let addedFromPartner = 0;

      for (const m of incoming) {
        if (seenMessageIdsRef.current.has(m.id)) continue;
        seenMessageIdsRef.current.add(m.id);
        lastMessageIdRef.current = Math.max(lastMessageIdRef.current, m.id);
        fresh.push(m);
        if (markUnread && myRoleRef.current && m.senderRole !== myRoleRef.current) {
          addedFromPartner += 1;
        }
      }

      if (fresh.length === 0) return;

      setMessages((prev) => [...prev, ...fresh].sort((a, b) => a.id - b.id));

      if (addedFromPartner > 0) {
        soundFx.chat(mutedRef.current);
        const isDesktop =
          typeof window !== "undefined" && window.innerWidth >= 1024;
        const chatVisible = isDesktop
          ? desktopChatOpenRef.current || mobileChatOpenRef.current
          : mobileChatOpenRef.current;
        if (!chatVisible) {
          setUnreadCount((c) => c + addedFromPartner);
        }
      }
    },
    []
  );

  // Apply authoritative room update and run smooth dice/token animations
  const applyRoomUpdate = useCallback(
    (nextRoom: PublicRoomState, isInitial = false) => {
      myRoleRef.current = nextRoom.myRole;
      setRoom(nextRoom);
      const gs = nextRoom.gameState;

      // Partner joined chime!
      if (
        !isInitial &&
        lastStatusRef.current === "waiting" &&
        nextRoom.status === "playing"
      ) {
        soundFx.partnerJoined(mutedRef.current);
      }
      lastStatusRef.current = nextRoom.status;

      // First load — snap visuals cleanly without replaying old animations
      if (isInitial || lastEventSeqRef.current === -1) {
        lastRollSeqRef.current = gs.rollSeq;
        lastEventSeqRef.current = gs.lastEvent?.seq ?? 0;
        setDisplayTokens({
          mr: [...gs.tokens.mr] as [number, number, number, number],
          mrs: [...gs.tokens.mrs] as [number, number, number, number],
        });
        setDisplayedDice(gs.lastRolledValue ?? 6);
        setDisplayedRoller(gs.lastRolledBy ?? gs.currentTurn);
        if (gs.lastEvent?.message) {
          setStatusBanner(gs.lastEvent.message);
        }
        return;
      }

      // Detect new dice roll -> run realistic 3D tumbling animation on BOTH phones!
      if (gs.rollSeq > lastRollSeqRef.current && gs.lastRolledValue !== null) {
        lastRollSeqRef.current = gs.rollSeq;
        const rolledVal = gs.lastRolledValue;
        const roller = gs.lastRolledBy ?? gs.currentTurn;
        setDisplayedRoller(roller);
        setDiceRolling(true);
        soundFx.diceRoll(mutedRef.current);

        if (diceTimerRef.current) clearTimeout(diceTimerRef.current);
        diceTimerRef.current = setTimeout(() => {
          setDisplayedDice(rolledVal);
          setDiceRolling(false);
          if (rolledVal === 6) {
            soundFx.rolledSix(mutedRef.current);
          }
        }, 560);
      } else if (gs.rollSeq < lastRollSeqRef.current) {
        // Rematch reset!
        lastRollSeqRef.current = gs.rollSeq;
        setDiceRolling(false);
        setDisplayedDice(6);
        setDisplayedRoller(gs.currentTurn);
      }

      // Detect new game event
      const evt = gs.lastEvent;
      if (evt && evt.seq !== lastEventSeqRef.current) {
        lastEventSeqRef.current = evt.seq;
        setStatusBanner(evt.message);

        if (
          (evt.type === "move" || evt.type === "win") &&
          evt.tokenIndex !== undefined &&
          evt.fromProgress !== undefined &&
          evt.toProgress !== undefined
        ) {
          clearMoveTimers();
          const actor = evt.actor;
          const tIdx = evt.tokenIndex;
          const from = evt.fromProgress;
          const to = evt.toProgress;
          const capturedList = evt.captured ?? [];

          // Build intermediate steps
          const steps: number[] = [];
          if (from === -1) {
            steps.push(0);
          } else {
            for (let p = from + 1; p <= to; p++) {
              steps.push(p);
            }
          }

          // Keep captured opponent tokens visibly on square until attacker arrives
          const startTokens = {
            mr: [...gs.tokens.mr] as [number, number, number, number],
            mrs: [...gs.tokens.mrs] as [number, number, number, number],
          };
          startTokens[actor][tIdx] = from;
          for (const cap of capturedList) {
            startTokens[cap.role][cap.tokenIndex] = cap.fromProgress;
          }
          setDisplayTokens(startTokens);
          setIsAnimatingMove(true);

          const stepDelay = steps.length === 1 ? 160 : 120;
          steps.forEach((stepProg, i) => {
            const timer = setTimeout(() => {
              setHoppingToken({ role: actor, index: tIdx });
              setDisplayTokens((prev) => {
                const updated = {
                  mr: [...prev.mr] as [number, number, number, number],
                  mrs: [...prev.mrs] as [number, number, number, number],
                };
                updated[actor][tIdx] = stepProg;
                return updated;
              });
              soundFx.step(mutedRef.current, i);
            }, i * stepDelay + 15);
            animationTimersRef.current.push(timer);
          });

          const finishTimer = setTimeout(() => {
            setHoppingToken(null);
            setIsAnimatingMove(false);
            setDisplayTokens({
              mr: [...gs.tokens.mr] as [number, number, number, number],
              mrs: [...gs.tokens.mrs] as [number, number, number, number],
            });

            if (capturedList.length > 0) {
              const [r, c] = getTokenBoardCoord(actor, tIdx, to);
              setCaptureFlash({ row: r, col: c, key: Date.now() });
              soundFx.capture(mutedRef.current);
              setTimeout(() => setCaptureFlash(null), 700);
            } else if (evt.type === "win") {
              soundFx.win(mutedRef.current);
            } else if (evt.reachedHome) {
              soundFx.homeFinish(mutedRef.current);
            } else {
              const gIdx = progressToGlobalIndex(actor, to);
              if (gIdx !== null && SAFE_TRACK_INDICES.has(gIdx)) {
                soundFx.safeStar(mutedRef.current);
              }
            }
          }, steps.length * stepDelay + 95);
          animationTimersRef.current.push(finishTimer);
          return;
        }

        // Rematch or start resets board immediately
        if (evt.type === "rematch" || evt.type === "start") {
          clearMoveTimers();
          setIsAnimatingMove(false);
          setHoppingToken(null);
          setDisplayTokens({
            mr: [...gs.tokens.mr] as [number, number, number, number],
            mrs: [...gs.tokens.mrs] as [number, number, number, number],
          });
        }
      } else if (!isAnimatingMove) {
        setDisplayTokens({
          mr: [...gs.tokens.mr] as [number, number, number, number],
          mrs: [...gs.tokens.mrs] as [number, number, number, number],
        });
      }
    },
    [clearMoveTimers, isAnimatingMove]
  );

  // Full snapshot fetch (initial + reconnect fallback)
  const fetchSnapshot = useCallback(
    async (isInitial = false, tokenOverride?: string | null) => {
      const tok = tokenOverride !== undefined ? tokenOverride : playerToken;
      try {
        const params = new URLSearchParams();
        if (!isInitial && lastMessageIdRef.current > 0) {
          params.set("afterMessageId", String(lastMessageIdRef.current));
        }
        const maxSeenReact = seenReactionIdsRef.current.size
          ? Math.max(...Array.from(seenReactionIdsRef.current))
          : 0;
        if (!isInitial && maxSeenReact > 0) {
          params.set("afterReactionId", String(maxSeenReact));
        }

        const qs = params.toString();
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(roomCode)}${qs ? `?${qs}` : ""}`,
          {
            headers: tok ? { "x-player-token": tok } : {},
            cache: "no-store",
          }
        );

        const data = await res.json();
        if (!res.ok) {
          if (isInitial) setLoadError(data.error || "Room not found");
          return;
        }

        setLoadError(null);
        applyRoomUpdate(data.room as PublicRoomState, isInitial);

        if (Array.isArray(data.messages)) {
          appendMessages(data.messages as ChatMessageDTO[], !isInitial);
        }

        if (Array.isArray(data.reactions)) {
          const rList = data.reactions as ReactionDTO[];
          if (isInitial || !initialReactionsSeededRef.current) {
            initialReactionsSeededRef.current = true;
            for (const r of rList) seenReactionIdsRef.current.add(r.id);
          } else {
            for (const r of rList) triggerReactionBurst(r);
          }
        }
      } catch {
        if (isInitial) {
          setLoadError("Unable to connect. Please check your internet connection.");
        } else {
          setConnectionState("reconnecting");
        }
      }
    },
    [roomCode, playerToken, applyRoomUpdate, appendMessages, triggerReactionBurst]
  );

  // Initial load once sessionStorage/localStorage is checked
  useEffect(() => {
    if (!sessionChecked) return;
    const t = setTimeout(() => {
      void fetchSnapshot(true);
    }, 0);
    return () => clearTimeout(t);
  }, [sessionChecked, playerToken, fetchSnapshot]);

  // Real-time SSE connection with automatic reconnect + polling safety net
  useEffect(() => {
    if (!sessionChecked || !room || room.status === "closed") return;

    const params = new URLSearchParams();
    if (playerToken) params.set("token", playerToken);
    if (lastMessageIdRef.current > 0) {
      params.set("afterMessageId", String(lastMessageIdRef.current));
    }
    const maxReact = seenReactionIdsRef.current.size
      ? Math.max(...Array.from(seenReactionIdsRef.current))
      : 0;
    if (maxReact > 0) {
      params.set("afterReactionId", String(maxReact));
    }

    const url = `/api/rooms/${encodeURIComponent(roomCode)}/stream?${params.toString()}`;
    const es = new EventSource(url);

    es.onopen = () => {
      setConnectionState("live");
    };

    es.addEventListener("state", (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data) as {
          room: PublicRoomState;
        };
        if (parsed?.room) {
          setConnectionState("live");
          applyRoomUpdate(parsed.room, false);
        }
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener("messages", (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data) as {
          messages: ChatMessageDTO[];
        };
        if (Array.isArray(parsed?.messages)) {
          appendMessages(parsed.messages, true);
        }
      } catch {
        // Ignore
      }
    });

    es.addEventListener("chat", (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data) as {
          message: ChatMessageDTO;
        };
        if (parsed?.message) {
          appendMessages([parsed.message], true);
        }
      } catch {
        // Ignore
      }
    });

    es.addEventListener("reaction", (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data) as {
          reaction: ReactionDTO;
        };
        if (parsed?.reaction) {
          triggerReactionBurst(parsed.reaction);
        }
      } catch {
        // Ignore
      }
    });

    es.onerror = () => {
      setConnectionState("reconnecting");
    };

    // Lightweight backup sync every 4s for flaky cellular networks / proxies
    const pollInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchSnapshot(false);
      }
    }, 4000);

    const handleOnline = () => {
      setConnectionState("connecting");
      void fetchSnapshot(false);
    };
    const handleOffline = () => {
      setConnectionState("reconnecting");
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchSnapshot(false);
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      es.close();
      clearInterval(pollInterval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionChecked, roomCode, playerToken, Boolean(room), room?.status === "closed"]);

  // Presence heartbeat every 10s so both phones show live online green dot
  useEffect(() => {
    if (!playerToken || !room?.myRole || room.status === "closed") return;
    const ping = () => {
      fetch(`/api/rooms/${encodeURIComponent(roomCode)}/heartbeat`, {
        method: "POST",
        headers: { "x-player-token": playerToken },
      }).catch(() => undefined);
    };
    ping();
    const timer = setInterval(ping, 10_000);
    return () => clearInterval(timer);
  }, [playerToken, room?.myRole, room?.status, roomCode]);

  // Direct link join action
  const handleDirectJoin = useCallback(
    async (isAuto = false) => {
      setJoinLoading(true);
      setActionError(null);
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            avatar: isAuto ? undefined : joinAvatar ?? undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not join room");
        }
        saveRoomSession(data.code, data.role, data.playerToken);
        setPlayerToken(data.playerToken);
        lastEventSeqRef.current = -1;
        lastRollSeqRef.current = -1;
        seenMessageIdsRef.current.clear();
        initialReactionsSeededRef.current = false;
        if (typeof window !== "undefined") {
          window.history.replaceState(
            null,
            "",
            `/room/${encodeURIComponent(data.code)}`
          );
        }
        await fetchSnapshot(true, data.playerToken);
      } catch (err) {
        if (isAuto) setAutoJoinFailed(true);
        showToastError(err instanceof Error ? err.message : "Could not join room");
      } finally {
        setJoinLoading(false);
      }
    },
    [roomCode, joinAvatar, fetchSnapshot, showToastError]
  );

  // Clean URL if already-joined player opens /join/[code]
  useEffect(() => {
    if (!room?.myRole || typeof window === "undefined") return;
    if (window.location.pathname.startsWith("/join/")) {
      window.history.replaceState(
        null,
        "",
        `/room/${encodeURIComponent(room.code)}`
      );
    }
  }, [room?.myRole, room?.code]);

  // Automatic 1-tap join when partner visits direct share link (/join/[code])
  useEffect(() => {
    if (!autoJoin || !sessionChecked || !room || room.myRole) return;
    if (autoJoinAttemptedRef.current) return;
    if (room.status === "closed") return;
    const hasOpenSeat = !room.players.mr.joined || !room.players.mrs.joined;
    if (!hasOpenSeat) return;

    autoJoinAttemptedRef.current = true;
    const t = setTimeout(() => {
      void handleDirectJoin(true);
    }, 60);
    return () => clearTimeout(t);
  }, [autoJoin, sessionChecked, room, handleDirectJoin]);

  // Roll dice
  const handleRollDice = async () => {
    if (!playerToken || !room || rollingRequestBusy || diceRolling || isAnimatingMove) {
      return;
    }
    if (room.myRole !== room.gameState.currentTurn || room.gameState.phase !== "roll") {
      return;
    }
    setRollingRequestBusy(true);
    setDiceRolling(true);
    setDisplayedRoller(room.myRole);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/roll`, {
        method: "POST",
        headers: { "x-player-token": playerToken },
      });
      const data = await res.json();
      if (!res.ok) {
        setDiceRolling(false);
        showToastError(data.error || "Could not roll dice");
        return;
      }
      if (data.room) {
        applyRoomUpdate(data.room as PublicRoomState, false);
      }
    } catch {
      setDiceRolling(false);
      showToastError("Network hiccup — tap dice again ❤️");
    } finally {
      setRollingRequestBusy(false);
    }
  };

  // Move selected token
  const handleSelectToken = async (tokenIndex: number) => {
    if (!playerToken || !room || movingRequestBusy || isAnimatingMove) return;
    if (room.myRole !== room.gameState.currentTurn || room.gameState.phase !== "move") {
      return;
    }
    setMovingRequestBusy(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/move`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-player-token": playerToken,
        },
        body: JSON.stringify({ tokenIndex }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToastError(data.error || "Could not move that token");
        return;
      }
      if (data.room) {
        applyRoomUpdate(data.room as PublicRoomState, false);
      }
    } catch {
      showToastError("Network hiccup — please tap token again ❤️");
    } finally {
      setMovingRequestBusy(false);
    }
  };

  // Send live chat message
  const handleSendMessage = async (body: string) => {
    if (!playerToken) return;
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-player-token": playerToken,
      },
      body: JSON.stringify({ body }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToastError(data.error || "Could not send message");
      throw new Error("Send failed");
    }
    if (data.message) {
      appendMessages([data.message as ChatMessageDTO], false);
    }
  };

  // Send emoji reaction
  const handleSendEmoji = async (emoji: RomanticEmoji) => {
    if (!playerToken) return;
    setEmojiTrayOpen(false);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/reaction`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-player-token": playerToken,
        },
        body: JSON.stringify({ emoji }),
      });
      const data = await res.json();
      if (res.ok && data.reaction) {
        triggerReactionBurst(data.reaction as ReactionDTO);
      }
    } catch {
      // Ignore transient failure
    }
  };

  // Start rematch
  const handleRematch = async () => {
    if (!playerToken || rematchLoading) return;
    setRematchLoading(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/rematch`, {
        method: "POST",
        headers: { "x-player-token": playerToken },
      });
      const data = await res.json();
      if (!res.ok) {
        showToastError(data.error || "Could not start rematch");
        return;
      }
      if (data.room) {
        applyRoomUpdate(data.room as PublicRoomState, false);
      }
    } catch {
      showToastError("Could not start rematch — try again");
    } finally {
      setRematchLoading(false);
    }
  };

  // Update profile picture mid-game
  const handleProfilePhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !playerToken) return;
    try {
      const resized = await resizeAvatarFile(file);
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/profile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-player-token": playerToken,
        },
        body: JSON.stringify({ avatar: resized }),
      });
      const data = await res.json();
      if (res.ok && data.room) {
        applyRoomUpdate(data.room as PublicRoomState, false);
      } else {
        showToastError(data.error || "Could not update photo");
      }
    } catch (err) {
      showToastError(err instanceof Error ? err.message : "Could not read photo");
    }
  };

  const handleLeaveRoom = async () => {
    if (playerToken) {
      await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/leave`, {
        method: "POST",
        headers: { "x-player-token": playerToken },
      }).catch(() => undefined);
    }
    clearRoomSession(roomCode);
    router.push("/");
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setSavedMuted(next);
      return next;
    });
  };

  const copyCode = async () => {
    const ok = await copyTextToClipboard(roomCode);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const shareDirectLink = async () => {
    const url = buildDirectJoinUrl(roomCode);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Mr. ❤️ Mrs. – I Love You Mushkan",
          text: `Join our Couple Ludo game directly ❤️ (Room: ${roomCode})`,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setSharedLinkToast(true);
      setTimeout(() => setSharedLinkToast(false), 2000);
    }
  };

  // --- LOADING STATE ---
  if (!sessionChecked || (!room && !loadError)) {
    return (
      <main className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 text-center">
        <RomanticBackground />
        <Heart className="animate-heartbeat h-10 w-10 fill-[#E6244C] text-[#E6244C]" />
        <p className="mt-3 font-serif text-lg font-bold text-[#3A1525]">
          Opening Private Room {roomCode}...
        </p>
        <p className="mt-1 text-xs text-[#8A5A6E]">I Love You Mushkan ❤️</p>
      </main>
    );
  }

  // --- ERROR / NOT FOUND STATE ---
  if (loadError || !room) {
    return (
      <main className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 text-center">
        <RomanticBackground />
        <div className="romantic-glass w-full max-w-sm rounded-[28px] p-7">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFE4EE] text-2xl">
            💔
          </div>
          <h1 className="mt-3 font-serif text-xl font-bold text-[#3A1525]">
            Room Unavailable
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#7A4B5F]">
            {loadError || "This private room could not be found."}
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6244C] to-[#F44E92] px-4 py-3 text-sm font-bold text-white shadow-md"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Welcome
          </button>
        </div>
      </main>
    );
  }

  // --- ROOM CLOSED ---
  if (room.status === "closed") {
    return (
      <main className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 text-center">
        <RomanticBackground />
        <div className="romantic-glass w-full max-w-sm rounded-[28px] p-7">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFE4EE] text-2xl">
            💕
          </div>
          <h1 className="mt-3 font-serif text-xl font-bold text-[#3A1525]">
            Match Ended
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#7A4B5F]">
            Both players left room <span className="font-mono font-bold">{room.code}</span>.
            Create a fresh private room whenever you&apos;re ready to play again!
          </p>
          <button
            type="button"
            onClick={() => {
              clearRoomSession(room.code);
              router.push("/");
            }}
            className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6244C] to-[#F44E92] px-4 py-3 text-sm font-bold text-white shadow-md"
          >
            Start New Room ❤️
          </button>
        </div>
      </main>
    );
  }

  // --- DIRECT INVITE LINK JOIN PROMPT (visitor has no session yet) ---
  if (!room.myRole) {
    const openRole: PlayerRole | null = !room.players.mr.joined
      ? "mr"
      : !room.players.mrs.joined
        ? "mrs"
        : null;
    const host: PlayerInfo =
      openRole === "mr" ? room.players.mrs : room.players.mr;

    // Seamless auto-joining view when partner opens direct /join/[code] link
    if (autoJoin && openRole && !autoJoinFailed) {
      return (
        <main className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 text-center">
          <RomanticBackground />
          <div className="romantic-glass w-full max-w-sm rounded-[30px] p-7">
            <p className="font-script text-xl font-bold text-[#E6244C]">
              I Love You Mushkan ❤️
            </p>
            <div className="my-5 flex items-center justify-center gap-3">
              <PlayerAvatar
                role={host.role}
                src={host.avatar}
                alt={host.name}
                size="lg"
                active
              />
              <Heart className="animate-heartbeat h-7 w-7 fill-[#E6244C] text-[#E6244C]" />
              <PlayerAvatar
                role={openRole}
                src={
                  openRole === "mr"
                    ? "/images/avatar-mr.png"
                    : "/images/avatar-mrs.png"
                }
                alt={openRole === "mr" ? "Mr. ❤️" : "Mrs. ❤️"}
                size="lg"
                active
              />
            </div>
            <h1 className="font-serif text-xl font-bold text-[#3A1525]">
              Joining {host.name}&apos;s Game...
            </h1>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A5A6E]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E6244C]" />
              Starting Ludo board for Room {room.code}
            </p>
          </div>
        </main>
      );
    }

    return (
      <main className="relative flex min-h-[100dvh] flex-col items-center justify-center px-4 py-6 text-center">
        <RomanticBackground />
        <input
          ref={joinAvatarInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            resizeAvatarFile(f)
              .then(setJoinAvatar)
              .catch((err) =>
                showToastError(err instanceof Error ? err.message : "Invalid photo")
              );
          }}
          className="hidden"
        />

        <div className="romantic-glass w-full max-w-sm rounded-[30px] p-7">
          <p className="font-script text-xl font-bold text-[#E6244C]">
            I Love You Mushkan ❤️
          </p>

          {openRole ? (
            <>
              <div className="my-5 flex items-center justify-center gap-3">
                <PlayerAvatar
                  role={host.role}
                  src={host.avatar}
                  alt={host.name}
                  size="lg"
                  active
                />
                <Heart className="animate-heartbeat h-6 w-6 fill-[#E6244C] text-[#E6244C]" />
                <PlayerAvatar
                  role={openRole}
                  src={
                    joinAvatar ??
                    (openRole === "mr"
                      ? "/images/avatar-mr.png"
                      : "/images/avatar-mrs.png")
                  }
                  alt={openRole === "mr" ? "Mr. ❤️" : "Mrs. ❤️"}
                  size="lg"
                  editable
                  onEditClick={() => joinAvatarInputRef.current?.click()}
                />
              </div>

              <h1 className="font-serif text-2xl font-bold text-[#3A1525]">
                {host.name} invited you!
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#7A4B5F]">
                Join private room{" "}
                <span className="font-mono font-bold text-[#3A1525]">
                  {room.code}
                </span>{" "}
                as{" "}
                <span className="font-bold text-[#B0175D]">
                  {openRole === "mr" ? "Mr. ❤️ (Red)" : "Mrs. ❤️ (Pink)"}
                </span>
                .
              </p>

              {actionError && (
                <p className="mt-3 rounded-xl bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#9F1239]">
                  {actionError}
                </p>
              )}

              <button
                type="button"
                onClick={() => joinAvatarInputRef.current?.click()}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F4C2D6] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#7A3852]"
              >
                <Camera className="h-3.5 w-3.5 text-[#E6244C]" />
                {joinAvatar ? "Custom photo ready ✓" : "Upload my photo (optional)"}
              </button>

              <button
                type="button"
                disabled={joinLoading}
                onClick={() => void handleDirectJoin()}
                className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6244C] to-[#F44E92] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_26px_rgba(230,36,76,0.32)] transition hover:brightness-105 disabled:opacity-60"
              >
                {joinLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting Game...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Join as {openRole === "mr" ? "Mr. ❤️" : "Mrs. ❤️"}
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <div className="mx-auto my-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFE4EE] text-2xl">
                🔒
              </div>
              <h1 className="font-serif text-xl font-bold text-[#3A1525]">
                Private Room is Full
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#7A4B5F]">
                This couple game already has both Mr. ❤️ and Mrs. ❤️ connected.
              </p>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6244C] to-[#F44E92] px-4 py-3 text-sm font-bold text-white"
              >
                Create Your Own Room ❤️
              </button>
            </>
          )}
        </div>
      </main>
    );
  }

  // --- WAITING SCREEN ---
  if (room.status === "waiting") {
    return (
      <main className="relative min-h-[100dvh]">
        <RomanticBackground />
        <input
          ref={avatarFileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleProfilePhotoChange(e)}
          className="hidden"
        />
        <WaitingLobby
          room={room}
          onEditMyAvatar={() => avatarFileInputRef.current?.click()}
          onLeave={() => void handleLeaveRoom()}
        />
      </main>
    );
  }

  // --- PLAYING / FINISHED GAME SCREEN ---
  const myRole = room.myRole;
  const oppRole: PlayerRole = myRole === "mr" ? "mrs" : "mr";
  const me = room.players[myRole];
  const opp = room.players[oppRole];
  const gs = room.gameState;

  // Visually hold roller glow while dice is tumbling
  const visualTurn = diceRolling ? displayedRoller : gs.currentTurn;
  const isMyTurn = visualTurn === myRole;
  const canRollNow =
    room.status === "playing" &&
    gs.currentTurn === myRole &&
    gs.phase === "roll" &&
    !diceRolling &&
    !rollingRequestBusy &&
    !isAnimatingMove;
  const isPickingToken =
    room.status === "playing" &&
    gs.currentTurn === myRole &&
    gs.phase === "move" &&
    !diceRolling &&
    !isAnimatingMove;

  const diceLabel = diceRolling
    ? "Rolling..."
    : canRollNow
      ? "Tap to Roll"
      : isPickingToken
        ? "Move Token"
        : `${opp.name.replace(" ❤️", "")}'s Turn`;

  return (
    <main className="relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden">
      <RomanticBackground />
      <FloatingReactions particles={particles} banners={banners} />

      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleProfilePhotoChange(e)}
        className="hidden"
      />

      {/* COMPACT TOP HEADER BAR */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#F7CFE0]/70 bg-white/80 px-3 py-2 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmLeaveOpen(true)}
            aria-label="Leave room"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#F5C5D8] bg-white text-[#7A3852] transition hover:bg-[#FFF0F6]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="font-serif text-sm font-extrabold text-[#3A1525] sm:text-base">
                Mr. ❤️ Mrs.
              </span>
              {(room.mrWins > 0 || room.mrsWins > 0) && (
                <span className="hidden rounded-full bg-[#FFF0F6] px-2 py-0.5 text-[10px] font-extrabold text-[#B0175D] ring-1 ring-[#F7C2D6] sm:inline-block">
                  {room.mrWins} – {room.mrsWins}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void copyCode()}
              className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] font-bold tracking-wider text-[#8A5A6E] hover:text-[#E6244C]"
            >
              {room.code}
              {copiedCode ? (
                <Check className="h-2.5 w-2.5 text-emerald-600" />
              ) : (
                <Copy className="h-2.5 w-2.5" />
              )}
            </button>
          </div>
        </div>

        {/* Center Live Turn Indicator Pill */}
        <div
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold shadow-sm transition-all sm:text-xs ${
            visualTurn === "mr"
              ? "bg-gradient-to-r from-[#E6244C] to-[#D1163E] text-white shadow-[0_4px_14px_rgba(230,36,76,0.28)]"
              : "bg-gradient-to-r from-[#F44E92] to-[#DB2777] text-white shadow-[0_4px_14px_rgba(244,78,146,0.28)]"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          {isMyTurn
            ? isPickingToken
              ? "Your Turn · Move!"
              : "Your Turn!"
            : `${opp.name}'s Turn`}
        </div>

        {/* Right Utilities: Connection & Sound */}
        <div className="flex items-center gap-1.5">
          <span
            title={
              connectionState === "live"
                ? "Real-time sync active"
                : "Reconnecting to your partner..."
            }
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-2 text-[10px] font-bold ${
              connectionState === "live"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-700"
            }`}
          >
            {connectionState === "live" ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 animate-pulse" />
            )}
            <span className="hidden sm:inline">
              {connectionState === "live" ? "Live" : "Syncing"}
            </span>
          </span>

          <button
            type="button"
            onClick={() => void shareDirectLink()}
            aria-label="Share direct room link"
            title={sharedLinkToast ? "Direct link copied!" : "Share direct room link"}
            className={`flex h-8 cursor-pointer items-center justify-center gap-1 rounded-full border px-2 text-[10px] font-bold transition ${
              sharedLinkToast
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-[#F5C5D8] bg-white text-[#7A3852] hover:bg-[#FFF0F6]"
            }`}
          >
            {sharedLinkToast ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Share2 className="h-3.5 w-3.5 text-[#F44E92]" />
            )}
            {sharedLinkToast && <span className="hidden sm:inline">Copied</span>}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#F5C5D8] bg-white text-[#7A3852] transition hover:bg-[#FFF0F6]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#A87A8E]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#E6244C]" />
            )}
          </button>
        </div>
      </header>

      {/* Reconnecting banner when internet drops */}
      {connectionState === "reconnecting" && (
        <div className="bg-amber-50 px-3 py-1.5 text-center text-[11px] font-bold text-amber-800 border-b border-amber-200">
          Reconnecting to your love... Your board state is safely saved ❤️
        </div>
      )}

      {/* Partner offline soft notice */}
      {opp.left && (
        <div className="bg-[#FFF0F6] px-3 py-1.5 text-center text-[11px] font-semibold text-[#9D174D] border-b border-[#F7C2D6]">
          {opp.name} stepped away briefly — room stays active so they can rejoin anytime 💕
        </div>
      )}

      {/* MAIN RESPONSIVE WORKSPACE */}
      <div className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col items-center justify-center gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3 lg:flex-row lg:items-stretch lg:gap-6 lg:py-5">
        {/* LEFT / CENTER COLUMN: Opponent HUD + Board + My HUD & Action Dock */}
        <div className="flex w-full max-w-[540px] flex-1 flex-col items-center justify-between gap-2 sm:gap-2.5 lg:justify-center">
          {/* OPPONENT HUD STRIP */}
          <div
            className={`flex w-full items-center justify-between rounded-2xl border px-3 py-2 transition-all duration-300 ${
              visualTurn === oppRole
                ? oppRole === "mr"
                  ? "border-[#E6244C] bg-white shadow-[0_6px_22px_rgba(230,36,76,0.16)]"
                  : "border-[#F44E92] bg-white shadow-[0_6px_22px_rgba(244,78,146,0.18)]"
                : "border-[#F6CEE0] bg-white/85 shadow-sm"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <PlayerAvatar
                role={opp.role}
                src={opp.avatar}
                alt={opp.name}
                size="md"
                active={visualTurn === oppRole}
                online={opp.online}
                showPresence
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold text-[#3A1525]">
                    {opp.name}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-[1px] text-[9px] font-extrabold uppercase ${
                      oppRole === "mr"
                        ? "bg-[#FFE5EC] text-[#B91036]"
                        : "bg-[#FFE5F2] text-[#B91C63]"
                    }`}
                  >
                    {oppRole === "mr" ? "Red" : "Pink"}
                  </span>
                </div>
                <TokenStatusPips role={oppRole} tokens={gs.tokens[oppRole]} />
              </div>
            </div>

            <div className="text-right">
              {visualTurn === oppRole ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                    oppRole === "mr"
                      ? "bg-[#FFF0F4] text-[#B91036] ring-1 ring-[#FDA4AF]"
                      : "bg-[#FFF0F8] text-[#B91C63] ring-1 ring-[#F9A8D4]"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current animate-ping" />
                  {gs.phase === "move" && !diceRolling
                    ? `Rolled ${gs.diceValue} · Moving`
                    : "Rolling..."}
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-[#9A6A7E]">
                  {opp.online ? "Online" : "Reconnecting..."}
                </span>
              )}
            </div>
          </div>

          {/* LIVE EVENT STATUS LINE */}
          <div className="flex min-h-[24px] w-full items-center justify-center px-1">
            {actionError ? (
              <p className="animate-soft-pop rounded-full border border-[#FDA4AF] bg-[#FFF1F2] px-3 py-0.5 text-[11px] font-bold text-[#9F1239]">
                {actionError}
              </p>
            ) : (
              <p className="truncate rounded-full bg-white/75 px-3 py-0.5 text-[11px] font-semibold text-[#6E354E] ring-1 ring-[#F7D1E1]">
                {statusBanner || "Roll a 6 to bring a heart token out ❤️"}
              </p>
            )}
          </div>

          {/* CENTERPIECE ROMANTIC 15x15 LUDO BOARD */}
          <div className="relative w-full max-w-[min(95vw,520px,54dvh)] sm:max-w-[min(90vw,530px,59dvh)] lg:max-w-[min(530px,64dvh)]">
            <LudoBoard
              tokens={displayTokens}
              currentTurn={visualTurn}
              myRole={myRole}
              phase={gs.phase}
              diceValue={gs.diceValue}
              validTokenIndices={gs.validTokenIndices}
              isAnimatingMove={isAnimatingMove || diceRolling}
              hoppingToken={hoppingToken}
              captureFlash={captureFlash}
              onSelectToken={(idx) => void handleSelectToken(idx)}
              mrName={room.players.mr.name}
              mrsName={room.players.mrs.name}
            />
          </div>

          {/* MY HUD + TACTILE 3D DICE + EMOJI & CHAT BUTTONS */}
          <div className="relative w-full">
            {/* Floating Emoji Popover above dock */}
            {emojiTrayOpen && (
              <div className="absolute bottom-[calc(100%+10px)] right-0 left-0 z-30 mx-auto max-w-[360px] sm:left-auto sm:w-[340px]">
                <EmojiTray
                  onSendEmoji={(em) => void handleSendEmoji(em)}
                  onClose={() => setEmojiTrayOpen(false)}
                />
              </div>
            )}

            <div
              className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2 transition-all duration-300 sm:px-4 sm:py-2.5 ${
                isMyTurn
                  ? myRole === "mr"
                    ? "border-[#E6244C] bg-white shadow-[0_10px_28px_rgba(230,36,76,0.2)]"
                    : "border-[#F44E92] bg-white shadow-[0_10px_28px_rgba(244,78,146,0.22)]"
                  : "border-[#F6CEE0] bg-white/90 shadow-sm"
              }`}
            >
              {/* My Profile + Remaining Tokens */}
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <PlayerAvatar
                  role={me.role}
                  src={me.avatar}
                  alt={me.name}
                  size="md"
                  active={isMyTurn}
                  editable
                  onEditClick={() => avatarFileInputRef.current?.click()}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="truncate text-sm font-extrabold text-[#3A1525]">
                      {me.name}
                    </span>
                    <span className="rounded-full bg-[#3A1525] px-1.5 py-[1px] text-[8.5px] font-bold uppercase text-white">
                      You
                    </span>
                  </div>
                  <TokenStatusPips role={myRole} tokens={gs.tokens[myRole]} />
                </div>
              </div>

              {/* Center Tactile 3D Dice */}
              <div className="shrink-0">
                <Dice3D
                  value={displayedDice}
                  rolling={diceRolling}
                  canRoll={canRollNow}
                  rollerRole={displayedRoller}
                  size={48}
                  label={diceLabel}
                  onRoll={() => void handleRollDice()}
                />
              </div>

              {/* Quick Emoji & Chat Action Buttons right beside the board */}
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setEmojiTrayOpen((o) => !o)}
                  aria-label="Open romantic emojis"
                  className={`flex h-12 w-12 cursor-pointer flex-col items-center justify-center rounded-2xl border transition active:scale-92 ${
                    emojiTrayOpen
                      ? "border-[#E6244C] bg-gradient-to-br from-[#FFE4EE] to-[#FFD0E1] text-[#B91036] shadow-inner"
                      : "border-[#F6C4D8] bg-[#FFF6FA] text-[#B0175D] hover:bg-[#FFE9F3]"
                  }`}
                >
                  <SmilePlus className="h-5 w-5" />
                  <span className="mt-0.5 text-[9px] font-extrabold leading-none">
                    Emoji
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEmojiTrayOpen(false);
                    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
                      setDesktopChatOpen((o) => {
                        const next = !o;
                        if (next) setUnreadCount(0);
                        return next;
                      });
                    } else {
                      setMobileChatOpen(true);
                      setUnreadCount(0);
                    }
                  }}
                  aria-label="Toggle private chat"
                  className="relative flex h-12 w-12 cursor-pointer flex-col items-center justify-center rounded-2xl border border-[#F6C4D8] bg-[#FFF6FA] text-[#E6244C] transition hover:bg-[#FFE9F3] active:scale-92"
                >
                  <MessageCircleHeart className="h-5 w-5" />
                  <span className="mt-0.5 text-[9px] font-extrabold leading-none">
                    Chat
                  </span>
                  {unreadCount > 0 && (
                    <span
                      data-testid="chat-unread-badge"
                      className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E6244C] px-1 text-[10px] font-extrabold text-white ring-2 ring-white shadow-sm animate-bounce"
                    >
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* DESKTOP DOCKED RIGHT COLUMN: Live Private Chat + Instant Emoji Bar */}
        {desktopChatOpen && (
          <aside className="hidden w-[340px] shrink-0 flex-col gap-3 lg:flex">
            {/* One-tap quick emoji strip */}
            <div className="romantic-glass rounded-[22px] p-3">
              <div className="mb-1.5 flex items-center justify-between px-1">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9D174D]">
                  Love Reactions ✨
                </span>
                <span className="text-[10px] font-medium text-[#A87A8E]">
                  Tap to float
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {ROMANTIC_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void handleSendEmoji(em)}
                    aria-label={`Send ${em} reaction`}
                    className="flex h-9 w-full cursor-pointer items-center justify-center rounded-xl bg-[#FFF6FA] text-xl transition hover:scale-115 hover:bg-[#FFE2EE] active:scale-90"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {/* Docked Private Chat */}
            <div className="min-h-0 flex-1 max-h-[590px]">
              <ChatPanel
                messages={messages}
                myRole={myRole}
                players={room.players}
                onSendMessage={handleSendMessage}
                onClose={() => setDesktopChatOpen(false)}
                variant="docked"
              />
            </div>
          </aside>
        )}
      </div>

      {/* MOBILE / OVERLAY PRIVATE CHAT BOTTOM SHEET */}
      {mobileChatOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-[#3A1525]/35 backdrop-blur-[2px]">
          <div
            className="flex-1"
            onClick={() => setMobileChatOpen(false)}
            aria-hidden="true"
          />
          <div className="mx-auto w-full max-w-lg animate-soft-pop">
            <ChatPanel
              messages={messages}
              myRole={myRole}
              players={room.players}
              onSendMessage={handleSendMessage}
              onClose={() => setMobileChatOpen(false)}
              variant="sheet"
            />
          </div>
        </div>
      )}

      {/* WINNER CELEBRATION OVERLAY */}
      {room.status === "finished" && room.winner && !mobileChatOpen && (
        <WinnerModal
          room={room}
          messageCount={messages.length}
          rematchLoading={rematchLoading}
          onRematch={() => void handleRematch()}
          onOpenChat={() => {
            setMobileChatOpen(true);
            setUnreadCount(0);
          }}
          onSendEmoji={(em) => void handleSendEmoji(em)}
          onGoHome={() => void handleLeaveRoom()}
        />
      )}

      {/* LEAVE CONFIRMATION DIALOG */}
      {confirmLeaveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A1525]/40 p-4 backdrop-blur-sm">
          <div className="animate-soft-pop w-full max-w-xs rounded-[24px] border border-[#F7C2D6] bg-white p-5 text-center shadow-2xl">
            <p className="text-2xl">🥺</p>
            <h3 className="mt-1 font-serif text-lg font-bold text-[#3A1525]">
              Leave this game?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#7A4B5F]">
              Your private room stays open for your partner unless you both leave.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className="cursor-pointer rounded-xl border border-[#F4C2D6] bg-[#FFF7FA] py-2.5 text-xs font-bold text-[#3A1525]"
              >
                Stay ❤️
              </button>
              <button
                type="button"
                onClick={() => void handleLeaveRoom()}
                className="cursor-pointer rounded-xl bg-gradient-to-r from-[#E6244C] to-[#F44E92] py-2.5 text-xs font-bold text-white"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
