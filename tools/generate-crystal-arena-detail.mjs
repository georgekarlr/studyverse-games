// Original authored detail profiles, generated offline. No runtime dependency.
import {writeFileSync} from 'node:fs';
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
writeFileSync(new URL('../standard-study-games/crystal-arena-3d/assets/crystal-detail.glb',import.meta.url),encode(buildMeshes(profiles)));
