// Original procedural fantasy casting animation, independent of study rules.
const keys=['yaw','lean','roll','lift','armYaw','armPitch','armRoll','elbow','offArm','hip','knee','energy'];
const zero=Object.freeze(Object.fromEntries(keys.map(k=>[k,0])));
const stages=[
 {name:'Spark',duration:.42,mark:.19,color:'cyan',prepare:[-.24,-.08,.04,0,-.65,-.35,-.25,.35,-.20,-.08,.12,.4],peak:[.24,.10,-.08,.03,.75,-1.3,-.38,.18,.35,.22,.22,1]},
 {name:'Echo',duration:.44,mark:.20,color:'purple',prepare:[.28,-.08,-.04,0,.70,-.45,-.34,.35,.22,.13,.18,.4],peak:[-.30,.12,.09,.03,-.75,-1.4,-.32,.15,-.42,-.20,.28,1]},
 {name:'Rise',duration:.48,mark:.23,color:'cyan',prepare:[-.10,.18,.06,-.06,-.22,-.15,-.25,.55,.30,-.18,.40,.45],peak:[.12,-.13,-.04,.13,.25,-2.25,-.25,.20,-.45,.25,.16,1]},
 {name:'Orbit',duration:.47,mark:.22,color:'purple',prepare:[-.40,-.08,.09,0,-.80,-.72,-.40,.25,.35,-.12,.18,.4],peak:[.48,.08,-.12,.08,.85,-1.10,-.60,.12,-.60,.34,.24,1]},
 {name:'Radiance',duration:.62,mark:.31,color:'gold',prepare:[0,-.14,0,-.05,0,-1.75,-.18,.50,-.70,-.16,.36,.55],peak:[0,.17,0,.12,0,-2.55,-.24,.08,-1.0,.35,.26,1]}
];
const pose=values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
export const PLAYER_COMBO=Object.freeze(stages.map(({name,duration,mark,color})=>Object.freeze({name,duration,mark,color})));
const clamp=(v)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
export function playerCastPose(index,progress,{reducedMotion=false}={}){
 const stage=stages[index];if(!stage)return {...zero};
 const p=clamp(progress),peak=stage.mark/stage.duration;
 const prepared=pose(stage.prepare),crest=pose(stage.peak);
 const settle=Object.fromEntries(keys.map(k=>[k,crest[k]*(k==='energy'?.34:k==='lift'?.20:.30)]));
 const frames=[{at:0,value:zero},{at:peak*.40,value:prepared},{at:peak,value:crest},{at:peak+(1-peak)*.42,value:settle},{at:1,value:zero}];
 let i=0;while(i<frames.length-2&&p>frames[i+1].at)i++;
 const a=frames[i],b=frames[i+1],q=clamp((p-a.at)/(b.at-a.at)),t=q*q*(3-2*q);
 const result=Object.fromEntries(keys.map(k=>[k,a.value[k]+(b.value[k]-a.value[k])*t]));
 if(reducedMotion){result.lift=0;result.roll*=.5;}
 return result;
}
