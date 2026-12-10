// Immutable render-only scalar tracks. Keep the authored interpolation curve,
// without frame quantization or any dependency on simulation/host timers.
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
export function createPoseClip(keys,frames,{loop=false}={}){
 const channels=Object.freeze([...keys]);
 if(!channels.length||new Set(channels).size!==channels.length||frames.length<2||frames[0].at!==0||frames.at(-1).at!==1)throw Error('Invalid pose clip.');
 const times=Object.freeze(frames.map((f,i)=>{
   if(!Number.isFinite(f.at)||f.at<0||f.at>1||(i&&f.at<=frames[i-1].at))throw Error('Invalid pose key time.');
   return f.at;
 }));
 const values=Object.freeze(frames.map(f=>Object.freeze(channels.map(k=>{
   const value=f.value[k];if(!Number.isFinite(value))throw Error('Invalid pose key value.');return value;
 }))));
 function sample(progress,out={}){
   const n=Number.isFinite(progress)?progress:0,p=loop?((n%1)+1)%1:clamp(n);
   let i=0;while(i<times.length-2&&p>times[i+1])i++;
   const q=clamp((p-times[i])/(times[i+1]-times[i])),u=q*q*(3-2*q),a=values[i],b=values[i+1];
   for(let k=0;k<channels.length;k++)out[channels[k]]=a[k]+(b[k]-a[k])*u;
   return out;
 }
 return Object.freeze({channels,times,values,loop,sample});
}
