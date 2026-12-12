import {skeletonJoint,jointName} from './arena-skeleton.js';
// Optional offline local-space rigid skeletal clips. Live blends retain the source rig.
import {multiply,transform} from './math3d.js';
const names={hero:['hip','knee','foot','wing'],guardian:['arm','hip','knee'],crystal:['arm','hip','foot'],stone:['arm','hip','foot'],astral:['wing'],solar:['wing']};
const matrix=new Float32Array(16);
export function decodeBakedJoints(raw,kind){
 if(!raw)return null;const allowed=names[kind];if(!allowed||raw.version!==1||!raw.tracks||typeof raw.tracks!=='object')throw Error('Invalid baked joint data.');
 const expected=allowed.flatMap(k=>[k+'L',k+'R']);if(Object.keys(raw.tracks).length!==expected.length)throw Error('Invalid baked joint set.');
 const tracks=Object.create(null);let byteLength=0;
 for(const name of expected){const t=raw.tracks[name];if(!t||!Number.isInteger(t.count)||t.count<1||t.count>256||typeof t.data!=='string'||t.data.length>8300)throw Error('Invalid baked joint track.');
  const binary=atob(t.data),size=(t.count+1)*24;if(binary.length!==size)throw Error('Invalid baked joint length.');
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer),values=new Int16Array(size/2);
  for(let i=0;i<values.length;i++){const n=view.getInt16(i*2,true);if(Math.abs(n)>16384)throw Error('Invalid baked joint value.');values[i]=n;}
  tracks[name]=Object.freeze({count:t.count,values});byteLength+=size;
 }return Object.freeze({tracks:Object.freeze(tracks),byteLength});
}
export function gaitPhaseFor(t,options,side){return (Number.isFinite(options.gaitPhase)?options.gaitPhase:(Number.isFinite(t)?t:0)*(options.guardian?.85:1.4))+(side===1?.5:0);}
export function bakedJoint(parent,motion,name,side,phase,pose,action=null){
 const track=Number.isFinite(phase)?motion?.joints?.tracks[name+(side===-1?'L':'R')]:null;
 if(!track)return skeletonJoint(parent,motion,jointName(name,side),pose,action);
 const f=((phase%1)+1)%1*track.count,i=Math.min(track.count-1,Math.floor(f)),a=f-i,j=i*12,values=track.values;
 for(let k=0;k<12;k++){const n=(values[j+k]+(values[j+k+12]-values[j+k])*a)/4096;matrix[k<9?Math.floor(k/3)*4+k%3:12+k-9]=n;}
 matrix[3]=matrix[7]=matrix[11]=0;matrix[15]=1;return multiply(parent,matrix);
}
