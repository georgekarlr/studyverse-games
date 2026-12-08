import {buildProfileMesh,validateAssetMesh,createAuthoredMeshes} from '../src/arena-assets.js';
export function runAssetChecks(){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const assets=createAuthoredMeshes();check(Object.keys(assets).length===8,'Original asset catalog');
 for(const [id,mesh] of Object.entries(assets)){
   check(validateAssetMesh(mesh),id+' validates');
   check(mesh.vertices.every(Number.isFinite),id+' finite');
   const edges=new Map(),key=i=>Array.from(mesh.vertices.subarray(i*6,i*6+3)).map(x=>x.toFixed(6)).join(',');
   for(let j=0;j<mesh.indices.length;j+=3){const tri=Array.from(mesh.indices.subarray(j,j+3)).map(key);for(let k=0;k<3;k++){const e=[tri[k],tri[(k+1)%3]].sort().join('|');edges.set(e,(edges.get(e)||0)+1);}}
   check([...edges.values()].every(n=>n===2),id+' closed manifold');
   check(mesh.vertices.length/6<256,id+' bounded vertex count');
 }
 let failed=false;try{buildProfileMesh([[0,1,1],[0,1,1]]);}catch{failed=true;}check(failed,'Reject unordered profile');
 check(!validateAssetMesh({vertices:new Float32Array([NaN]),indices:new Uint16Array([0,0,0])}),'Reject malformed mesh');
 const repeat=createAuthoredMeshes();check(JSON.stringify(Array.from(assets.helmet.vertices))===JSON.stringify(Array.from(repeat.helmet.vertices)),'Deterministic mesh data');
 return {checks,assets:Object.keys(assets).length};
}
