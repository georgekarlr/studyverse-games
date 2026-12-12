// Asset-authored local skeleton and periodic rotation basis. No simulation state.
import {multiply,transform} from './math3d.js';
const layout=function bindLayout(kind){const b={};if(kind==="hero")Object.assign(b,{head:[0,1.83,0],drape:[0,1.43,-.22],hem:[0,-.48,-.02],tail:[0,-.29,0]});if(kind==="crystal"||kind==="stone")b.body=[0,.06,0];for(const side of [-1,1]){const s=side===-1?"L":"R";if(kind==="hero")Object.assign(b,{["shoulder"+s]:[side*.37,1.49,0],["elbow"+s]:[0,-.34,0],["hand"+s]:[0,-.31,0],["hip"+s]:[side*.15,.82,0],["knee"+s]:[0,-.39,0],["foot"+s]:[0,-.34,.06],["wing"+s]:[side*.39,1.46,-.26]});else if(kind==="guardian")Object.assign(b,{["arm"+s]:[side*1.08,2.82,0],["elbow"+s]:[0,-.64,0],["hip"+s]:[side*.48,1.6,0],["knee"+s]:[0,-.69,0]});else if(kind==="crystal"||kind==="stone")Object.assign(b,{["arm"+s]:[side*(kind==="stone"?.45:.36),.91,0],["elbow"+s]:[0,-.20,0],["hip"+s]:[side*.14,.46,0],["foot"+s]:[0,-.22,0]});else if(kind==="astral"||kind==="solar")b["wing"+s]=[side*.23,.47,0];}return b;};
const N=1024,TAU=Math.PI*2,local=new Float32Array(16);
export function jointName(name,side){return name+(side===-1?'L':'R');}
export function decodeSkeleton(raw,kind){
 if(!raw)return null;const expected=layout(kind);
 if(raw.version!==1||raw.count!==N||!raw.bind||!Object.keys(expected).length||Object.keys(raw.bind).length!==Object.keys(expected).length||typeof raw.data!=='string'||raw.data.length!==2736)throw Error('Invalid skeleton extension.');
 const bind=Object.create(null);for(const [name,ref] of Object.entries(expected)){const xyz=raw.bind[name];if(!Array.isArray(xyz)||xyz.length!==3||xyz.some((v,i)=>!Number.isFinite(v)||Math.abs(v-ref[i])>1e-6))throw Error('Invalid joint bind.');bind[name]=Object.freeze(xyz.slice());}
 const binary=atob(raw.data);if(binary.length!==(N+1)*2)throw Error('Invalid rotation basis.');
 const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer),values=new Int16Array(N+1);for(let i=0;i<=N;i++)values[i]=view.getInt16(i*2,true);
 if(values[0]!==0||values[N]!==0||values[N/4]!==32767||values[N*3/4]!==-32767)throw Error('Invalid rotation endpoints.');
 for(let i=1;i<=N;i++)if(Math.abs(values[i]-values[i-1])>203)throw Error('Invalid rotation sample.');
 let actions=null;try{actions=decodeActionClips(raw.actions,kind,bind);}catch{/* Preserve the independently validated skeleton. */}
 return Object.freeze({bind:Object.freeze(bind),values,actions,byteLength:values.byteLength+Object.keys(bind).length*3*8+(actions?.byteLength||0)});
}
function sine(table,angle){if(!angle)return 0;const p=((angle/TAU%1)+1)%1*N,i=Math.min(N-1,Math.floor(p));return (table[i]+(table[i+1]-table[i])*(p-i))/32767;}
export function skeletonTransform(motion,x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0){
 const table=motion?.skeleton?.values;if(!table||!Number.isFinite(ry)||!Number.isFinite(rx)||!Number.isFinite(rz)||(!ry&&!rx&&!rz))return transform(x,y,z,sx,sy,sz,ry,rx,rz);
 const cy=ry?sine(table,ry+TAU*.25):1,s=ry?sine(table,ry):0,cx=rx?sine(table,rx+TAU*.25):1,t=rx?sine(table,rx):0,cz=rz?sine(table,rz+TAU*.25):1,u=rz?sine(table,rz):0;
 // Allocate from the existing frame matrix pool, then populate the sampled rotation.
 const out=transform(x,y,z,sx,sy,sz);
 out[0]=(cy*cz+s*t*u)*sx;out[1]=cx*u*sx;out[2]=(-s*cz+cy*t*u)*sx;
 out[4]=(-cy*u+s*t*cz)*sy;out[5]=cx*cz*sy;out[6]=(s*u+cy*t*cz)*sy;
 out[8]=s*cx*sz;out[9]=-t*sz;out[10]=cy*cx*sz;return out;
}
export function skeletonJoint(parent,motion,name,{x=0,y=0,z=0,ry=0,rx=0,rz=0}={},action=null){
 const baked=actionLocal(motion?.skeleton,name,action);if(baked)return multiply(parent,baked);
 const bind=motion?.skeleton?.bind[name];if(bind){x=bind[0];y=bind[1];z=bind[2];}
 return multiply(parent,skeletonTransform(motion,x,y,z,1,1,1,ry,rx,rz));
}

function decodeActionClips(raw,kind,bind){
 if(!raw||typeof raw!=='object')return null;
 const expected=kind==='hero'?Array.from({length:5},(_,i)=>['cast'+i,'cast'+i+'_reduced']).flat():kind==='guardian'?['idle','dash_warning','dash_travel','blink_warning','blink_travel','orb_warning','orb_release','smash_warning','smash_effect','dash_travel_reduced','blink_travel_reduced']:kind==='crystal'||kind==='stone'?['rest','charge']:['rest_reduced'];
 if(Object.keys(raw).length!==expected.length)throw Error('Invalid skeletal action set.');
 const clips=Object.create(null);let byteLength=0;
 for(const name of expected){const c=raw[name],names=c?.names,count=c?.count,allowed=Object.keys(bind).filter(n=>kind==='hero'?/^(shoulder|hand|hip|knee)/.test(n)||(name.endsWith('_reduced')?/^(elbow|head)/.test(n):/^(drape|hem|tail)/.test(n)):kind==='guardian'?/^(arm|knee)/.test(n):kind==='crystal'||kind==='stone'?!n.startsWith('elbow'):true);
  if(!Array.isArray(names)||names.length!==allowed.length||new Set(names).size!==names.length||names.some(n=>!allowed.includes(n))||count!==(kind==='hero'||kind==='guardian'?32:1)||typeof c.data!=='string')throw Error('Invalid skeletal action clip.');
  const size=(count+1)*names.length*24;if(c.data.length!==4*Math.ceil(size/3)||byteLength+size>200000)throw Error('Action clip budget exceeded.');
  const binary=atob(c.data);if(binary.length!==size)throw Error('Invalid action matrix data.');
  const bytes=Uint8Array.from(binary,v=>v.charCodeAt(0)),dv=new DataView(bytes.buffer),values=new Int16Array(size/2);for(let i=0;i<values.length;i++){const n=dv.getInt16(i*2,true);if(Math.abs(n)>16384)throw Error('Invalid action matrix value.');values[i]=n;}
  const slots=Object.create(null);names.forEach((n,i)=>{slots[n]=i;});byteLength+=size;clips[name]=Object.freeze({count,slots:Object.freeze(slots),stride:names.length*12,values});
 }
 return Object.freeze({clips:Object.freeze(clips),byteLength});
}
function actionLocal(skeleton,name,action){
 const clip=action?skeleton?.actions?.clips[action.key]:null,index=clip?.slots[name];if(index===undefined)return null;
 const p=Math.max(0,Math.min(1,Number.isFinite(action.progress)?action.progress:0)),f=p*clip.count,i=Math.min(clip.count-1,Math.floor(f)),a=f-i,j=i*clip.stride+index*12;
 for(let k=0;k<12;k++){const n=(clip.values[j+k]+(clip.values[j+k+clip.stride]-clip.values[j+k])*a)/4096;local[k<9?Math.floor(k/3)*4+k%3:12+k-9]=n;}
 local[3]=local[7]=local[11]=0;local[15]=1;return local;
}
