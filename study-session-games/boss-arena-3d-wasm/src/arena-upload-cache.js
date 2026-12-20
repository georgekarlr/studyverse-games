// The common changing case exits at the first different packed float.
// Only exact equality reuses the last submitted GPU slot.
export function sameInstanceData(previous,count,data,nextCount,stride=20){if(!previous||count!==nextCount)return false;const n=count*stride;if(previous.length<n||data.length<n)return false;for(let i=0;i<n;i++)if(previous[i]!==data[i])return false;return true;}
export function createBatchRevision(stride=20,initialCapacity=0){
 let previous=initialCapacity?new Float32Array(initialCapacity*stride):null,count=-1,revision=0;
 // Ownership swap: the submitted CPU array becomes the immutable previous
 // revision; the older array becomes writable scratch. No per-frame copy.
 return {exchange(data,nextCount){if(sameInstanceData(previous,count,data,nextCount,stride))return data;const scratch=previous&&previous.length>=data.length?previous:new Float32Array(data.length);previous=data;count=nextCount;revision++;return scratch;},revision:()=>revision};
}
