// The common changing case exits at the first different packed float.
// Only exact equality reuses the last submitted GPU slot.
export function sameInstanceData(previous,count,data,nextCount,stride=20){if(!previous||count!==nextCount)return false;const n=count*stride;if(previous.length<n||data.length<n)return false;for(let i=0;i<n;i++)if(previous[i]!==data[i])return false;return true;}
export function createBatchRevision(stride=20,initialCapacity=0){
 let previous=initialCapacity?new Float32Array(initialCapacity*stride):null,count=-1,revision=0;
 // Ownership swap: the submitted CPU array becomes the immutable previous
 // revision; the older array becomes writable scratch. No per-frame copy.
 return {exchange(data,nextCount){if(sameInstanceData(previous,count,data,nextCount,stride))return data;const scratch=previous&&previous.length>=data.length?previous:new Float32Array(data.length);previous=data;count=nextCount;revision++;return scratch;},revision:()=>revision};
}

// A rotating buffer must be compared with its own contents. Keep a bounded
// snapshot per slot, discarding the valid prefix whenever storage is replaced.
export function uploadSpan(gl,target,offset,slot,data,length){
 if(!length)return 0;
 const prior=slot.contents,valid=Math.min(length,slot.validFloats||0);
 let first=0,end=length;
 while(first<valid&&prior[first]===data[first])first++;
 if(first===length)return 0;
 if(valid===length)while(end>first&&prior[end-1]===data[end-1])end--;
 gl.bufferSubData(target,offset+first*4,data,first,end-first);
 if(!prior||prior.length<length){
  slot.contents=new Float32Array(length);
  slot.contents.set(data.subarray(0,length));
 }else prior.set(data.subarray(first,end),first);
 slot.validFloats=length;
 return (end-first)*4;
}
