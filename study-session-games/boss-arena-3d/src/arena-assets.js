// Original source-authored hard-surface mesh profiles for the Celestial Temple.
// Each profile lists explicit cross sections (height, half width, half depth).
// No remote loaders, third-party assets, binary payloads or hidden answer data.
export const PROFILES={
 helmet:[[-.94,.55,.64],[-.45,.92,.88],[.38,1,.94],[.78,.70,.73],[.98,.35,.42]],
 chest:[[-.98,.60,.62],[-.55,.78,.72],[.30,1,.96],[.78,.88,.83],[.96,.55,.54]],
 shoulder:[[-.85,.62,.60],[-.25,1,.86],[.45,.92,1],[.90,.52,.60]],
 greave:[[-.98,.63,.68],[-.40,.85,.82],[.45,1,.96],[.96,.78,.72]],
 guardianCrown:[[-.98,.65,.75],[-.52,1,.96],[.48,.92,.83],[.83,.72,.62],[.98,.44,.42]],
 guardianPlate:[[-.99,.62,.54],[-.45,.91,.84],[.35,1,1],[.85,.72,.82],[.99,.48,.57]],
 plinth:[[-1,1,1],[-.60,1,1],[.45,.84,.84],[1,.76,.76]],
 crystal:[[-1,.12,.12],[-.62,.68,.64],[.06,1,1],[.65,.62,.61],[1,.07,.08]]
};
// Beveled octagonal contour: each face has a stable, separate flat normal.
const OUTLINE=[[-.72,-1],[.72,-1],[1,-.72],[1,.72],[.72,1],[-.72,1],[-1,.72],[-1,-.72]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export function buildProfileMesh(profile){
 if(!Array.isArray(profile)||profile.length<2||profile.length>24||profile.some((p,i)=>!Array.isArray(p)||p.length!==3||p.some(n=>!Number.isFinite(n))||p[1]<=0||p[2]<=0||(i>0&&p[0]<=profile[i-1][0])))throw Error('Invalid asset profile');
 const vertices=[],indices=[];
 const rings=profile.map(([y,w,d])=>OUTLINE.map(([x,z])=>[x*w,y,z*d]));
 function face(points){
   const n=cross(sub(points[1],points[0]),sub(points[2],points[0])),len=Math.hypot(...n);
   if(len<1e-8)throw Error('Degenerate asset face');
   const normal=n.map(x=>x/len),base=vertices.length/6;
   for(const p of points)vertices.push(...p,...normal);
   for(let j=1;j<points.length-1;j++)indices.push(base,base+j,base+j+1);
 }
 // CCW viewed from outside; separate caps close the mesh.
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<8;k++){const next=(k+1)%8;face([rings[j][k],rings[j+1][k],rings[j+1][next],rings[j][next]]);}
 face(rings[0]);face([...rings.at(-1)].reverse());
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
export function validateAssetMesh(mesh){
 const v=mesh?.vertices,i=mesh?.indices;
 if(!(v instanceof Float32Array)||!(i instanceof Uint16Array)||!v.length||v.length%6!==0||v.length/6>4096||!i.length||i.length%3!==0||i.length>24576||!v.every(Number.isFinite)||!i.every(n=>n<v.length/6))return false;
 for(let k=0;k<v.length;k+=6){if(Math.abs(Math.hypot(v[k+3],v[k+4],v[k+5])-1)>.0001)return false;}
 for(let k=0;k<i.length;k+=3){const a=Array.from(v.subarray(i[k]*6,i[k]*6+3)),b=Array.from(v.subarray(i[k+1]*6,i[k+1]*6+3)),c=Array.from(v.subarray(i[k+2]*6,i[k+2]*6+3));if(Math.hypot(...cross(sub(b,a),sub(c,a)))<1e-8)return false;}
 return true;
}
export function createAuthoredMeshes(){
 const meshes={};for(const [id,profile] of Object.entries(PROFILES)){const mesh=buildProfileMesh(profile);if(!validateAssetMesh(mesh))throw Error('Invalid celestial mesh: '+id);meshes[id]=mesh;}return meshes;
}
