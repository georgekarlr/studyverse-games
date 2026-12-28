// Every slot shares a dry dock at either end. Keep the runner in local
// coordinates for collision and project to world space only for drawing.
export const span = 24;
export const courseSize = 5;
export function routeFor(round, seed = 0) {
  // 37 is coprime to 120. Visit every permutation before repeating.
  let rank = (seed + round * 37) % 120;
  const remaining = [1, 2, 3, 4, 5],
    order = [];
  for (const stride of [24, 6, 2, 1, 1]) {
    order.push(remaining.splice(Math.floor(rank / stride), 1)[0]);
    rank %= stride;
  }
  return { order, speed: 1.25 + (round % 5) * 0.05, phase: (round * 0.73) % 4.8 };
}
export function distance(p) {
  return p.slot * span + p.s;
}
export function progressOf(p) {
  return Math.max(0, Math.min(1, (distance(p) - 2) / ((p.route.order.length - 1) * span + 19)));
}
