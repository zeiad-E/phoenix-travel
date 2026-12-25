import { clamp } from '@/lib/motion';

/**
 * Where the camera is and what it looks at, by scroll position. `side` is how far the subject sits
 * from the middle, away from the text (share of the width); `lift` moves it up on phones, where the
 * text is below it (share of the height).
 *            p     eye                 look at             side
 */
const WIDE = [
  [0.0, [-3, 3.6, 72], [0, 12, 0], 0.19],
  [0.1, [2, 4.2, 64], [0, 11, 0], 0.19],
  [0.2, [24, 6.6, 24], [0.5, 4.6, 0], 0.17],
  [0.28, [31, 5.6, 11], [0.5, 4.6, 0], 0.17],
  [0.38, [34, 37, 17], [43, 25, 66], 0.14],
  [0.47, [50, 33, 17], [44, 22.5, 72], 0.14],
  [0.57, [3, 8.5, 178], [17, 11, 236], 0.17],
  [0.66, [15, 9.5, 184], [18, 11.5, 236], 0.17],
  [0.73, [12, 40, 232], [8, 20, 400], 0.05],
  [0.81, [1.5, 5.9, 506.5], [6.4, 5.7, 522], 0.15],
  [0.88, [3.4, 5.6, 508], [6.2, 6, 522], 0.15],
  [0.95, [4, 6, 482], [4, 30.5, 580], 0],
  [1.0, [4, 6.4, 480], [4, 31, 580], 0],
];
const TALL = [
  [0.0, [-5, 4, 98], [-3, 14, 0], 0],
  [0.1, [0, 4.4, 88], [-2, 13, 0], 0],
  [0.2, [34, 9, 34], [0, 4, 0], 0],
  [0.28, [45, 8, 17], [0, 4, 0], 0],
  [0.38, [27, 40, -10], [40, 22, 66], 0],
  [0.47, [50, 36, -6], [43, 20, 74], 0],
  [0.57, [9, 9, 168], [17, 12, 236], 0],
  [0.66, [14, 10, 172], [18, 12, 236], 0],
  [0.73, [12, 44, 232], [8, 20, 400], 0],
  [0.81, [3.4, 6.6, 502], [6, 5, 522], 0],
  [0.88, [4.6, 6.2, 503.5], [6, 5.3, 522], 0],
  [0.95, [4, 6, 474], [4, 36, 580], 0],
  [1.0, [4, 6.4, 472], [4, 37, 580], 0],
];

/** A smooth curve through the keys that never swings past them (monotone cubic). */
function track(keys) {
  const p = keys.map((k) => k[0]);
  const rows = keys.map(([, eye, look, side]) => [...eye, ...look, side]);
  const slope = rows.slice(1).map((row, i) => row.map((v, c) => (v - rows[i][c]) / (p[i + 1] - p[i])));
  const tangent = rows.map((row, i) =>
    row.map((_, c) => {
      const a = slope[i - 1]?.[c];
      const b = slope[i]?.[c];
      if (a === undefined || b === undefined) return a ?? b;
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    }),
  );
  return (at, out) => {
    const x = clamp(at);
    let i = 0;
    while (i < p.length - 2 && x > p[i + 1]) i++;
    const h = p[i + 1] - p[i];
    const t = (x - p[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    for (let c = 0; c < 7; c++) {
      out[c] = rows[i][c] * (2 * t3 - 3 * t2 + 1) + tangent[i][c] * h * (t3 - 2 * t2 + t) + rows[i + 1][c] * (3 * t2 - 2 * t3) + tangent[i + 1][c] * h * (t3 - t2);
    }
    return out;
  };
}

export const wideTrack = track(WIDE);
export const tallTrack = track(TALL);
