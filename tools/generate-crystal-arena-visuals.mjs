// Offline authoring only. The packaged base GLB is the authoritative source of the original six rigid meshes.
import {readFileSync,writeFileSync} from 'node:fs';
const folder=new URL('../standard-study-games/crystal-arena-3d/assets/',import.meta.url);
function surface(rows,cols,sample){let vertices=[],indices=[];for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++)vertices.push(...sample(y/rows,x/cols));for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const a=y*(cols+1)+x,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1);}return {vertices,indices};}
const PI=Math.PI;
const templeMeshes={disc:surface(1,96,(v,u)=>[v*Math.cos(u*2*PI),0,v*Math.sin(u*2*PI),0,1,0]),ring:surface(8,96,(v,u)=>{const a=u*2*PI,b=v*2*PI,x=Math.cos(a),z=Math.sin(a),t=.008;return [x*(1+t*Math.cos(b)),Math.sin(b)*.12,z*(1+t*Math.cos(b)),x*Math.cos(b),Math.sin(b),z*Math.cos(b)];}),facet:surface(2,12,(v,u)=>{const a=u*2*PI,y=2*v-1,r=1-Math.abs(y)*.9,x=Math.cos(a),z=Math.sin(a),ny=v<.5?-.9:.9,l=Math.hypot(1,ny);return [r*x,y,r*z,x/l,ny/l,z/l];})};
for(const m of Object.values(templeMeshes)){const out=[];for(let i=0;i<m.indices.length;i+=3){const q=m.indices.slice(i,i+3).map(k=>m.vertices.slice(k*6,k*6+3));const a=q[1].map((v,j)=>v-q[0][j]),b=q[2].map((v,j)=>v-q[0][j]);if(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-8)out.push(...m.indices.slice(i,i+3));}m.indices=out;}

function makeProfile(rows,segments,flutes=0,lobes=8,twist=0){
 const vertices=[],indices=[],tau=Math.PI*2;
 const point=(j,a)=>{const [y,r,d]=rows[j],q=1+flutes*Math.cos(a*lobes),t=a+twist*y;return [r*q*Math.cos(t),y,d*q*Math.sin(t)];};
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(let j=0;j<rows.length;j++)for(let i=0;i<=segments;i++){
  const a=i*tau/segments,p=point(j,a),u=sub(point(j,a+.001),point(j,a-.001)),v=sub(point(Math.min(j+1,rows.length-1),a),point(Math.max(j-1,0),a));const n=cross(v,u),l=Math.hypot(...n)||1;vertices.push(...p,...n.map(x=>x/l));
 }
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,b,a+1,a+1,b,b+1);}
 for(const j of [0,rows.length-1]){
  const start=vertices.length/6,sign=j===0?-1:1;vertices.push(0,rows[j][0],0,0,sign,0);
  for(let i=0;i<=segments;i++)vertices.push(...point(j,i*tau/segments),0,sign,0);
  for(let i=0;i<segments;i++)if(sign<0)indices.push(start,start+i+1,start+i+2);else indices.push(start,start+i+2,start+i+1);
 }
 return {vertices,indices};
}
function makeGem(segments){
 const vertices=[],indices=[],rings=[[-1,.045],[-.64,.64],[.12,1],[.52,.78],[.88,.24],[1,.035]];
 const point=(j,i)=>{const [y,r]=rings[j],a=i*Math.PI*2/segments+(j%2?.06:0);return [r*Math.cos(a),y,r*Math.sin(a)];};
 function face(a,b,c){const u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n),k=vertices.length/6;for(const p of [a,b,c])vertices.push(...p,...n.map(x=>x/l));indices.push(k,k+1,k+2);}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=point(j,i),b=point(j+1,i),c=point(j+1,i+1),d=point(j,i+1);face(a,b,c);face(a,c,d);}
 for(let i=0;i<segments;i++){face([0,-1,0],point(0,i),point(0,i+1));face([0,1,0],point(rings.length-1,i+1),point(rings.length-1,i));}
 return {vertices,indices};
}
const profiles={
  "heroCuirass": [
    [
      -1,
      0.61,
      0.61
    ],
    [
      -0.78,
      0.78,
      0.73
    ],
    [
      -0.57,
      0.78,
      0.76
    ],
    [
      -0.34,
      0.86,
      0.82
    ],
    [
      0.1,
      1,
      0.99
    ],
    [
      0.42,
      1,
      0.91
    ],
    [
      0.7,
      0.9,
      0.79
    ],
    [
      0.86,
      0.75,
      0.66
    ],
    [
      1,
      0.54,
      0.52
    ]
  ],
  "heroHelm": [
    [
      -1,
      0.51,
      0.55
    ],
    [
      -0.8,
      0.72,
      0.79
    ],
    [
      -0.52,
      0.91,
      0.91
    ],
    [
      0.06,
      1,
      1
    ],
    [
      0.33,
      0.97,
      0.96
    ],
    [
      0.62,
      0.79,
      0.83
    ],
    [
      0.81,
      0.61,
      0.63
    ],
    [
      1,
      0.31,
      0.34
    ]
  ],
  "guardianCarapace": [
    [
      -1,
      0.49,
      0.52
    ],
    [
      -0.78,
      0.7,
      0.71
    ],
    [
      -0.51,
      0.79,
      0.79
    ],
    [
      -0.22,
      0.9,
      0.88
    ],
    [
      0.16,
      1,
      1
    ],
    [
      0.52,
      0.95,
      0.94
    ],
    [
      0.78,
      0.73,
      0.72
    ],
    [
      1,
      0.42,
      0.44
    ]
  ],
  "templeColumn": [
    [
      -1,
      1,
      1
    ],
    [
      -0.94,
      1,
      1
    ],
    [
      -0.87,
      0.83,
      0.83
    ],
    [
      -0.78,
      0.68,
      0.68
    ],
    [
      -0.65,
      0.66,
      0.66
    ],
    [
      0.6,
      0.6,
      0.6
    ],
    [
      0.71,
      0.7,
      0.7
    ],
    [
      0.81,
      0.82,
      0.82
    ],
    [
      0.9,
      1,
      1
    ],
    [
      1,
      1,
      1
    ]
  ],
  "altarCrown": [
    [
      -1,
      1,
      1
    ],
    [
      -0.85,
      1,
      1
    ],
    [
      -0.72,
      0.91,
      0.91
    ],
    [
      -0.59,
      0.98,
      0.98
    ],
    [
      -0.42,
      0.79,
      0.79
    ],
    [
      -0.12,
      0.72,
      0.72
    ],
    [
      0.18,
      0.75,
      0.75
    ],
    [
      0.41,
      0.88,
      0.88
    ],
    [
      0.63,
      0.87,
      0.87
    ],
    [
      0.83,
      0.62,
      0.62
    ],
    [
      1,
      0.55,
      0.55
    ]
  ],
  "reliefSeal": [
    [
      -1,
      0.62,
      0.62
    ],
    [
      -0.72,
      0.86,
      0.86
    ],
    [
      -0.42,
      1,
      1
    ],
    [
      0.04,
      0.99,
      0.99
    ],
    [
      0.31,
      0.79,
      0.79
    ],
    [
      0.57,
      0.88,
      0.88
    ],
    [
      0.78,
      0.61,
      0.61
    ],
    [
      1,
      0.46,
      0.46
    ]
  ]
};
function buildMeshes(profiles){const meshes={};for(const [name,rows] of Object.entries(profiles)){const flutes=name==='templeColumn'?.095:.055,lobes=name==='templeColumn'?12:8;meshes[name]=makeProfile(rows,48,flutes,lobes,0);meshes[name+'Low']=makeProfile(rows.filter((_,i)=>i===0||i===rows.length-1||i%2===0),16,flutes,lobes,0);}meshes.answerGem=makeGem(12);meshes.answerGemLow=makeGem(6);return meshes;}
function encode(meshes){
 const doc={asset:{version:"2.0",generator:"StudyVerse Crystal Arena detail"},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],buffers:[{byteLength:0}],bufferViews:[],accessors:[]};let chunks=[],at=0;
 for(const [name,m] of Object.entries(meshes)){const vb=new Uint8Array(m.vertices.length*4),vd=new DataView(vb.buffer);m.vertices.forEach((v,i)=>vd.setFloat32(i*4,v,true));const ib=new Uint8Array((m.indices.length*2+3)&~3),id=new DataView(ib.buffer);m.indices.forEach((v,i)=>id.setUint16(i*2,v,true));const vi=doc.bufferViews.length;doc.bufferViews.push({buffer:0,byteOffset:at,byteLength:vb.length,byteStride:24,target:34962});chunks.push(vb);at+=vb.length;doc.bufferViews.push({buffer:0,byteOffset:at,byteLength:m.indices.length*2,target:34963});chunks.push(ib);at+=ib.length;const ai=doc.accessors.length,n=m.vertices.length/6,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let j=0;j<n;j++)for(let k=0;k<3;k++){const v=Math.fround(m.vertices[j*6+k]);min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);}doc.accessors.push({bufferView:vi,byteOffset:0,componentType:5126,count:n,type:"VEC3",min,max},{bufferView:vi,byteOffset:12,componentType:5126,count:n,type:"VEC3"},{bufferView:vi+1,componentType:5123,count:m.indices.length,type:"SCALAR"});doc.meshes.push({name,primitives:[{attributes:{POSITION:ai,NORMAL:ai+1},indices:ai+2,mode:4}]});doc.nodes.push({mesh:doc.meshes.length-1,name});doc.scenes[0].nodes.push(doc.nodes.length-1);}
 doc.buffers[0].byteLength=at;let j=JSON.stringify(doc);while(j.length%4)j+=" ";const glb=new Uint8Array(28+j.length+at),d=new DataView(glb.buffer);d.setUint32(0,0x46546c67,true);d.setUint32(4,2,true);d.setUint32(8,glb.length,true);d.setUint32(12,j.length,true);d.setUint32(16,0x4e4f534a,true);for(let i=0;i<j.length;i++)glb[20+i]=j.charCodeAt(i);d.setUint32(20+j.length,at,true);d.setUint32(24+j.length,0x004e4942,true);let off=28+j.length;for(const ch of chunks){glb.set(ch,off);off+=ch.length;}return glb;
}

function unpack(raw){const v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),len=v.getUint32(12,true),doc=JSON.parse(String.fromCharCode(...raw.subarray(20,20+len))),start=28+len;return doc.meshes.map(m=>{const q=m.primitives[0],a=doc.accessors[q.attributes.POSITION],b=doc.accessors[q.attributes.NORMAL],c=doc.accessors[q.indices],pv=doc.bufferViews[a.bufferView],iv=doc.bufferViews[c.bufferView];if(pv.byteStride!==24||a.byteOffset!==0||b.byteOffset!==12||a.bufferView!==b.bufferView)throw Error("Unexpected vertex layout");return {name:m.name,vertices:raw.slice(start+pv.byteOffset,start+pv.byteOffset+pv.byteLength),indices:raw.slice(start+(iv.byteOffset??0),start+(iv.byteOffset??0)+iv.byteLength),count:a.count,ic:c.count,min:a.min,max:a.max};});}
function geometry(record){const dv=new DataView(record.vertices.buffer,record.vertices.byteOffset,record.vertices.byteLength),di=new DataView(record.indices.buffer,record.indices.byteOffset,record.indices.byteLength);return {vertices:Array.from({length:record.vertices.length/4},(_,i)=>dv.getFloat32(i*4,true)),indices:Array.from({length:record.ic},(_,i)=>di.getUint16(i*2,true))};}
const rigNames=new Set(["helmet","shoulder","greave","guardianPlate","plinth","crystal"]);
const rig=Object.fromEntries(unpack(readFileSync(new URL('crystal-base.glb',folder))).filter(m=>rigNames.has(m.name)).map(m=>[m.name,geometry(m)]));
if(Object.keys(rig).length!==rigNames.size)throw Error('Canonical rigid mesh library incomplete.');
writeFileSync(new URL('crystal-base.glb',folder),encode({...rig,...templeMeshes}));
writeFileSync(new URL('crystal-detail.glb',folder),encode(buildMeshes(profiles)));
writeFileSync(new URL('crystal-ui.svg',folder),"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"96\" height=\"864\" viewBox=\"0 0 24 216\"><defs><radialGradient id=\"joy\"><stop stop-color=\"#334d5b\"/><stop offset=\"1\" stop-color=\"#142432\"/></radialGradient><radialGradient id=\"thumb\" cx=\".35\" cy=\".25\"><stop stop-color=\"#b4c3ca\"/><stop offset=\"1\" stop-color=\"#324957\"/></radialGradient><radialGradient id=\"orb\" cx=\".35\" cy=\".25\"><stop stop-color=\"#39576b\"/><stop offset=\"1\" stop-color=\"#152230\"/></radialGradient></defs><g transform=\"translate(0 0)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 11v6M12 7v1\"/></g><g transform=\"translate(0 24)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M12 2.5l2 3.1 3.7-.1 1.8 3.2-1.8 3.2 1.8 3.2-1.8 3.2-3.7-.1-2 3.1-2-3.1-3.7.1-1.8-3.2 1.8-3.2-1.8-3.2 1.8-3.2 3.7.1Z\"/><circle cx=\"12\" cy=\"12\" r=\"3.2\"/></g><g transform=\"translate(0 48)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path fill=\"#a8e4fa\" d=\"M3 5 11 12 3 19 6 12Z M11 4 22 12 11 20 15 12Z\"/></g><g transform=\"translate(0 72)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path fill=\"#c5a9ee\" d=\"M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z\"/><path d=\"M12 7v10M7 12h10\"/></g><g transform=\"translate(0 96)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path fill=\"#f5d68c\" d=\"M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z\"/><path d=\"M12 7v10M7 12h10\"/></g><g transform=\"translate(0 120)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path fill=\"#87d7df\" d=\"M12 2 21 9 12 22 3 9Z\"/><path d=\"M3 9h18M12 2v20\"/></g><g transform=\"translate(0 144)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"11\" fill=\"url(#joy)\" stroke=\"#a69b7e\"/><circle cx=\"12\" cy=\"12\" r=\"8.7\" stroke=\"#607784\" stroke-width=\".4\"/></g><g transform=\"translate(0 168)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"11\" fill=\"url(#thumb)\" stroke=\"#dfd0ac\"/><circle cx=\"12\" cy=\"12\" r=\"9.5\" stroke=\"#a8bac0\" stroke-width=\".4\"/></g><g transform=\"translate(0 192)\" fill=\"none\" stroke=\"#deebef\" stroke-width=\"1.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"11\" fill=\"url(#orb)\" stroke=\"#a69b7e\"/><circle cx=\"12\" cy=\"12\" r=\"9.6\" stroke=\"#607784\" stroke-width=\".4\"/></g></svg>");
