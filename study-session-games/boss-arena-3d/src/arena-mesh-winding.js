const closed=new Set(['helmet','chest','shoulder','greave','guardianCrown','guardianPlate','plinth','crystal','templeShaft','heroFauld','guardianMask','armorRib','ball','facet','ring','low_ball','low_ring','heroEyes','heroHeadTrim','guardianEyes','familiarEyes','wispEyes','heroTempleLights','heroChestTrim','heroChestEtch','guardianChestTrim','guardianPhaseTrim','mantleTrim','mantleTailTrim']);
// Never cull ambiguous/open meshes. Confirm actual triangles agree with
// authored normals before choosing the front-face convention.
export function meshWinding(name,{vertices:v,indices:idx}){
 if(!closed.has(name.replace(/^high_/,'')))return 0;let sign=0;
 for(let j=0;j<idx.length;j+=3){const a=idx[j]*6,b=idx[j+1]*6,c=idx[j+2]*6,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2],dot=(uy*vz-uz*vy)*(v[a+3]+v[b+3]+v[c+3])+(uz*vx-ux*vz)*(v[a+4]+v[b+4]+v[c+4])+(ux*vy-uy*vx)*(v[a+5]+v[b+5]+v[c+5]);if(Math.abs(dot)<1e-9)return 0;const s=Math.sign(dot);if(sign&&s!==sign)return 0;sign=s;}return sign;
}
export function positiveOrientation(m){return m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5])>0;}
