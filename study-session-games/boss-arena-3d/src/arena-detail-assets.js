// Original ornament profiles. The asset stores pre-baked meshes for optional high-quality decoration.
// Existing actor geometry and baked layouts remain canonical and unchanged.
const IDS=['engravedSeal','templeFiligree','crystalMount'];
const PATH='assets/celestial-ornaments.bin';
const LIMIT=256*1024;
export function buildOrnamentMeshes(){
 const out={};
 for(let n=0;n<IDS.length;n++){
  const vertices=[],indices=[],segments=n===0?32:n===1?24:12,teeth=n===0?8:n===1?6:4;
  // Closed annular medallion, beveled inner/outer rims, engraved petal silhouette.
  const rings=[[.58,-.10],[.64,.04],[.76,.13],[.91,.13],[1,.02],[.92,-.10],[.58,-.10]];
  for(let j=0;j<rings.length;j++)for(let i=0;i<=segments;i++){
   const a=i*2*Math.PI/segments,petal=.94+.06*Math.cos(a*teeth),[r,z]=rings[j],prev=rings[Math.max(0,j-1)],next=rings[Math.min(rings.length-1,j+1)];
   const dr=next[0]-prev[0],dz=next[1]-prev[1],len=Math.hypot(dr,dz)||1;
   const nx=dz/len*Math.cos(a),ny=dz/len*Math.sin(a),nz=-dr/len;
   vertices.push(r*petal*Math.cos(a),r*petal*Math.sin(a),z,nx,ny,nz);
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b);}
  out[IDS[n]]={vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
 }
 return out;
}
export function decodeOrnamentMeshes(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<12||buffer.byteLength>LIMIT)throw Error('Invalid arena ornament asset.');
 const v=new DataView(buffer);if(v.getUint32(0,true)!==0x314f4142||v.getUint32(4,true)!==IDS.length||v.getUint32(8,true)!==buffer.byteLength)throw Error('Invalid arena ornament header.');
 let at=12;const out={};
 for(const id of IDS){
  if(at+8>buffer.byteLength)throw Error('Truncated arena ornament.');
  const count=v.getUint32(at,true),length=v.getUint32(at+4,true);at+=8;
  if(count<3||count>2048||length<3||length%3||length>12288||at+count*24+length*2>buffer.byteLength)throw Error('Invalid arena ornament geometry.');
  const vertices=new Float32Array(count*6),indices=new Uint16Array(length);
  for(let i=0;i<vertices.length;i++){const x=v.getFloat32(at,true);at+=4;if(!Number.isFinite(x)||Math.abs(x)>1.01)throw Error('Invalid ornament vertex.');vertices[i]=x;}
  for(let i=0;i<vertices.length;i+=6)if(Math.abs(Math.hypot(vertices[i+3],vertices[i+4],vertices[i+5])-1)>.001)throw Error('Invalid ornament normal.');
  for(let i=0;i<length;i++){const x=v.getUint16(at,true);at+=2;if(x>=count)throw Error('Invalid ornament index.');indices[i]=x;}
  at=(at+3)&~3;out[id]={vertices,indices};
 }
 if(at!==buffer.byteLength)throw Error('Unexpected ornament data.');
 return out;
}
export function ornamentMeshesMatch(original,next){
 return IDS.every(id=>{const a=original[id],b=next[id];return a.vertices.length===b.vertices.length&&a.indices.length===b.indices.length&&a.vertices.every((v,i)=>Math.abs(v-b.vertices[i])<2e-7)&&a.indices.every((v,i)=>v===b.indices[i]);});
}
export async function loadOrnamentMeshes(signal){
 const api=window.StudyVerseAssets;
 if(!api?.has?.(PATH)||typeof api.readArrayBuffer!=='function')return null;
 const meta=api.getMetadata?.(PATH);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength>LIMIT))return null;
 const data=await api.readArrayBuffer(PATH,{signal});return signal.aborted?null:decodeOrnamentMeshes(data);
}
