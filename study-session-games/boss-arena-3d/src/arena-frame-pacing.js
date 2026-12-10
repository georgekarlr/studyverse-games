// Presentation deadlines only. Never advance, delay or replace simulation time.
const INTERVALS=Object.freeze({Low:1000/30,Medium:1000/60,High:1000/60,Ultra:1000/60});
export function createFramePacing(){
 let next=-Infinity,previousInterval=0;
 return {
  reset(){next=-Infinity;previousInterval=0;},
  shouldRender(now,{active,cameraOpen,victory,quality}){
   if(!Number.isFinite(now))return false;
   const interval=active||cameraOpen||victory?(INTERVALS[quality]??INTERVALS.High):125;
   if(interval!==previousInterval){next=-Infinity;previousInterval=interval;}
   // Anchor deadlines rather than rounding an interval up to the display refresh.
   // Skip missed presentations rather than issuing a burst of catch-up renders.
   if(now+1<next)return false;
   if(!Number.isFinite(next)||now-next>=interval)next=now+interval;
   else next+=interval;
   return true;
  },
 };
}
