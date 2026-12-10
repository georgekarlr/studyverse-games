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
const map=new Uint8Array(128*128);
for(let y=0;y<128;y++)for(let x=0;x<128;x++){
 const u=x/128*2*Math.PI,v=y/128*2*Math.PI;
 map[y*128+x]=Math.round(Math.max(0,Math.min(255,128+38*Math.sin(u*5+Math.sin(v*3))*Math.cos(v*7)+23*Math.cos(u*2-v*3)+14*Math.cos(u*11+v*9))));
}
await writeFile(new URL('celestial-ornaments.bin',folder),new Uint8Array(buffer));
await writeFile(new URL('celestial-material-detail.bin',folder),map);
