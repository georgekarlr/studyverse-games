// Asset generation only; no testing, build or CI dependencies.
// Run using Node.js ES modules from the repository root.
import {writeFile} from 'node:fs/promises';
import {createDetailedProfiles} from '../study-session-games/boss-arena-3d/src/arena-mesh-lod.js';

const folder=new URL('../study-session-games/boss-arena-3d/assets/',import.meta.url);
function encodeGlb(meshes){
 let offset=0;const views=[],accessors=[],chunks=[],models=[];
 function add(data,component,type,count,target,min,max){
  const n=data.byteLength,padded=(n+3)&~3,raw=new Uint8Array(padded),v=new DataView(raw.buffer);
  for(let i=0;i<data.length;i++)if(component===5126)v.setFloat32(i*4,data[i],true);else v.setUint16(i*2,data[i],true);
  const view=views.length;views.push({buffer:0,byteOffset:offset,byteLength:n,target});chunks.push(raw);offset+=padded;
  const id=accessors.length;accessors.push({bufferView:view,componentType:component,count,type,...(min?{min,max}:{})});return id;
 }
 for(const [name,m] of Object.entries(meshes)){
  const pos=[],norm=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<m.vertices.length;i+=6)for(let k=0;k<3;k++){const x=m.vertices[i+k];pos.push(x);norm.push(m.vertices[i+k+3]);min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);}
  models.push({name,primitives:[{attributes:{POSITION:add(new Float32Array(pos),5126,'VEC3',pos.length/3,34962,min,max),NORMAL:add(new Float32Array(norm),5126,'VEC3',norm.length/3,34962)},indices:add(m.indices,5123,'SCALAR',m.indices.length,34963),mode:4}]});
 }
 const doc={asset:{version:'2.0',generator:'StudyVerse original celestial detail'},buffers:[{byteLength:offset}],bufferViews:views,accessors,meshes:models,nodes:models.map((m,i)=>({mesh:i,name:m.name})),scenes:[{nodes:models.map((_,i)=>i)}],scene:0};
 const json=new TextEncoder().encode(JSON.stringify(doc)),len=(json.length+3)&~3,total=28+len+offset,out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,len,true);dv.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+len);out.set(json,20);dv.setUint32(20+len,offset,true);dv.setUint32(24+len,0x004e4942,true);
 let at=28+len;for(const c of chunks){out.set(c,at);at+=c.length;}return out;
}
function materialArray(){
 const size=256,map=new Uint8Array(size*size*4);
 for(let l=0;l<4;l++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size*2*Math.PI,v=y/size*2*Math.PI;
  const terms=[35*Math.sin(u*5+Math.sin(v*3))*Math.cos(v*7)+22*Math.cos(u*2-v*3),28*Math.cos(u*12+v*2)+14*Math.sin(v*24),38*Math.sin(u*3+v*4)*Math.sin(u*7-v*2),24*Math.cos(u*16)*Math.cos(v*16)+12*Math.sin(u*3-v*7)];
  map[l*size*size+y*size+x]=Math.round(Math.max(0,Math.min(255,128+terms[l]+9*Math.cos(u*11+v*9))));
 }return map;
}
for(const [name,bytes] of Object.entries({'celestial-rigid-detail.glb':encodeGlb(createDetailedProfiles()),'celestial-material-array.bin':materialArray()}))await writeFile(new URL(name,folder),bytes);
