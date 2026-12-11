// Render-only snapshots. Never write interpolated coordinates to gameplay actors.
const copy=(out,p)=>{out.x=p.x;out.z=p.z;out.heading=p.heading;};
const mix=(a,b,t)=>a+(b-a)*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export function createArenaPresentationClock(player,boss){
 const beforeP={},beforeB={},afterP={},afterB={},drawP={},drawB={},view={player:drawP,boss:drawB,t:0};let beforeT=0,afterT=0;
 function snap(t){copy(beforeP,player);copy(afterP,player);copy(beforeB,boss);copy(afterB,boss);beforeT=afterT=t;}
 function begin(){copy(beforeP,player);copy(beforeB,boss);beforeT=afterT;}
 function end(t){copy(afterP,player);copy(afterB,boss);afterT=t;
  // Instant blink, reset or large discontinuity must never slide across the floor.
  if(Math.hypot(afterP.x-beforeP.x,afterP.z-beforeP.z)>1)copy(beforeP,afterP);
  if(Math.hypot(afterB.x-beforeB.x,afterB.z-beforeB.z)>1)copy(beforeB,afterB);
 }
 function interpolate(out,p,q,a){out.x=mix(p.x,q.x,a);out.z=mix(p.z,q.z,a);out.heading=angle(p.heading,q.heading,a);}
 function sample(alpha){const a=Math.max(0,Math.min(1,alpha));interpolate(drawP,beforeP,afterP,a);interpolate(drawB,beforeB,afterB,a);view.t=mix(beforeT,afterT,a);return view;}
 snap(0);return {snap,begin,end,sample};
}
