import * as sdk from 'studyverse/sdk';
// Local ceilings stay independent of the host's automatic quality tier.
export const FIXED_GRAPHICS=Object.freeze({name:'Light',scale:.75,pixels:786432,shadow:0,shadowEvery:2,lod:30,staticLow:true});
// The canvas backing store is scaled independently of native-resolution DOM labels and controls.
export function renderSize(width,height,dpr=1,limits=null,resolution=FIXED_GRAPHICS.scale){
 const w=Math.max(1,width),h=Math.max(1,height),d=Math.min(1.6,Math.max(1,dpr||1))*resolution;
 const scale=Math.min(d,Math.sqrt(FIXED_GRAPHICS.pixels/(w*h)),(limits?.width||Infinity)/w,(limits?.height||Infinity)/h);
 return {w:Math.max(1,Math.floor(w*scale)),h:Math.max(1,Math.floor(h*scale))};
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createGraphicsQuality(){
 const helper=sdk.createQualityHelper?.({
  initialTier:sdk.getPerformanceProfile?.().tier||'medium',
  downgradeThresholdMs:36,upgradeThresholdMs:18,slowSamplesToDowngrade:8,
  fastSamplesToUpgrade:120,cooldownMs:5000,allowUpgrade:true
 });
 const intervals=new Float64Array(240),sorted=new Float64Array(240);
 let last=null,ema=0,samples=0,cursor=0,count=0,report=null,dirty=true,p50=null,p95=null,worst=null,longFrames=0;
 function resetClock(){last=null;helper?.notifyPaused(true);}
 function config(){
  const profile=sdk.getPerformanceProfile?.();
  const adaptive=helper?.getProfile();
  return {...FIXED_GRAPHICS,particleScale:Math.min(profile?.particleScale??1,adaptive?.particleScale??1),
   lod:FIXED_GRAPHICS.lod*(profile?.lodScale??1),shadowEvery:Math.max(2,profile?.shadowInterval??1)};
 }
 function sample(now,active,next){
  report=next;
  if(!active){resetClock();return;}
  if(last===null){helper?.notifyPaused(false);last=now;return;}
  const raw=Math.max(0,now-last),delta=clamp(raw,1,250);last=now;
  helper?.recordFrameTime(raw);
  ema=samples?ema*.92+delta*.08:delta;samples++;
  intervals[cursor]=raw;cursor=(cursor+1)%intervals.length;count=Math.min(count+1,intervals.length);dirty=true;
 }
 function view(){
  if(!report)return {config:config(),stats:null};
  if(dirty&&count){sorted.set(intervals.subarray(0,count));const values=sorted.subarray(0,count);values.sort();p50=values[Math.ceil(count*.5)-1];p95=values[Math.ceil(count*.95)-1];worst=values[count-1];longFrames=0;for(let i=0;i<count;i++)if(intervals[i]>=50)longFrames++;dirty=false;}
  return {config:config(),stats:{...report,frameMs:samples?ema:null,p50,p95,worst,longFrames}};
 }
 return {config,sample,resetClock,view,dispose(){helper?.dispose();}};
}
