// One fixed-size workspace per standalone game sandbox. The host owns
// compilation and fetches the binary from the game's offline asset store.
const batchSize=1600;
let loading;
export function loadVisibility(){
  if(!loading)loading=prepareVisibility();
  return loading;
}
async function prepareVisibility(){
  const api=window.StudyVerseAssets;
  if(!api?.instantiateWasm)throw Error('Open the WASM edition in an updated StudyVerse player.');
  const {instance}=await api.instantiateWasm('assets/visibility.wasm');
  const kernel=instance.exports;
  const matrix=new Float64Array(kernel.memory.buffer,0,16);
  const records=new Float64Array(kernel.memory.buffer,512,batchSize*5);
  const flags=new Uint32Array(kernel.memory.buffer,512,batchSize*10);
  function update(vp){
    matrix.set(vp);
    kernel.camera();
  }
  function polygon(points){
    let outside=63;
    for(let i=0;i<points.length&&outside;i++){
      const v=points[i];
      outside&=kernel.outcode(v[0],v[1],v[2]);
    }
    return outside===0;
  }
  function visible(bound){
    return !bound||Boolean(kernel.sphere(bound.x,bound.y,bound.z,bound.r,0));
  }
  function visibleSphere(x,y,z,r){return Boolean(kernel.sphere(x,y,z,r,.001));}
  function visibleActor(m,r){
    return Boolean(kernel.actor(m[12],m[13],m[14],r,m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10]));
  }
  function visibleBox(box){
    if(!box)return true;
    const a=box.min,b=box.max;
    return Boolean(kernel.box(a[0],a[1],a[2],b[0],b[1],b[2]));
  }
  function classify(commands,start,radii,height,lod){
    const count=Math.min(batchSize,commands.length-start);
    for(let i=0;i<count;i++){
      const c=commands[start+i],at=i*5;
      records[at]=c.x;records[at+1]=c.y;records[at+2]=c.z;
      records[at+3]=(radii.get(c.mesh)||2)*Math.max(Math.abs(c.sx),Math.abs(c.sy),Math.abs(c.sz));
    }
    kernel.crystals(count,height,lod);
    return count;
  }
  function result(i){return flags[i*10+8];}
  return {update,project:kernel.project,polygon,visible,visibleSphere,visibleActor,visibleBox,classify,result};
}
