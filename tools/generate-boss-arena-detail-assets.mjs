// Rebuild the original optional asset files. No external assets or dependencies.
import {writeFile} from 'node:fs/promises';
import {buildOrnamentMeshes} from '../study-session-games/boss-arena-3d/src/arena-detail-assets.js';
const folder=new URL('../study-session-games/boss-arena-3d/assets/',import.meta.url);
const records=Object.values(buildOrnamentMeshes());
const size=12+records.reduce((s,m)=>s+((8+m.vertices.byteLength+m.indices.byteLength+3)&~3),0);
const buffer=new ArrayBuffer(size),v=new DataView(buffer);
v.setUint32(0,0x314f4142,true);v.setUint32(4,records.length,true);v.setUint32(8,size,true);
let at=12;
for(const m of records){
 v.setUint32(at,m.vertices.length/6,true);v.setUint32(at+4,m.indices.length,true);at+=8;
 for(const x of m.vertices){v.setFloat32(at,x,true);at+=4;}
 for(const x of m.indices){v.setUint16(at,x,true);at+=2;}
 at=(at+3)&~3;
}
await writeFile(new URL('celestial-ornaments.bin',folder),new Uint8Array(buffer));
