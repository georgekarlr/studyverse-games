// Local fictional avatar movement; no study-state or grading changes.
export const GUARDIAN_MOBILITY=Object.freeze({
 dash:Object.freeze({cooldown:10,travel:.36,reach:4.2}),
 blink:Object.freeze({cooldown:14,travel:.30,reach:5.2})
});
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function guardianLanding(origin,target,kind){
 const dx=target.x-origin.x,dz=target.z-origin.z,range=Math.hypot(dx,dz);
 const amount=Math.min(GUARDIAN_MOBILITY[kind].reach,Math.max(0,range-2.2));
 const end={x:origin.x+dx/(range||1)*amount,z:origin.z+dz/(range||1)*amount};
 const radius=Math.hypot(end.x,end.z);
 if(radius>8.8){end.x*=8.8/radius;end.z*=8.8/radius;}
 return end;
}
export function guardianTravel(origin,end,kind,progress){
 const q=clamp(progress,0,1),s=kind==='blink'?1:q*q*(3-2*q);
 return {x:origin.x+(end.x-origin.x)*s,z:origin.z+(end.z-origin.z)*s};
}
