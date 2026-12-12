// The common changing case exits at the first different packed float.
// Only exact equality reuses the last submitted GPU slot.
export function sameInstanceData(previous,count,data,nextCount,stride=20){if(!previous||count!==nextCount)return false;const n=count*stride;if(previous.length<n||data.length<n)return false;for(let i=0;i<n;i++)if(previous[i]!==data[i])return false;return true;}
export function createBatchRevision(stride=20){
 let copy=null,count=-1,revision=0;
 return {observe(data,nextCount){if(sameInstanceData(copy,count,data,nextCount,stride))return false;const n=nextCount*stride;if(!copy||copy.length<n)copy=new Float32Array(data.length);if(n===data.length)copy.set(data);else copy.set(data.subarray(0,n));count=nextCount;revision++;return true;},revision:()=>revision};
}
