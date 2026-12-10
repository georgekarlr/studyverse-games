// Generate the three original Phase 4 asset packs. No dependencies, tests, CI or network.
import {mkdir,writeFile} from 'node:fs/promises';
const profiles={
 'car-parking-3d':[[0,.91,.94,.10],[.13,1,1,.12],[.70,1,1,.13],[1,.86,.92,.15]],
 'cargo-crane-3d':[[0,.94,.94,.035],[.06,1,1,.035],[.94,1,1,.035],[1,.94,.94,.035]],
 'maze-3d':[[0,.94,.94,.10],[.10,1,1,.08],[.86,1,1,.07],[1,.91,.92,.10]]
};
function mesh(profile){
 const rings=profile.map(([z,w,d,c])=>[[-.5+c,-.5],[.5-c,-.5],[.5,-.5+c],[.5,.5-c],[.5-c,.5],[-.5+c,.5],[-.5,.5-c],[-.5,-.5+c]].map(([x,y])=>[x*w,y*d,z]));
 const positions=[],normals=[],indices=[];
 function face(points){const a=points[1].map((x,i)=>x-points[0][i]),b=points[2].map((x,i)=>x-points[0][i]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=Math.hypot(...n),start=positions.length/3;for(const pt of points){positions.push(...pt);normals.push(...n.map(x=>x/length));}for(let i=1;i<points.length-1;i++)indices.push(start,start+i,start+i+1);}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<8;i++){const k=(i+1)%8;face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]]);}
 face([...rings[0]].reverse());face(rings.at(-1));return {positions,normals,indices};
}
function glb(m){
 const arrays=[new Float32Array(m.positions),new Float32Array(m.normals),new Uint16Array(m.indices)],views=[],accessors=[],chunks=[];let offset=0;
 for(let i=0;i<3;i++){const a=arrays[i],bytes=a.byteLength,raw=new Uint8Array((bytes+3)&~3),v=new DataView(raw.buffer);for(let j=0;j<a.length;j++)i===2?v.setUint16(j*2,a[j],true):v.setFloat32(j*4,a[j],true);views.push({buffer:0,byteOffset:offset,byteLength:bytes,target:i===2?34963:34962});const acc={bufferView:i,componentType:i===2?5123:5126,count:i===2?a.length:a.length/3,type:i===2?'SCALAR':'VEC3'};if(i===0){acc.min=[0,1,2].map(k=>Math.min(...m.positions.filter((_,j)=>j%3===k)));acc.max=[0,1,2].map(k=>Math.max(...m.positions.filter((_,j)=>j%3===k)));}accessors.push(acc);chunks.push(raw);offset+=raw.length;}
 const doc={asset:{version:'2.0',generator:'StudyVerse original rigid geometry'},buffers:[{byteLength:offset}],bufferViews:views,accessors,meshes:[{name:'study-detail',primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,mode:4}]}],nodes:[{mesh:0}],scenes:[{nodes:[0]}],scene:0};
 const json=new TextEncoder().encode(JSON.stringify(doc)),len=(json.length+3)&~3,total=28+len+offset,out=new Uint8Array(total),dv=new DataView(out.buffer);dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,len,true);dv.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+len);out.set(json,20);dv.setUint32(20+len,offset,true);dv.setUint32(24+len,0x004e4942,true);let at=28+len;for(const chunk of chunks){out.set(chunk,at);at+=chunk.length;}return out;
}
function surface(kind){
 const size=128,count=65,out=new Uint8Array(16+size*size+count*4),d=new DataView(out.buffer);d.setUint32(0,0x31505653,true);d.setUint32(4,size,true);d.setUint32(8,count,true);d.setUint32(12,out.length,true);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=x/size*Math.PI*2,v=y/size*Math.PI*2,grain=kind===0?22*Math.sin(u*19+v*11)*Math.cos(v*13):kind===1?30*Math.cos(u*14)+10*Math.sin(v*20):25*Math.sin(u*5+Math.sin(v*3))*Math.cos(v*7)+15*Math.cos(u*13-v*11);out[16+y*size+x]=Math.round(Math.max(0,Math.min(255,128+grain)));}
 for(let i=0;i<count;i++){const t=i/(count-1);d.setFloat32(16+size*size+i*4,t*t*(3-2*t),true);}return out;
}
let i=0;for(const [name,profile] of Object.entries(profiles)){const dir=new URL('../standard-study-games/'+name+'/assets/',import.meta.url);await mkdir(dir,{recursive:true});await writeFile(new URL('study-model.glb',dir),glb(mesh(profile)));await writeFile(new URL('study-surface.bin',dir),surface(i++));}
