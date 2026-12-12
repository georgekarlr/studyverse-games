import {writeFileSync} from 'node:fs';
import {buildSessionAssets} from './session-assets-core.mjs';
import {OBJECTS} from '../src/rendering/asset-manifest.js';
for(const a of buildSessionAssets()){if(JSON.stringify(OBJECTS[a.name])!==JSON.stringify(a.desc))throw Error('Manifest needs regeneration');writeFileSync(new URL('../'+a.path,import.meta.url),new Uint8Array(a.buffer));console.log(a.name,a.buffer.byteLength);}
