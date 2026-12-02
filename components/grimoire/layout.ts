export interface CircleLayout {
  /** Token box size in px. */
  w: number;
  h: number;
  /** Token centres in px, seat order: seat 1 at the top, then clockwise. */
  points: { x: number; y: number }[];
}

const MAX_W = 112;
const MIN_W = 44;
const GAP = 6; // room for the seat badge and skull on token corners
const ratio = (w: number) => Math.max(44, Math.round(w * 0.78)); // ≥ 44px tap target

/** n points spaced evenly by arc length (not angle) on the ellipse inscribed in width×height, inset by the token. */
function place(n: number, width: number, height: number, w: number, h: number) {
  const a = (width - w) / 2;
  const b = (height - h) / 2;
  const STEPS = 720;
  const pts: { x: number; y: number }[] = [];
  const len: number[] = [0];
  for (let i = 0; i <= STEPS; i++) {
    const t = (i / STEPS) * 2 * Math.PI;
    pts.push({ x: width / 2 + a * Math.sin(t), y: height / 2 - b * Math.cos(t) });
    if (i > 0) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = len[STEPS];
  let j = 0;
  return Array.from({ length: n }, (_, k) => {
    const target = (k * total) / n;
    while (len[j + 1] < target) j++;
    return pts[j];
  });
}

const overlaps = (p: { x: number; y: number }[], w: number, h: number) =>
  p.some((a, i) => p.some((b, j) => j > i && Math.abs(a.x - b.x) < w + GAP && Math.abs(a.y - b.y) < h + GAP));

/** The biggest tokens that fit n players around the ellipse without overlapping. */
export function circleLayout(n: number, width: number, height: number): CircleLayout {
  let w = MAX_W;
  for (; w > MIN_W; w -= 2) if (!overlaps(place(n, width, height, w, ratio(w)), w, ratio(w))) break;
  return { w, h: ratio(w), points: place(n, width, height, w, ratio(w)) };
}
