// Run with Node.js (ES modules): node tools/generate-boss-arena-layouts.mjs
// Generation only; no tests, CI or application build. The canonical game modules
// supply all shapes and exact ordered character draw layouts.
import {writeFile} from 'node:fs/promises';
import {sphere,pillar,ring,disc} from '../study-session-games/boss-arena-3d/src/math3d.js';
import {createAuthoredMeshes} from '../study-session-games/boss-arena-3d/src/arena-assets.js';
import {createCelestialVisualMeshes} from '../study-session-games/boss-arena-3d/src/arena-celestial-visuals.js';
import {buildOrnamentMeshes} from '../study-session-games/boss-arena-3d/src/arena-detail-assets.js';
import {createCharacterRenderer} from '../study-session-games/boss-arena-3d/src/arena-characters.js';
function encodeLayouts(layouts,geometry){
 // Portable little-endian BAR1: header, fixed records + ASCII shape key, padded to 4 bytes,
 // interleaved float32 local position/normal/part-index and uint16 indices.
 const seen=new Set(),records=[];
 for(const shapes of layouts){const key=shapes.join('|');if(seen.has(key))continue;seen.add(key);
 const count=shapes.reduce((n,s)=>n+geometry[s].vertices.length/6,0),indexCount=shapes.reduce((n,s)=>n+geometry[s].indices.length,0);
 if(shapes.length>96||count>65535||indexCount%3)throw Error('Layout budget exceeded');
 const keyLength=key.length,padded=(keyLength+3)&~3,vertexBytes=count*28,indexBytes=indexCount*2,recordSize=16+padded+vertexBytes+((indexBytes+3)&~3);
 const raw=new Uint8Array(recordSize),v=new DataView(raw.buffer);
 v.setUint32(0,keyLength,true);v.setUint32(4,count,true);v.setUint32(8,indexCount,true);v.setUint32(12,recordSize,true);
 for(let i=0;i<key.length;i++)raw[16+i]=key.charCodeAt(i);
 let vertex=0,index=0;const start=16+padded,idx=start+vertexBytes;
 shapes.forEach((shape,part)=>{const g=geometry[shape],base=vertex;for(let i=0;i<g.vertices.length;i+=6){const at=start+vertex++*28;for(let k=0;k<6;k++)v.setFloat32(at+k*4,g.vertices[i+k],true);v.setFloat32(at+24,part,true);}for(const n of g.indices)v.setUint16(idx+index++*2,base+n,true);});
 records.push({raw,key,parts:shapes.length,vertices:count,triangles:indexCount/3});
 }
 const total=16+records.reduce((n,r)=>n+r.raw.length,0);if(total>4*1024*1024)throw Error('Binary exceeds GitHub per-file budget');
 const out=new Uint8Array(total),dv=new DataView(out.buffer);dv.setUint32(0,0x31524142,true);dv.setUint32(4,1,true);dv.setUint32(8,records.length,true);dv.setUint32(12,total,true);let at=16;for(const r of records){out.set(r.raw,at);at+=r.raw.length;}return {out,stats:records.map(({raw,key,...rest})=>rest)};
}
const geometry={ball:sphere(),facet:sphere(5,8),column:pillar(),spike:pillar(.02,1,7),ring:ring(),floor:disc(),...createAuthoredMeshes(),...createCelestialVisualMeshes(),...buildOrnamentMeshes()};
function capture(kind,detail,phase,flag){
 const shapes=[],record=shape=>shapes.push(shape);
 const rig=createCharacterRenderer({draw:record,part:(_,shape)=>record(shape),getBudget:()=>({detail})});
 const actor={x:0,z:0,heading:0},world={moving:0,bossMoving:0,heroGaitPhase:0,gaitPhase:0,reducedMotion:true,awaken:kind==='hero'&&flag?1:0,phase};
 if(kind==='hero')rig.hero(actor,0,world);else rig.guardian(actor,0,flag,world);
 return shapes;
}
const batches=[['hero-rigid-layouts.bin',[0,1,2].flatMap(d=>[false,true].map(a=>capture('hero',d,1,a)))],...[1,2,3].map(p=>['guardian-phase-'+p+'-layouts.bin',[0,1,2].flatMap(d=>[false,true].map(f=>capture('guardian',d,p,f)))])];
for(const [name,layouts] of batches){const {out,stats}=encodeLayouts(layouts,geometry);await writeFile(new URL('../study-session-games/boss-arena-3d/assets/'+name,import.meta.url),out);console.log(name,out.length,stats);}
