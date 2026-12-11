// Ten seconds of rendered samples at 60 Hz. No sorting or DOM writes in record.
export function createFrameTelemetry(){
 const size=600,frame=new Float32Array(size),cpu=new Float32Array(size),dropped=new Float32Array(size),simulation=new Float32Array(size),hud=new Float32Array(size),callback=new Float32Array(size),debt=new Float32Array(size);
 let cursor=0,count=0;const valid=n=>Number.isFinite(n)&&n>0?n:0;
 return {reset(){cursor=count=0;},record(ms,cost,lost,sim=0,ui=0,gap=0,backlog=0){if(!Number.isFinite(ms)||ms<=0)return;frame[cursor]=ms;cpu[cursor]=valid(cost);dropped[cursor]=valid(lost);simulation[cursor]=valid(sim);hud[cursor]=valid(ui);callback[cursor]=valid(gap);debt[cursor]=valid(backlog);cursor=(cursor+1)%size;count=Math.min(count+1,size);},
 view(){if(!count)return null;const values=Array.from(frame.subarray(0,count)).sort((a,b)=>a-b);let sum=0,loss=0,worstCpu=0,worstSimulation=0,worstHud=0,worstCallback=0,maxDebt=0,longFrames=0;
 for(let i=0;i<count;i++){sum+=frame[i];loss+=dropped[i];worstCpu=Math.max(worstCpu,cpu[i]);worstSimulation=Math.max(worstSimulation,simulation[i]);worstHud=Math.max(worstHud,hud[i]);worstCallback=Math.max(worstCallback,callback[i]);maxDebt=Math.max(maxDebt,debt[i]);if(frame[i]>=50)longFrames++;}
 return {fps:1000*count/sum,p95:values[Math.ceil(count*.95)-1],max:values.at(-1),worstCpu,worstSimulation,worstHud,worstCallback,maxDebt,longFrames,dropped:loss,frames:count};}};
}
