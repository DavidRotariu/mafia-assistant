import { describe, expect, it } from "vitest";
import { ROLES } from "@/lib/data/roles";
import { getCounts, MAX_PLAYERS, MIN_PLAYERS, type Counts } from "@/lib/data/counts";

const sum = (c: Counts) => c.cetateni + c.straini + c.impostori + c.mafia;

describe("roles", () => {
  it("has 22 unique roles", () => {
    expect(ROLES).toHaveLength(22);
    expect(new Set(ROLES.map((r) => r.id)).size).toBe(22);
  });
  it.each(ROLES)("$name has power and example", (r) => {
    expect(r.power.trim()).not.toBe("");
    expect(r.example.trim()).not.toBe("");
  });
  it("team matches type", () => {
    for (const r of ROLES) expect(r.team).toBe(r.type === "cetatean" || r.type === "strain" ? "good" : "evil");
  });
});

describe("getCounts", () => {
  for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) {
    it(`sums to ${n}, Nobil variant is +2 Străini / −2 Cetățeni`, () => {
      const { base, nobil } = getCounts(n);
      expect(sum(base)).toBe(n);
      expect(sum(nobil)).toBe(n);
      expect(base.mafia).toBe(1);
      expect(nobil).toEqual({ ...base, cetateni: base.cetateni - 2, straini: base.straini + 2 });
    });
  }
  it("matches the Nobil example at 7 players", () => {
    expect(getCounts(7).nobil).toEqual({ cetateni: 3, straini: 2, impostori: 1, mafia: 1 });
  });
  it("rejects out-of-range counts", () => {
    expect(() => getCounts(4)).toThrow();
    expect(() => getCounts(21)).toThrow();
  });
});

describe("role icons", () => {
  it("every role has its own icon", async () => {
    const { ROLES, ROLE_ICONS } = await import("@/lib/data/roles");
    expect(ROLES.every((r) => ROLE_ICONS[r.id])).toBe(true);
    expect(new Set(ROLES.map((r) => ROLE_ICONS[r.id])).size).toBe(ROLES.length);
  });
});
