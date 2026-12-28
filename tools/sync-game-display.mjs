// The driving and arena games use different display adapters.
import {copyFile} from 'node:fs/promises';

async function sync(source, targets) {
  const file = folder => new URL('../' + folder + '/platform-display.js', import.meta.url);
  for (const target of targets) await copyFile(file(source), file(target));
}

await sync('standard-study-games/car-parking-3d-playcanvas', [
  'standard-study-games/cargo-crane-3d-playcanvas',
  'standard-study-games/maze-3d-playcanvas',
]);
await sync('standard-study-games/crystal-arena-3d-playcanvas/src', [
  'study-session-games/crystal-arena-3d-playcanvas/src',
  'study-session-games/boss-arena-3d-playcanvas/src',
]);
