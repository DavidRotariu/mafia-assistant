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

export interface GameState {
  version: 1;
  players: Player[];
  phase: Phase;
  nominations: Nomination[];
  executedToday: string | null;
  log: LogEntry[];
  winner?: Team;
}
