import { tips, wind } from './simulation.js';
export function guidance(p) {
  let label = tips[p.section - 1];
  if (p.section === 4) {
    const state = wind(p.s >= 12 ? 1 : 0, p.clock);

    label =
      state === 0
        ? 'Calm • Cross now'
        : state === 1
          ? 'Wind rising • Wait'
          : p.s >= 12
            ? 'Wind ←   Steer right'
            : 'Wind →   Steer left';
  }
  if (p.section === 3)
    label =
      Math.cos((2 * Math.PI * (p.clock - 0.95)) / 4.8) > 0
        ? 'First ferry →   Jump at the white stripe'
        : 'First ferry ←   Jump at the white stripe';
  if (p.section === 3 && p.s > 10)
    label =
      Math.cos((2 * Math.PI * (2.8 - p.clock)) / 4.8) > 0
        ? 'Second ferry ←   Ride to the stripe'
        : 'Second ferry →   Ride to the stripe';
  if (p.stun) label = 'Recover your footing';
  return label;
}
