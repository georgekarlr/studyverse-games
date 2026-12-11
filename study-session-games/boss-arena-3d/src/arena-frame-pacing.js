// Presentation only: all qualities may render at up to 60 Hz. Never catch up GPU draws.
export function createFramePacing(){
 let next=-Infinity,previousInterval=0;
 return {reset(){next=-Infinity;previousInterval=0;},shouldRender(now,{active,cameraOpen,victory}){
  if(!Number.isFinite(now))return false;
  const interval=active||cameraOpen||victory?1000/60:125;
  if(interval!==previousInterval){next=-Infinity;previousInterval=interval;}
  if(now+1<next)return false;
  if(!Number.isFinite(next)||now-next>=interval)next=now+interval;else next+=interval;
  return true;
 }};
}
