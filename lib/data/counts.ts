export interface Counts {
  cetateni: number;
  straini: number;
  impostori: number;
  mafia: number;
}

// Index 0 = 5 players … index 10 = 15+ players (15–20).
const CETATENI = [3, 3, 5, 5, 5, 7, 7, 7, 9, 9, 9];
const STRAINI = [0, 1, 0, 1, 2, 0, 1, 2, 0, 1, 2];
const IMPOSTORI = [1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3];

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 20;

/** Base counts plus the variant with Nobil in play (+2 Străini, −2 Cetățeni). */
export function getCounts(playerCount: number): { base: Counts; nobil: Counts } {
  if (!Number.isInteger(playerCount) || playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    throw new RangeError(`Player count must be ${MIN_PLAYERS}–${MAX_PLAYERS}, got ${playerCount}`);
  }
  const i = Math.min(playerCount, 15) - MIN_PLAYERS;
  // 16–20 players: the table stops at 15, so extra players are added as Cetățeni.
  const extra = playerCount - Math.min(playerCount, 15);
  const base: Counts = { cetateni: CETATENI[i] + extra, straini: STRAINI[i], impostori: IMPOSTORI[i], mafia: 1 };
  return { base, nobil: { ...base, cetateni: base.cetateni - 2, straini: base.straini + 2 } };
}
