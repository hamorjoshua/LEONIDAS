export const range = (n) => Array.from({ length: n }, (_, i) => i);
export const zeros = (n) => Array(n).fill(0);
export const sum = (a) => a.reduce((v, x) => v + x, 0);
export function shuffle(items, s) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    const j = s.seed % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const ring = [
  [1, 2, 3, 4, 5, 6],
  ...[1, 2, 3, 4, 5, 6].map((i) =>
    [0, (i % 6) + 1, ((i + 4) % 6) + 1].sort((a, b) => a - b),
  ),
];
export function hit(threats, damage) {
  let points = 0;
  for (let t = 3; t >= 1; t--)
    while (damage >= t && threats.includes(t)) {
      threats.splice(threats.indexOf(t), 1);
      damage -= t;
      points += t - 1;
    }
  return points;
}
export function take(a, x) {
  const i = a.indexOf(x);
  if (i >= 0) a.splice(i, 1);
  return i >= 0;
}
