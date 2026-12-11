// Bounded frame history; sorting occurs only when opening diagnostics.
export function createFrameTelemetry(){
 const frame=new Float32Array(180),cpu=new Float32Array(180),dropped=new Float32Array(180);let cursor=0,count=0;
 return {record(ms,cost,lost){if(!Number.isFinite(ms)||ms<=0)return;frame[cursor]=ms;cpu[cursor]=Math.max(0,cost||0);dropped[cursor]=Math.max(0,lost||0);cursor=(cursor+1)%frame.length;count=Math.min(count+1,frame.length);},
 view(){if(!count)return null;const values=Array.from(frame.subarray(0,count)).sort((a,b)=>a-b);let sum=0,loss=0,worstCpu=0;for(let i=0;i<count;i++){sum+=frame[i];loss+=dropped[i];worstCpu=Math.max(worstCpu,cpu[i]);}return {fps:1000*count/sum,p95:values[Math.ceil(count*.95)-1],max:values.at(-1),worstCpu,dropped:loss,frames:count};}};
}
