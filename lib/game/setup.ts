import { getCounts, MAX_PLAYERS, MIN_PLAYERS, type Counts } from "@/lib/data/counts";
import { ROLES, ROLES_BY_ID, ROLE_TYPES, TYPE_LABELS } from "@/lib/data/roles";
import { beginNight } from "./actions";
import type { GameState, Player, RoleType } from "./types";

/** Returns a float in [0, 1), like Math.random. Pass a seeded one in tests. */
export type Rng = () => number;

// Players are always kept in seat order: players[i].seat === i.

// Not crypto.randomUUID: that needs a secure context, and the phone may load the app over plain http on the LAN.
const newId = () => Math.random().toString(36).slice(2, 10);

export const renumber = (players: Player[]): Player[] =>
  players.map((p, seat) => (p.seat === seat ? p : { ...p, seat }));

export function createPlayers(names: string[]): Player[] {
  return names.map((name, seat) => ({
    id: newId(),
    name: name.trim(),
    seat,
    roleId: null,
    alive: true,
    deadVoteUsed: false,
    reminders: [],
  }));
}

export function reorderSeats(players: Player[], from: number, to: number): Player[] {
  const out = [...players];
  out.splice(to, 0, ...out.splice(from, 1));
  return renumber(out);
}

// ---------- dealing ----------

export const COUNT_KEY: Record<RoleType, keyof Counts> = {
  cetatean: "cetateni",
  strain: "straini",
  impostor: "impostori",
  mafia: "mafia",
};

const idsOfType = (type: RoleType) => ROLES.filter((r) => r.type === type).map((r) => r.id);
const pickOne = <T>(pool: T[], rng: Rng): T => pool[Math.floor(rng() * pool.length)];

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** n distinct items from pool; if the pool is too small (19–20 players), repeats fill the rest. */
function draw(pool: string[], n: number, rng: Rng): string[] {
  const s = shuffle(pool, rng);
  return Array.from({ length: n }, (_, i) => (i < s.length ? s[i] : pickOne(pool, rng)));
}

export function countRoles(roleIds: (string | null)[]): Counts {
  const c: Counts = { cetateni: 0, straini: 0, impostori: 0, mafia: 0 };
  for (const id of roleIds) if (id && ROLES_BY_ID[id]) c[COUNT_KEY[ROLES_BY_ID[id].type]]++;
  return c;
}

/** The count table for this many players, using the Nobil variant if Nobil is among roleIds. */
export function targetCounts(roleIds: (string | null)[], playerCount: number): Counts {
  const { base, nobil } = getCounts(playerCount);
  return roleIds.includes("nobil") ? nobil : base;
}

/** A Cetățean not in play, for the Amețit to believe they are. Falls back to any Cetățean if all are in play. */
export function pickFakeCetatean(roleIdsInPlay: (string | null)[], rng: Rng = Math.random): string {
  const all = idsOfType("cetatean");
  const free = all.filter((id) => !roleIdsInPlay.includes(id));
  return pickOne(free.length ? free : all, rng);
}

/** A random seat whose role is good (may be the Profet themselves). */
function pickGoodSeat(roleIds: (string | null)[], rng: Rng): number | undefined {
  const seats = roleIds.flatMap((id, seat) => (id && ROLES_BY_ID[id]?.team === "good" ? [seat] : []));
  return seats.length ? pickOne(seats, rng) : undefined;
}

export interface Deal {
  /** Role id per seat. */
  roleIds: string[];
  ametitShownRoleId?: string;
  falsMafiotSeat?: number;
}

export function dealRandom(playerCount: number, rng: Rng = Math.random): Deal {
  const { base, nobil } = getCounts(playerCount);
  const impostori = draw(idsOfType("impostor"), base.impostori, rng);
  const counts = impostori.includes("nobil") ? nobil : base;
  const roleIds = shuffle(
    [
      ...draw(idsOfType("mafia"), counts.mafia, rng),
      ...impostori,
      ...draw(idsOfType("cetatean"), counts.cetateni, rng),
      ...draw(idsOfType("strain"), counts.straini, rng),
    ],
    rng,
  );
  return {
    roleIds,
    ametitShownRoleId: roleIds.includes("ametit") ? pickFakeCetatean(roleIds, rng) : undefined,
    falsMafiotSeat: roleIds.includes("profet") ? pickGoodSeat(roleIds, rng) : undefined,
  };
}

const FALS: Player["reminders"][number] = { id: "fals-mafiot", fromRoleId: "profet" };
export const hasFalsMafiot = (p: Player) => p.reminders.some((r) => r.id === "fals-mafiot");
const withoutFals = (p: Player): Player =>
  hasFalsMafiot(p) ? { ...p, reminders: p.reminders.filter((r) => r.id !== "fals-mafiot") } : p;

export function applyDeal(players: Player[], deal: Deal): Player[] {
  return players.map((p) => {
    const roleId = deal.roleIds[p.seat] ?? null;
    const q = withoutFals(p);
    return {
      ...q,
      roleId,
      shownRoleId: roleId === "ametit" ? deal.ametitShownRoleId : undefined,
      reminders: p.seat === deal.falsMafiotSeat ? [...q.reminders, FALS] : q.reminders,
    };
  });
}

export function setFalsMafiot(players: Player[], playerId: string): Player[] {
  return players.map((p) => {
    const q = withoutFals(p);
    return p.id === playerId ? { ...q, reminders: [...q.reminders, FALS] } : q;
  });
}

export function setShownRole(players: Player[], playerId: string, roleId: string): Player[] {
  return players.map((p) => (p.id === playerId ? { ...p, shownRoleId: roleId } : p));
}

/** Keep setup extras consistent after a manual change: Amețit gets a fake role, Profet gets a Fals Mafiot. */
function normalizeExtras(players: Player[], rng: Rng): Player[] {
  const inPlay = players.map((p) => p.roleId);
  let out = players.map((p) =>
    p.roleId === "ametit"
      ? p.shownRoleId
        ? p
        : { ...p, shownRoleId: pickFakeCetatean(inPlay, rng) }
      : p.shownRoleId
        ? { ...p, shownRoleId: undefined }
        : p,
  );
  const hasFals = out.some(hasFalsMafiot);
  if (!inPlay.includes("profet") && hasFals) out = out.map(withoutFals);
  if (inPlay.includes("profet") && !hasFals) {
    const seat = pickGoodSeat(inPlay, rng);
    if (seat !== undefined) out = setFalsMafiot(out, out[seat].id);
  }
  return out;
}

/** Manual role override. Allowed even if it breaks the rules; validateSetup reports the problems. */
export function setRole(players: Player[], playerId: string, roleId: string | null, rng: Rng = Math.random): Player[] {
  return normalizeExtras(
    players.map((p) => (p.id === playerId ? { ...p, roleId, shownRoleId: undefined } : p)),
    rng,
  );
}

// ---------- validation ----------

/** Rule problems in the current setup. Warnings only: the Narrator may continue anyway. */
export function validateSetup(state: GameState): string[] {
  const { players } = state;
  const n = players.length;
  const roleIds = players.map((p) => p.roleId);
  const name = (id: string) => ROLES_BY_ID[id]?.name ?? id;
  const w: string[] = [];

  if (n < MIN_PLAYERS || n > MAX_PLAYERS) w.push(`There's no role table for ${n} players (${MIN_PLAYERS}–${MAX_PLAYERS}).`);

  const unassigned = players.filter((p) => !p.roleId);
  if (unassigned.length) w.push(`No role yet: ${unassigned.map((p) => p.name).join(", ")}.`);

  if (n >= MIN_PLAYERS && n <= MAX_PLAYERS) {
    const target = targetCounts(roleIds, n);
    const actual = countRoles(roleIds);
    for (const t of ROLE_TYPES) {
      const k = COUNT_KEY[t];
      if (actual[k] !== target[k]) w.push(`${TYPE_LABELS[t]}: ${actual[k]} dealt, the table says ${target[k]}.`);
    }
  }

  const seen = new Map<string, number>();
  for (const id of roleIds) if (id) seen.set(id, (seen.get(id) ?? 0) + 1);
  for (const [id, k] of seen) if (k > 1) w.push(`${name(id)} is dealt ${k} times.`);

  for (const p of players.filter((p) => p.roleId === "ametit")) {
    if (!p.shownRoleId) w.push(`${p.name} (Amețit) has no fake role.`);
    else if (roleIds.includes(p.shownRoleId))
      w.push(`${p.name} (Amețit) will think they are ${name(p.shownRoleId)}, but ${name(p.shownRoleId)} is in play.`);
  }

  if (roleIds.includes("profet")) {
    const fals = players.find(hasFalsMafiot);
    if (!fals) w.push("The Profet has no Fals Mafiot.");
    else if (fals.roleId && ROLES_BY_ID[fals.roleId]?.team === "evil")
      w.push(`The Fals Mafiot (${fals.name}) is one of the Răi; it should be a good player.`);
  }

  return w;
}

export function startFirstNight(state: GameState, now: Date = new Date()): GameState {
  return {
    ...state,
    phase: { kind: "night", number: 1, step: 0 },
    night: beginNight(state, 1),
    log: [...state.log, { at: now.toISOString(), phase: "Setup", text: "Night 1 started" }],
  };
}

/**
 * Names from pasted text (e.g. a WhatsApp message): one per line or comma-separated, without emoji, bullets or
 * numbering ("1.", "2)", "-", "•").
 */
export function parseNames(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((line) =>
      line
        .replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}]/gu, "")
        .replace(/^\s*(?:\d+\s*[.)\-:]|[-–—•*·>])\s*/u, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
}
