// Render-only configuration. Simulation does not import this module.
const PRESETS=Object.freeze({
 Low:Object.freeze({scale:.55,pixels:700000,shadow:0,shadowEvery:1,lod:48,staticLow:true}),
 Medium:Object.freeze({scale:.75,pixels:1200000,shadow:512,shadowEvery:2,lod:30,staticLow:true}),
 High:Object.freeze({scale:1,pixels:2000000,shadow:1024,shadowEvery:1,lod:16,staticLow:false}),
 Ultra:Object.freeze({scale:1,pixels:3200000,shadow:1536,shadowEvery:1,lod:8,staticLow:false})
});
export const QUALITY_NAMES=Object.freeze(['Auto',...Object.keys(PRESETS)]);
const levels=['Low','Medium','High'],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createGraphicsQuality(){
 let mode='Auto',tier=2,scale=.9,last=null,ema=0,slow=0,fast=0,samples=0,stats=null;
 const intervals=new Float64Array(240),sorted=new Float64Array(240);let count=0,cursor=0,dirty=false;
 function resetClock(){last=null;slow=fast=0;}
 function set(value){if(!QUALITY_NAMES.includes(value)||mode===value)return;mode=value;tier=2;scale=.9;ema=0;samples=0;stats=null;count=cursor=0;dirty=false;resetClock();}
 function config(){const name=mode==='Auto'?levels[tier]:mode,preset=PRESETS[name];return {...preset,name,automatic:mode==='Auto',scale:mode==='Auto'?Math.min(preset.scale,scale):preset.scale};}
 function sample(now,active,report,managed=false){
  stats=report;
  if(!active){resetClock();return;}
  if(last===null){last=now;return;}const raw=Math.max(0,now-last),delta=clamp(raw,1,250);last=now;
  ema=samples?ema*.92+delta*.08:delta;samples++;intervals[cursor]=raw;cursor=(cursor+1)%intervals.length;count=Math.min(count+1,intervals.length);dirty=true;
  if(managed||mode!=='Auto')return;
  const pressure=Math.max(ema,Number.isFinite(report.gpuMs)?report.gpuMs:0);
  if(pressure>22){slow++;fast=0;}else if(pressure<17.8){fast++;slow=0;}else{slow=fast=0;}
  if(slow>=30){const floor=[.45,.55,.65][tier];if(scale>floor+.02)scale=Math.max(floor,scale-.1);else if(tier>0){tier--;scale=Math.min(scale,PRESETS[levels[tier]].scale);}slow=fast=0;}
  else if(fast>=120){const max=PRESETS[levels[tier]].scale;if(scale<max-.02)scale=Math.min(max,scale+.05);else if(tier<2){tier++;scale=PRESETS[levels[tier]].scale*.9;}fast=slow=0;}
 }
 // Only compute percentiles for the diagnostics panel and periodic report.
 function view(){
   if(dirty){sorted.set(intervals.subarray(0,count));sorted.subarray(0,count).sort();dirty=false;}
   return {mode,config:config(),stats:stats?{...stats,frameMs:samples?ema:null,
     p95:count?sorted[Math.ceil(count*.95)-1]:null,worst:count?sorted[count-1]:null}:null};
 }
 return {set,config,sample,resetClock,view};
}

export function renderSize(width,height,dpr,limits,scale,pixels){
 const factor=Math.min(Math.min(1.6,dpr,Math.sqrt(pixels/(width*height)))*scale,
  limits.width/width,limits.height/height);
 return {w:Math.max(1,Math.round(width*factor)),h:Math.max(1,Math.round(height*factor))};
}
