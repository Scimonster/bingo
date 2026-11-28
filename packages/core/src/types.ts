export type Lang = "he" | "en";
export type PaperSize = "A5" | "A4" | "A3" | "Letter" | "Legal" | "Tabloid";
export type Orientation = "portrait" | "landscape";
export type Arrangement = "row" | "column" | "grid" | "single";
export type Medium = "paper" | "digital";
export type Mode = "central" | "self";
export type SessionStatus = "lobby" | "live" | "paused" | "ended";
export type Verification = "auto" | "host";
export type OnWin = "continue" | "end";
export type ClaimStatus = "pending" | "valid" | "invalid";

export interface CellContent {
  type: "text" | "image";
  text?: string;
  /** Storage folder of a resized image: users/{uid}/images/{imageId} (holds thumb.webp and print.webp). */
  storagePath?: string;
}

export interface FreeSpace {
  enabled: boolean;
  row: number;
  col: number;
  content?: CellContent;
}

export interface GameSettings {
  rows: number;
  cols: number;
  freeSpace: FreeSpace;
  boardsPerSheet: number;
}

export type InfoMode = "text" | "image";

export interface PrintLayout {
  heading?: string;
  slotLabels: string[];
  /** Info-text markup (see markdown.ts): rich text with headings, colours, sizes, alignment and images. */
  infoText: string;
  /** What the info area shows: the text (default) or one image filling it (`infoImage`). */
  infoMode?: InfoMode;
  /** Full info-area image: users/{uid}/images/{imageId} (print variant is used). */
  infoImage?: string;
  /** How `infoImage` fills the area: whole image (default) or cropped to fill. */
  infoImageFit?: "contain" | "cover";
  paperSize: PaperSize;
  orientation: Orientation;
  arrangement: Arrangement;
  marginMm: number;
  /**
   * Reading order of the blocks on the page: slot indices, plus INFO_BLOCK (-1) for the grid's
   * info panel. Missing or invalid → default order (see `blockOrder`).
   */
  order?: number[];
  /** Print the QR code (default true). */
  showQr?: boolean;
  /** Stretch boards to fill the space (cells may be non-square). Default false. */
  stretch?: boolean;
  /** Page background colour, "#rrggbb". */
  backgroundColor?: string;
  /** Page background image: users/{uid}/images/{imageId} (print variant is used). */
  backgroundImage?: string;
  /** Background image opacity, 0.05–1 (default 1). */
  backgroundOpacity?: number;
}

/**
 * A win pattern. Either a fixed set of cell indices (`cells`), or a built-in group that
 * expands to several alternatives for the game's grid (`group`, e.g. "line" = any row,
 * any column or either diagonal).
 */
export interface Pattern {
  id: string;
  name: string;
  cells?: number[];
  group?: PatternGroup;
}

export type PatternGroup = "line" | "row" | "column" | "diagonal" | "corners" | "blackout";

export interface Game {
  ownerId: string;
  title: string;
  createdAt?: unknown;
  playerLanguage: Lang;
  settings: GameSettings;
  printLayout: PrintLayout;
  /** Host-drawn custom patterns, reusable across rounds. */
  customPatterns?: Pattern[];
  contentLocked?: boolean;
  clonedFrom?: string;
  /** Logo shown on the projector between rounds and in paper rounds: users/{uid}/images/{imageId}. */
  logo?: string;
  /** The round the projector follows (written by startRound). */
  currentSessionId?: string | null;
  /** Options of the most recent round, used to prefill the next one (written by Functions). */
  roundDefaults?: RoundDefaults;
}

/** Round options remembered between rounds. */
export interface RoundDefaults {
  medium: Medium;
  mode: Mode;
  verification: Verification;
  patternIds: string[];
  boardsPerPlayer: number;
  autoMark: boolean;
  onWin: OnWin;
  autoDrawIntervalSec: number;
}

export interface Item extends CellContent {
  id: string;
  createdAt?: unknown;
}

export interface Sheet {
  serial: number;
  boardIds: string[];
}

export interface Board {
  sheetSerial: number;
  slot: number;
  /** Flattened rows × cols; item IDs or FREE. */
  cells: string[];
  fingerprint: string;
}

export interface Draw {
  itemId: string;
  at: number;
}

export interface Winner {
  name: string;
  serial: string;
  pattern: string;
  patternId: string | null;
  claimId: string;
  at: number;
}

export interface Session {
  medium: Medium;
  mode: Mode;
  sheetSlot: number;
  status: SessionStatus;
  verification: Verification;
  boardsPerPlayer: number;
  autoMark: boolean;
  onWin: OnWin;
  patterns: Pattern[];
  autoDraw: { enabled: boolean; intervalSec: number; nextDrawAt?: number | null };
  draws: Draw[];
  /** serial (zero-padded) → uid */
  assignments: Record<string, string>;
  winners: Winner[];
  summary?: { drawCount: number; playerCount: number; durationSec: number };
  joinCode?: string | null;
  createdAt?: number;
  startedAt?: number | null;
  endedAt?: number | null;
  lastActivityAt?: number;
  totalItems?: number;
  waitingCount?: number;
  pendingClaims?: number;
  /** The claim whose board the projector shows while it is checked (null: none). */
  screenClaim?: ScreenClaim | null;
  /** Put new claims on the projector automatically (missing = true). */
  autoShowClaims?: boolean;
}

/** A claim shown on the projector: a pending claim, or the result of a host's paper check. */
export interface ScreenClaim {
  claimId: string;
  serial: string;
}

export interface Player {
  name: string;
  sheets: string[];
  marks: Record<string, number[]>;
  waitingForSheets: number;
  joinedAt: number;
  expireAt?: unknown;
}

export interface Claim {
  serial: string;
  uid: string | null;
  playerName: string;
  matchedPattern: string | null;
  matchedPatternIds: string[];
  computedValid: boolean;
  status: ClaimStatus;
  drawCount: number;
  createdAt: number;
  decidedAt: number | null;
  byHost: boolean;
}

export interface Member {
  sessions: Record<string, "player" | "display">;
  /** A game-wide display (projector link): may read every round of the game. */
  display?: boolean;
  expireAt?: unknown;
}
