// Exact fixed-size numeric key; no strings, hash collisions or per-call arrays.
export function createRenderKey(size){const previous=new Float64Array(size);let valid=false;return {matches(...values){if(values.length!==size)throw Error('Invalid presentation key.');let same=valid;for(let i=0;i<size;i++){if(previous[i]!==values[i])same=false;previous[i]=values[i];}valid=true;return same;},reset(){valid=false;}};}
export function transformedSphereRadius(m,r){return r*Math.sqrt(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]+m[4]*m[4]+m[5]*m[5]+m[6]*m[6]+m[8]*m[8]+m[9]*m[9]+m[10]*m[10]);}
