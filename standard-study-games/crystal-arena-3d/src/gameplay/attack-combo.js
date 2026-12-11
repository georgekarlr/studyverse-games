// Responsive five-stage magical casting sequence, using simulation time only.
export const CAST_COMBO=Object.freeze([
 {name:'Spark',duration:.24,pitch:-1.4,color:'ice',side:1},
 {name:'Echo',duration:.24,pitch:-1.5,color:'violet',side:-1},
 {name:'Rise',duration:.26,pitch:-2.1,color:'ice',side:1},
 {name:'Orbit',duration:.26,pitch:-1.7,color:'violet',side:-1},
 {name:'Radiance',duration:.30,pitch:-2.35,color:'gold',side:1}
].map(Object.freeze));
export const CAST_BUFFER=.18,CAST_RESET=.75;
export function castPose(pulse,reduced){
 const stage=CAST_COMBO[pulse?.combo];if(!stage)return null;
 const t=Math.max(0,Math.min(1,pulse.progress)),power=reduced?1:Math.sin(Math.PI*t);
 return {side:stage.side,pitch:stage.pitch*power,elbow:.35+.35*(1-power),lean:reduced?0:.13*power,color:stage.color};
}
