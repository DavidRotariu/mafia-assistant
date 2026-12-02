export type Team = "good" | "evil";
export type RoleType = "cetatean" | "strain" | "impostor" | "mafia";
export type ReminderId =
  | "otravit"
  | "protejat"
  | "stapan"
  | "fals-mafiot"
  | "mort-azi"
  | "executat-azi"
  | "putere-folosita"
  | "ametit";

export interface Role {
  id: string;
  name: string;
  type: RoleType;
  team: Team;
  power: string;
  example: string;
  firstNight?: number;
  otherNights?: number;
  reminders: ReminderId[];
  setup?: "nobil" | "ametit" | "profet";
}

export interface Player {
  id: string;
  name: string;
  seat: number;
  roleId: string | null;
  shownRoleId?: string;
  alive: boolean;
  deadVoteUsed: boolean;
  reminders: { id: ReminderId; fromRoleId: string }[];
}

export type Phase =
  | { kind: "setup" }
  | { kind: "night"; number: number; step: number }
  | { kind: "day"; number: number };

export interface Nomination {
  by: string;
  target: string;
  votes: number;
}

export interface LogEntry {
  at: string;
  phase: string;
  text: string;
}

/** What the Narrator recorded for one night step. */
export interface StepInput {
  /** Players the waking player pointed at. */
  targets?: string[];
  /** Bau-bau step: who actually died from this step (so a re-pick can undo it). */
  killed?: string | null;
  /** Bumped by "Re-roll" to get a different random suggestion. */
  reroll?: number;
}

/** Bookkeeping for the current night, reset when a night starts. */
export interface NightRecord {
  number: number;
  /** Ids of players alive when the night started (to find who died tonight). */
  startAlive: string[];
  /** Keyed by NightStep.id. */
  inputs: Record<string, StepInput>;
}

export interface GameState {
  version: 1;
  players: Player[];
  phase: Phase;
  nominations: Nomination[];
  executedToday: string | null;
  log: LogEntry[];
  winner?: Team;
  night?: NightRecord;
  /** The Bau-bau's 3 bluff roles, chosen on the first night. */
  bluffs?: string[];
  /** Someone became the Bau-bau: wake them on this night to tell them. */
  newMafiot?: { playerId: string; night: number; duringNight: boolean };
}
