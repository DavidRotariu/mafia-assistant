import { describe, expect, it } from "vitest";
import { circleLayout } from "@/components/grimoire/layout";

// Circle area on a 375×812 phone: full width minus padding, height between header and footer.
const W = 359;
const H = 640;

describe("circleLayout", () => {
  for (let n = 5; n <= 20; n++) {
    it(`fits ${n} players on a 375px screen without overlap`, () => {
      const { w, h, points } = circleLayout(n, W, H);
      expect(points).toHaveLength(n);
      expect(w).toBeGreaterThanOrEqual(52);
      for (const p of points) {
        expect(p.x - w / 2).toBeGreaterThanOrEqual(-0.5);
        expect(p.x + w / 2).toBeLessThanOrEqual(W + 0.5);
        expect(p.y - h / 2).toBeGreaterThanOrEqual(-0.5);
        expect(p.y + h / 2).toBeLessThanOrEqual(H + 0.5);
      }
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const sep = Math.abs(points[i].x - points[j].x) >= w || Math.abs(points[i].y - points[j].y) >= h;
          expect(sep, `tokens ${i + 1} and ${j + 1}`).toBe(true);
        }
    });
  }

  it("puts seat 1 at the top and goes clockwise", () => {
    const { points } = circleLayout(8, W, H);
    expect(points[0].x).toBeCloseTo(W / 2);
    expect(points[0].y).toBeLessThan(points[4].y);
    expect(points[2].x).toBeGreaterThan(W / 2); // seat 3 is on the right
  });

  it("uses bigger tokens for fewer players", () => {
    expect(circleLayout(5, W, H).w).toBeGreaterThan(circleLayout(20, W, H).w);
  });
});
