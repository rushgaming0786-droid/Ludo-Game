export type PlayerRole = "mr" | "mrs";
export type TurnPhase = "roll" | "move";
export type RoomStatus = "waiting" | "playing" | "finished" | "closed";

export const ROMANTIC_EMOJIS = [
  "❤️",
  "😘",
  "🥰",
  "😍",
  "💋",
  "🌹",
  "💖",
  "😂",
  "😜",
  "🥺",
  "🤗",
  "🫂",
] as const;

export type RomanticEmoji = (typeof ROMANTIC_EMOJIS)[number];

export const HEART_BURST_EMOJIS = new Set<string>([
  "❤️",
  "💖",
  "😘",
  "🥰",
  "😍",
  "💋",
  "🌹",
]);

export interface CapturedTokenInfo {
  role: PlayerRole;
  tokenIndex: number;
  fromProgress: number;
}

export interface LastMoveEvent {
  seq: number;
  type: "roll" | "move" | "auto_pass" | "three_sixes" | "start" | "rematch" | "win";
  actor: PlayerRole;
  dice?: number;
  tokenIndex?: number;
  fromProgress?: number;
  toProgress?: number;
  captured?: CapturedTokenInfo[];
  reachedHome?: boolean;
  extraTurn?: boolean;
  message: string;
  at: string;
}

export interface MatchStats {
  mrRolls: number;
  mrsRolls: number;
  mrSixes: number;
  mrsSixes: number;
  mrCaptures: number;
  mrsCaptures: number;
}

export interface GameState {
  tokens: {
    mr: [number, number, number, number];
    mrs: [number, number, number, number];
  };
  currentTurn: PlayerRole;
  phase: TurnPhase;
  diceValue: number | null;
  lastRolledValue: number | null;
  lastRolledBy: PlayerRole | null;
  rollSeq: number;
  consecutiveSixes: number;
  validTokenIndices: number[];
  lastEvent: LastMoveEvent | null;
  stats: MatchStats;
}

export interface PlayerInfo {
  role: PlayerRole;
  name: string;
  avatar: string;
  joined: boolean;
  online: boolean;
  lastSeenAt: string | null;
  left: boolean;
}

export interface PublicRoomState {
  code: string;
  status: RoomStatus;
  creatorRole: PlayerRole;
  version: number;
  winner: PlayerRole | null;
  matchCount: number;
  mrWins: number;
  mrsWins: number;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  players: {
    mr: PlayerInfo;
    mrs: PlayerInfo;
  };
  gameState: GameState;
  myRole: PlayerRole | null;
}

export interface ChatMessageDTO {
  id: number;
  senderRole: PlayerRole;
  body: string;
  createdAt: string;
}

export interface ReactionDTO {
  id: number;
  senderRole: PlayerRole;
  emoji: string;
  createdAt: string;
}

export interface RoomSyncPayload {
  room: PublicRoomState;
  messages: ChatMessageDTO[];
  reactions: ReactionDTO[];
}
