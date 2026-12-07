import type { CapturedTokenInfo, GameState, PlayerRole } from "./types";

/**
 * Classic 15x15 Ludo Outer Track (52 cells, clockwise).
 * Coordinates are [row, col] where row 0..14 (top->bottom), col 0..14 (left->right).
 * - Index 0: (6, 1) -> Mr. ❤️ (Red) Start cell (Safe)
 * - Index 26: (8, 13) -> Mrs. ❤️ (Pink) Start cell (Safe)
 */
export const OUTER_TRACK: ReadonlyArray<readonly [number, number]> = [
  [6, 1], // 0  - Mr. Start (Safe)
  [6, 2], // 1
  [6, 3], // 2
  [6, 4], // 3
  [6, 5], // 4
  [5, 6], // 5
  [4, 6], // 6
  [3, 6], // 7
  [2, 6], // 8  - Safe Star
  [1, 6], // 9
  [0, 6], // 10
  [0, 7], // 11
  [0, 8], // 12
  [1, 8], // 13 - Safe Star (Top-Right corner start)
  [2, 8], // 14
  [3, 8], // 15
  [4, 8], // 16
  [5, 8], // 17
  [6, 9], // 18
  [6, 10], // 19
  [6, 11], // 20
  [6, 12], // 21 - Safe Star
  [6, 13], // 22
  [6, 14], // 23
  [7, 14], // 24 - Mrs. turns into home lane here
  [8, 14], // 25
  [8, 13], // 26 - Mrs. Start (Safe)
  [8, 12], // 27
  [8, 11], // 28
  [8, 10], // 29
  [8, 9], // 30
  [9, 8], // 31
  [10, 8], // 32
  [11, 8], // 33
  [12, 8], // 34 - Safe Star
  [13, 8], // 35
  [14, 8], // 36
  [14, 7], // 37
  [14, 6], // 38
  [13, 6], // 39 - Safe Star (Bottom-Left corner start)
  [12, 6], // 40
  [11, 6], // 41
  [10, 6], // 42
  [9, 6], // 43
  [8, 5], // 44
  [8, 4], // 45
  [8, 3], // 46
  [8, 2], // 47 - Safe Star
  [8, 1], // 48
  [8, 0], // 49
  [7, 0], // 50 - Mr. turns into home lane here
  [6, 0], // 51
];

/**
 * 5-cell colored home columns leading into the 3x3 center finish box.
 * Indexed 0..4 corresponding to token progress 51..55.
 */
export const HOME_COLUMN: Record<PlayerRole, ReadonlyArray<readonly [number, number]>> = {
  mr: [
    [7, 1], // progress 51
    [7, 2], // progress 52
    [7, 3], // progress 53
    [7, 4], // progress 54
    [7, 5], // progress 55
  ],
  mrs: [
    [7, 13], // progress 51
    [7, 12], // progress 52
    [7, 11], // progress 53
    [7, 10], // progress 54
    [7, 9], // progress 55
  ],
};

/**
 * Center coordinates (in 0..15 continuous grid units, cell center = index + 0.5)
 * for tokens sitting inside their 6x6 corner Home Yard (progress === -1).
 */
export const YARD_SLOTS: Record<PlayerRole, ReadonlyArray<readonly [number, number]>> = {
  mr: [
    [2.1, 2.1],
    [2.1, 3.9],
    [3.9, 2.1],
    [3.9, 3.9],
  ],
  mrs: [
    [11.1, 11.1],
    [11.1, 12.9],
    [12.9, 11.1],
    [12.9, 12.9],
  ],
};

/**
 * Finished token slots tucked cleanly along the outer edges of the left (Mr.)
 * and right (Mrs.) triangles inside the 3x3 center Home box so they NEVER
 * obscure the central "I Love You Mushkan ❤️" text.
 */
export const HOME_FINISH_SLOTS: Record<PlayerRole, ReadonlyArray<readonly [number, number]>> = {
  mr: [
    [6.48, 6.18],
    [7.14, 6.18],
    [7.86, 6.18],
    [8.52, 6.18],
  ],
  mrs: [
    [6.48, 8.82],
    [7.14, 8.82],
    [7.86, 8.82],
    [8.52, 8.82],
  ],
};

export const START_OFFSET: Record<PlayerRole, number> = {
  mr: 0,
  mrs: 26,
};

/**
 * 8 classic Ludo safe squares (the 4 start positions + 4 opposite star cells).
 */
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

export const SAFE_CELL_KEYS = new Set<string>(
  Array.from(SAFE_TRACK_INDICES).map((idx) => {
    const [r, c] = OUTER_TRACK[idx];
    return `${r},${c}`;
  })
);

export const HOME_PROGRESS = 56;
export const MAX_CONSECUTIVE_SIXES = 3;

export function getOpponent(role: PlayerRole): PlayerRole {
  return role === "mr" ? "mrs" : "mr";
}

export function getPlayerLabel(role: PlayerRole): string {
  return role === "mr" ? "Mr. ❤️" : "Mrs. ❤️";
}

/**
 * Convert a player's token progress (-1..56) to global outer track index (0..51),
 * or null if the token is in yard, colored home lane, or finished home.
 */
export function progressToGlobalIndex(role: PlayerRole, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (START_OFFSET[role] + progress) % 52;
}

/**
 * Convert a token's (role, tokenIndex, progress) to continuous center coordinates
 * in the 0..15 board coordinate space [rowCenter, colCenter].
 */
export function getTokenBoardCoord(
  role: PlayerRole,
  tokenIndex: number,
  progress: number
): [number, number] {
  if (progress === -1) {
    const [r, c] = YARD_SLOTS[role][tokenIndex] ?? YARD_SLOTS[role][0];
    return [r, c];
  }
  if (progress >= 0 && progress <= 50) {
    const globalIdx = (START_OFFSET[role] + progress) % 52;
    const [r, c] = OUTER_TRACK[globalIdx];
    return [r + 0.5, c + 0.5];
  }
  if (progress >= 51 && progress <= 55) {
    const [r, c] = HOME_COLUMN[role][progress - 51];
    return [r + 0.5, c + 0.5];
  }
  const [r, c] = HOME_FINISH_SLOTS[role][tokenIndex] ?? HOME_FINISH_SLOTS[role][0];
  return [r, c];
}

/**
 * Unique grouping key for stacking multiple tokens occupying the same board cell.
 */
export function getCellOccupancyKey(role: PlayerRole, progress: number): string | null {
  if (progress < 0 || progress >= HOME_PROGRESS) return null;
  const globalIdx = progressToGlobalIndex(role, progress);
  if (globalIdx !== null) return `outer:${globalIdx}`;
  return `home:${role}:${progress}`;
}

export function createInitialGameState(
  startingTurn: PlayerRole = "mr",
  eventType: "start" | "rematch" = "start"
): GameState {
  return {
    tokens: {
      mr: [-1, -1, -1, -1],
      mrs: [-1, -1, -1, -1],
    },
    currentTurn: startingTurn,
    phase: "roll",
    diceValue: null,
    lastRolledValue: null,
    lastRolledBy: null,
    rollSeq: 0,
    consecutiveSixes: 0,
    validTokenIndices: [],
    lastEvent: {
      seq: 1,
      type: eventType,
      actor: startingTurn,
      message:
        eventType === "rematch"
          ? `New match started! ${getPlayerLabel(startingTurn)} rolls first ❤️`
          : `Both hearts connected! ${getPlayerLabel(startingTurn)} rolls first ❤️`,
      at: new Date().toISOString(),
    },
    stats: {
      mrRolls: 0,
      mrsRolls: 0,
      mrSixes: 0,
      mrsSixes: 0,
      mrCaptures: 0,
      mrsCaptures: 0,
    },
  };
}

export function isValidMove(progress: number, dice: number): boolean {
  if (dice < 1 || dice > 6) return false;
  if (progress === -1) return dice === 6;
  if (progress >= HOME_PROGRESS) return false;
  return progress + dice <= HOME_PROGRESS;
}

export function computeValidTokenIndices(
  tokens: [number, number, number, number],
  dice: number
): number[] {
  const valid: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (isValidMove(tokens[i], dice)) {
      valid.push(i);
    }
  }
  return valid;
}

export function countRemainingTokens(tokens: [number, number, number, number]): number {
  return tokens.filter((p) => p < HOME_PROGRESS).length;
}

export function countFinishedTokens(tokens: [number, number, number, number]): number {
  return tokens.filter((p) => p === HOME_PROGRESS).length;
}

/**
 * Pure server-authoritative dice roll transition.
 */
export function applyDiceRoll(
  state: GameState,
  actor: PlayerRole,
  dice: number
): { nextState: GameState; error?: string } {
  if (state.currentTurn !== actor) {
    return { nextState: state, error: "It's your partner's turn right now ❤️" };
  }
  if (state.phase !== "roll") {
    return { nextState: state, error: "Pick one of your highlighted tokens to move!" };
  }
  if (dice < 1 || dice > 6) {
    return { nextState: state, error: "Invalid dice value" };
  }

  const now = new Date().toISOString();
  const nextSeq = (state.lastEvent?.seq ?? 0) + 1;
  const nextRollSeq = state.rollSeq + 1;
  const nextStats = { ...state.stats };

  if (actor === "mr") {
    nextStats.mrRolls += 1;
    if (dice === 6) nextStats.mrSixes += 1;
  } else {
    nextStats.mrsRolls += 1;
    if (dice === 6) nextStats.mrsSixes += 1;
  }

  const nextSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;

  // Classic rule: 3 consecutive 6s forfeits turn!
  if (nextSixes >= MAX_CONSECUTIVE_SIXES) {
    const nextTurn = getOpponent(actor);
    return {
      nextState: {
        ...state,
        currentTurn: nextTurn,
        phase: "roll",
        diceValue: null,
        lastRolledValue: dice,
        lastRolledBy: actor,
        rollSeq: nextRollSeq,
        consecutiveSixes: 0,
        validTokenIndices: [],
        stats: nextStats,
        lastEvent: {
          seq: nextSeq,
          type: "three_sixes",
          actor,
          dice,
          message: `Three 6s in a row! Luck passes to ${getPlayerLabel(nextTurn)} 💕`,
          at: now,
        },
      },
    };
  }

  const validTokenIndices = computeValidTokenIndices(state.tokens[actor], dice);

  // No legal moves -> immediately advance turn while displaying the rolled dice value
  if (validTokenIndices.length === 0) {
    const nextTurn = getOpponent(actor);
    return {
      nextState: {
        ...state,
        currentTurn: nextTurn,
        phase: "roll",
        diceValue: null,
        lastRolledValue: dice,
        lastRolledBy: actor,
        rollSeq: nextRollSeq,
        consecutiveSixes: 0,
        validTokenIndices: [],
        stats: nextStats,
        lastEvent: {
          seq: nextSeq,
          type: "auto_pass",
          actor,
          dice,
          message:
            state.tokens[actor].every((p) => p === -1)
              ? `${getPlayerLabel(actor)} rolled ${dice} — need a 6 to leave home!`
              : `${getPlayerLabel(actor)} rolled ${dice} — no moves available`,
          at: now,
        },
      },
    };
  }

  return {
    nextState: {
      ...state,
      phase: "move",
      diceValue: dice,
      lastRolledValue: dice,
      lastRolledBy: actor,
      rollSeq: nextRollSeq,
      consecutiveSixes: nextSixes,
      validTokenIndices,
      stats: nextStats,
      lastEvent: {
        seq: nextSeq,
        type: "roll",
        actor,
        dice,
        message:
          dice === 6
            ? `${getPlayerLabel(actor)} rolled a 6! Pick a token ✨`
            : `${getPlayerLabel(actor)} rolled a ${dice}`,
        at: now,
      },
    },
  };
}

/**
 * Pure server-authoritative token move transition.
 */
export function applyTokenMove(
  state: GameState,
  actor: PlayerRole,
  tokenIndex: number
): { nextState: GameState; winner: PlayerRole | null; error?: string } {
  if (state.currentTurn !== actor) {
    return { nextState: state, winner: null, error: "Not your turn!" };
  }
  if (state.phase !== "move" || state.diceValue === null) {
    return { nextState: state, winner: null, error: "Roll the dice first!" };
  }
  if (tokenIndex < 0 || tokenIndex > 3) {
    return { nextState: state, winner: null, error: "Invalid token" };
  }

  const dice = state.diceValue;
  const fromProgress = state.tokens[actor][tokenIndex];
  if (!isValidMove(fromProgress, dice)) {
    return { nextState: state, winner: null, error: "That token cannot move with this roll" };
  }

  const toProgress = fromProgress === -1 ? 0 : fromProgress + dice;
  const opponent = getOpponent(actor);

  const nextActorTokens: [number, number, number, number] = [...state.tokens[actor]] as [
    number,
    number,
    number,
    number,
  ];
  const nextOpponentTokens: [number, number, number, number] = [...state.tokens[opponent]] as [
    number,
    number,
    number,
    number,
  ];
  nextActorTokens[tokenIndex] = toProgress;

  const captured: CapturedTokenInfo[] = [];
  const nextStats = { ...state.stats };

  // Check capture on non-safe outer track cells
  const landingGlobal = progressToGlobalIndex(actor, toProgress);
  if (landingGlobal !== null && !SAFE_TRACK_INDICES.has(landingGlobal)) {
    for (let i = 0; i < 4; i++) {
      const oppProg = nextOpponentTokens[i];
      const oppGlobal = progressToGlobalIndex(opponent, oppProg);
      if (oppGlobal !== null && oppGlobal === landingGlobal) {
        captured.push({ role: opponent, tokenIndex: i, fromProgress: oppProg });
        nextOpponentTokens[i] = -1;
      }
    }
    if (captured.length > 0) {
      if (actor === "mr") {
        nextStats.mrCaptures += captured.length;
      } else {
        nextStats.mrsCaptures += captured.length;
      }
    }
  }

  const reachedHome = toProgress === HOME_PROGRESS;
  const allHome = nextActorTokens.every((p) => p === HOME_PROGRESS);
  const now = new Date().toISOString();
  const nextSeq = (state.lastEvent?.seq ?? 0) + 1;

  const nextTokens =
    actor === "mr"
      ? { mr: nextActorTokens, mrs: nextOpponentTokens }
      : { mr: nextOpponentTokens, mrs: nextActorTokens };

  if (allHome) {
    return {
      winner: actor,
      nextState: {
        ...state,
        tokens: nextTokens,
        phase: "roll",
        diceValue: null,
        validTokenIndices: [],
        consecutiveSixes: 0,
        stats: nextStats,
        lastEvent: {
          seq: nextSeq,
          type: "win",
          actor,
          dice,
          tokenIndex,
          fromProgress,
          toProgress,
          captured,
          reachedHome: true,
          extraTurn: false,
          message: `${getPlayerLabel(actor)} brought all 4 hearts home and won! 👑❤️`,
          at: now,
        },
      },
    };
  }

  // Extra turn granted for rolling 6, capturing opponent token, or bringing token home!
  const extraTurn = dice === 6 || captured.length > 0 || reachedHome;
  const nextTurn = extraTurn ? actor : opponent;
  // Reset consecutive sixes counter if extra turn came from capture/home on a non-6 roll
  const nextSixes = dice === 6 ? state.consecutiveSixes : 0;

  let message = `${getPlayerLabel(actor)} moved forward ${dice}`;
  if (fromProgress === -1) {
    message = `${getPlayerLabel(actor)} brought a token out! Bonus roll ✨`;
  } else if (captured.length > 0) {
    message = `Sweet capture! ${getPlayerLabel(actor)} gets a bonus roll 💘`;
  } else if (reachedHome) {
    message = `${getPlayerLabel(actor)} reached Home! Bonus roll 👑`;
  } else if (dice === 6) {
    message = `${getPlayerLabel(actor)} gets a bonus roll for rolling 6 ✨`;
  } else if (landingGlobal !== null && SAFE_TRACK_INDICES.has(landingGlobal)) {
    message = `${getPlayerLabel(actor)} landed safely on a star ⭐`;
  }

  return {
    winner: null,
    nextState: {
      ...state,
      tokens: nextTokens,
      currentTurn: nextTurn,
      phase: "roll",
      diceValue: null,
      validTokenIndices: [],
      consecutiveSixes: nextSixes,
      stats: nextStats,
      lastEvent: {
        seq: nextSeq,
        type: "move",
        actor,
        dice,
        tokenIndex,
        fromProgress,
        toProgress,
        captured,
        reachedHome,
        extraTurn,
        message,
        at: now,
      },
    },
  };
}
