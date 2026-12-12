// Offline-only GLB authoring; portable PNG and runtime R8 mask share authored alpha values.
function concat(chunks){const out=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let at=0;for(const c of chunks){out.set(c,at);at+=c.length;}return out;}

function u32(n){return new Uint8Array([n>>>24,n>>>16&255,n>>>8&255,n&255]);}

function ascii(s){return Uint8Array.from(s,c=>c.charCodeAt(0));}

function pngChunk(name,data){const body=concat([ascii(name),data]);let crc=0xffffffff;for(const b of body){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return concat([u32(data.length),body,u32((crc^0xffffffff)>>>0)]);}

function storedZlib(data){const chunks=[new Uint8Array([0x78,0x01])];let a=1,b=0;for(let i=0;i<data.length;i+=65535){const n=Math.min(65535,data.length-i);chunks.push(new Uint8Array([i+n===data.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255]),data.subarray(i,i+n));}for(const x of data){a=(a+x)%65521;b=(b+a)%65521;}chunks.push(u32((b<<16)|a));return concat(chunks);}

function shieldPattern(){const size=256,mask=new Uint8Array(size*size),rows=new Uint8Array((size+1)*size),palette=new Uint8Array(24).fill(255),alpha=Uint8Array.from({length:8},(_,i)=>i*16);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=(x+.5)/size,v=(y+.5)/size,a=Math.abs(((u*12+v*4)%1)-.5),b=Math.abs(((u*12-v*4+8)%1)-.5),line=Math.min(a,b)<.045?2:0,band=(Math.abs(v-.77)<.012||Math.abs(v-.89)<.009)?2:0,star=a<.11&&b<.11?2:0,fade=Math.min(1,v*8,(1-v)*12),idx=Math.max(0,Math.min(7,Math.round((1+line+band+star)*fade)));mask[y*size+x]=alpha[idx];rows[y*(size+1)+1+x]=idx;}
 return {mask,png:concat([new Uint8Array([137,80,78,71,13,10,26,10]),pngChunk('IHDR',concat([u32(size),u32(size),new Uint8Array([8,3,0,0,0])])),pngChunk('PLTE',palette),pngChunk('tRNS',alpha),pngChunk('IDAT',storedZlib(rows)),pngChunk('IEND',new Uint8Array())])};}

function buildShieldGlb(){const segments=16,bands=8,verts=[],idx=[],round=n=>Math.round(n*1e6)/1e6;
 function vertex(theta,phi,u,v){const x=round(Math.sin(theta)*Math.cos(phi)),y=round(Math.cos(theta)),z=round(Math.sin(theta)*Math.sin(phi));verts.push(x,y,z,x,y,z,round(u),round(v));}
 for(let j=1;j<=bands;j++)for(let i=0;i<=segments;i++)vertex(j*Math.PI/(2*bands),i*2*Math.PI/segments,i/segments,j/bands);
 for(let i=0;i<segments;i++){const p=verts.length/8;vertex(0,0,(i+.5)/segments,0);idx.push(p,i+1,i);}
 for(let j=0;j<bands-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+1,c=a+segments+1,d=c+1;idx.push(a,b,c,b,d,c);}
 const vb=new Uint8Array(verts.length*4),v=new DataView(vb.buffer);verts.forEach((n,i)=>v.setFloat32(i*4,n,true));const ib=new Uint8Array(idx.length*2),iv=new DataView(ib.buffer);idx.forEach((n,i)=>iv.setUint16(i*2,n,true));const {mask,png}=shieldPattern(),align=n=>(n+3)&~3,imageOffset=align(vb.length+ib.length),maskOffset=align(imageOffset+png.length),bin=new Uint8Array(align(maskOffset+mask.length));bin.set(vb);bin.set(ib,vb.length);bin.set(png,imageOffset);bin.set(mask,maskOffset);
 const doc={asset:{version:'2.0',generator:'StudyVerse authored transparent shell'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Celestial Shield',mesh:0}],meshes:[{name:'Celestial Shield',primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0,mode:4}]}],buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:vb.length,byteStride:32,target:34962},{buffer:0,byteOffset:vb.length,byteLength:ib.length,target:34963},{buffer:0,byteOffset:imageOffset,byteLength:png.length},{buffer:0,byteOffset:maskOffset,byteLength:mask.length}],accessors:[{bufferView:0,byteOffset:0,componentType:5126,count:verts.length/8,type:'VEC3',min:[-1,0,-1],max:[1,1,1]},{bufferView:0,byteOffset:12,componentType:5126,count:verts.length/8,type:'VEC3'},{bufferView:0,byteOffset:24,componentType:5126,count:verts.length/8,type:'VEC2'},{bufferView:1,byteOffset:0,componentType:5123,count:idx.length,type:'SCALAR'}],images:[{bufferView:2,mimeType:'image/png'}],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:33071}],textures:[{source:0,sampler:0}],materials:[{name:'Tintable celestial veil',alphaMode:'BLEND',doubleSided:false,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1}}],extras:{shieldMaskView:3,shieldMaskSize:256}};
 let json=JSON.stringify(doc);while(json.length%4)json+=' ';const out=new Uint8Array(28+json.length+bin.length),h=new DataView(out.buffer);h.setUint32(0,0x46546c67,true);h.setUint32(4,2,true);h.setUint32(8,out.length,true);h.setUint32(12,json.length,true);h.setUint32(16,0x4e4f534a,true);out.set(ascii(json),20);h.setUint32(20+json.length,bin.length,true);h.setUint32(24+json.length,0x004e4942,true);out.set(bin,28+json.length);return out;}
export {buildShieldGlb};
