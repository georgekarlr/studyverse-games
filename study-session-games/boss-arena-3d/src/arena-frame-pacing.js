// Follow the display cadence; no independent deadline drift or GPU catch-up.
export function createFramePacing(){
 let last=null,lastIdle=-Infinity,short=0,mean=0,divisor=1,phase=0,wasLive=false;
 function reset(){last=null;lastIdle=-Infinity;short=mean=phase=0;divisor=1;wasLive=false;}
 return {reset,targetSeconds:()=>divisor>1&&mean?mean*divisor/1000:1/60,shouldRender(now,{active,cameraOpen,victory}){
  if(!Number.isFinite(now))return false;
  const live=Boolean(active||cameraOpen||victory);
  if(!live){if(wasLive)reset();if(now-lastIdle<125)return false;lastIdle=now;return true;}
  if(!wasLive){reset();wasLive=true;last=now;return true;}
  const dt=now-last;last=now;
  // 60 Hz or slower: never skip an available display frame. For a stable
  // high-refresh screen use an integer vsync divisor (90→45, 120→60).
  if(dt>0&&dt<14){mean=short?mean*.85+dt*.15:dt;short=Math.min(30,short+1);
   if(short>=8){const next=Math.max(1,Math.ceil(16.6667/mean-.12));if(next!==divisor){divisor=next;phase=0;}}
  }else{short=mean=phase=0;divisor=1;return true;}
  phase=(phase+1)%divisor;return phase===0;
 }};
}
