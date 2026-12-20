// Each game folder must remain independently importable.
import {copyFile} from 'node:fs/promises';
const source=new URL('../standard-study-games/crystal-arena-3d/src/platform-display.js',import.meta.url);
for(const folder of [
  'standard-study-games/car-parking-3d',
  'standard-study-games/cargo-crane-3d',
  'standard-study-games/maze-3d',
  'study-session-games/crystal-arena-3d/src',
  'study-session-games/boss-arena-3d/src',
]){
  await copyFile(source,new URL('../'+folder+'/platform-display.js',import.meta.url));
}
