// Stable display divisors, never catch-up draws. An isolated delayed callback
// is not a refresh-rate change. Only sustained cadence evidence changes the tier.
export function createFramePacing(){
 let last=null,lastIdle=-Infinity,fast=0,slow=0,mean=0,divisor=1,phase=0,wasLive=false;
 function reset(){last=null;lastIdle=-Infinity;fast=slow=mean=phase=0;divisor=1;wasLive=false;}
 return {reset,targetSeconds:()=>divisor>1&&mean?mean*divisor/1000:1/60,shouldRender(now,{active,cameraOpen,victory}){
  if(!Number.isFinite(now))return false;
  const live=Boolean(active||cameraOpen||victory);
  if(!live){if(wasLive)reset();if(now-lastIdle<125)return false;lastIdle=now;return true;}
  if(!wasLive){reset();wasLive=true;last=now;return true;}
  const dt=now-last;last=now;
  if(dt>0&&dt<14){slow=0;mean=fast?mean*.9+dt*.1:dt;fast=Math.min(30,fast+1);
   if(fast>=12){const next=Math.max(1,Math.round(16.6667/mean));const stable=mean<13?Math.max(2,next):next;if(stable!==divisor){divisor=stable;phase=0;}}
  }else if(dt>=14&&dt<=40){slow++;if(slow>=12){fast=mean=phase=0;divisor=1;}}
  // Long isolated stalls do not erase an established divisor.
  phase=(phase+1)%divisor;return phase===0;
 }};
}
