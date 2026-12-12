// One indexed rigid-skin draw per authored body variant. The original
// animation calculates parent joints; fixed local placements are baked offline.
// A bounded uniform palette carries transforms and materials, not new geometry.
import {COMPOSITE_STRIDE,MAX_COMPOSITE_PARTS,COMPOSITE_FLOATS,packCompositePart} from './arena-composite-format.js';
import {multiply,multiplyFixed,transform} from './math3d.js';
import {RIGID_LOCAL_ROWS} from './arena-rigid-local-data.js';
const LOCAL=RIGID_LOCAL_ROWS.map(row=>new Float32Array(row));
const DIAGONAL=LOCAL.map(m=>m[1]===0&&m[2]===0&&m[4]===0&&m[6]===0&&m[8]===0&&m[9]===0);
const BLOCK_FLOATS=MAX_COMPOSITE_PARTS*COMPOSITE_FLOATS,BLOCK_BYTES=BLOCK_FLOATS*4,MAX_DRAWS=16;
// Keep shader interpolation module-local: the host rewrites named imports
// outside template literals, not inside their interpolated expressions.
const PALETTE_VEC4_COUNT=MAX_COMPOSITE_PARTS*5;
const VERTEX=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 packedPosition;
layout(location=1) in vec3 norm;
layout(location=2) in vec2 grain;
layout(location=3) in uint partId;
layout(std140) uniform PartPalette { vec4 rows[${PALETTE_VEC4_COUNT}]; };
uniform mat4 vp;
out vec3 world,n,local;
flat out vec4 colorGlow;
flat out vec2 params;
void main(){
 int i=int(partId)*5;
 vec4 a=rows[i],b=rows[i+1],c=rows[i+2];
 vec3 p=packedPosition*8.;
 world=a.xyz*p.x+b.xyz*p.y+c.xyz*p.z+vec3(a.w,b.w,c.w);
 local=vec3(grain*4.,0.);
 n=normalize(mat3(a.xyz/max(dot(a.xyz,a.xyz),1e-12),b.xyz/max(dot(b.xyz,b.xyz),1e-12),c.xyz/max(dot(c.xyz,c.xyz),1e-12))*norm);
 colorGlow=rows[i+3];params=rows[i+4].xy;
 gl_Position=vp*vec4(world,1.);
}`;
function fixedMatrix(parent,local){return local===50?parent:multiplyFixed(parent,LOCAL[local],DIAGONAL[local]);}
function same(a,b,n){for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true;}
function gpuOK(gl){if(gl.getError()!==gl.NO_ERROR)throw Error('Optional composed graphics unavailable.');}
export function createCompositeRenderer(gl,scope,assets,compile,fragment,metrics,legacyDraw){
 if(!assets||!Object.keys(assets).length)return null;
 const owned=[],models=new Map(),keep=x=>{owned.push(x);return x;};
 function releaseSince(start){for(const h of owned.splice(start).reverse())scope.release(h);}
 try{
  if(gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE)<BLOCK_BYTES)return null;
  const alignment=Math.max(1,gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT)),stride=Math.ceil(BLOCK_BYTES/alignment)*alignment;
  const program=keep(scope.program(compile(gl,VERTEX,fragment))),block=gl.getUniformBlockIndex(program,'PartPalette');
  if(block===gl.INVALID_INDEX||block===0xffffffff)throw Error('Missing composed palette block.');
  gl.uniformBlockBinding(program,block,0);
  const locations=p=>Object.fromEntries(['vp','eye','lightingQuality','contactActors','gridReady'].map(k=>[k,gl.getUniformLocation(p,k)])),u=locations(program);
  let effectProgram=null,effectUniforms=null;const effectSource=fragment.replace('ground=params.y','ground=0.');
  if(effectSource!==fragment){const start=owned.length;try{const p=keep(scope.program(compile(gl,VERTEX,effectSource))),b=gl.getUniformBlockIndex(p,'PartPalette');if(b===gl.INVALID_INDEX||b===0xffffffff)throw Error('Missing effect palette block.');gl.uniformBlockBinding(p,b,0);effectUniforms=locations(p);effectProgram=p;}catch{releaseSince(start);if(gl.isContextLost())throw Error('Graphics context lost.');}}
  const paletteBuffer=keep(scope.buffer());gl.bindBuffer(gl.UNIFORM_BUFFER,paletteBuffer);gl.bufferData(gl.UNIFORM_BUFFER,stride*MAX_DRAWS*3,gl.DYNAMIC_DRAW);gpuOK(gl);
  let geometryBytes=0,paletteBytes=stride*MAX_DRAWS*3;
  for(const [kind,asset] of Object.entries(assets)){
   const start=owned.length;
   try{
    const vao=keep(scope.vertexArray()),vbo=keep(scope.buffer()),ibo=keep(scope.buffer());
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,asset.vertices,gl.STATIC_DRAW);
    for(const [loc,size,offset] of [[0,3,0],[1,3,6],[2,2,12]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.SHORT,true,COMPOSITE_STRIDE,offset);}
    gl.enableVertexAttribArray(3);gl.vertexAttribIPointer(3,1,gl.UNSIGNED_SHORT,COMPOSITE_STRIDE,16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,asset.indices,gl.STATIC_DRAW);gpuOK(gl);
    const variants=Object.create(null);
    for(const [key,r] of Object.entries(asset.variants))variants[key]={...r,paletteFloats:(Math.max(...r.slots)+1)*COMPOSITE_FLOATS};
    const chunks=[];for(const ch of asset.chunks){const buffer=keep(scope.buffer()),rows=new Float32Array(BLOCK_FLOATS);rows.set(ch.rows);gl.bindBuffer(gl.UNIFORM_BUFFER,buffer);gl.bufferData(gl.UNIFORM_BUFFER,rows,gl.STATIC_DRAW);gpuOK(gl);chunks.push({buffer,groups:ch.groups.map(g=>({...g,mask:1n<<BigInt(g.id)})),ranges:[],rangePool:ch.groups.map(()=>({offset:0,count:0}))});}
    models.set(kind,{vao,variants,chunks,groupCount:asset.groupCount});geometryBytes+=asset.vertices.byteLength+asset.indices.byteLength;paletteBytes+=chunks.length*BLOCK_BYTES;
   }catch(error){releaseSince(start);if(gl.isContextLost())throw error;}
   finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.UNIFORM_BUFFER,null);}
  }
  if(!models.size){releaseSince(0);return null;}
  const slots=Array.from({length:MAX_DRAWS},(_,i)=>({i,records:Array.from({length:MAX_COMPOSITE_PARTS},()=>({})),identity:null,data:new Float32Array(BLOCK_FLOATS),previous:new Float32Array(BLOCK_FLOATS),lastCount:0,rotation:-1,used:0,valid:false,model:null,variant:null,kind:''})),queue=[];
  const used=new Uint8Array(MAX_DRAWS),reserved=new Uint8Array(MAX_DRAWS),actorSlots=new Map(),actorIds=[];
  function findSlot(identity){for(let i=0;i<slots.length;i++)if(!used[i]&&!reserved[i]&&slots[i].identity===identity)return i;return -1;}
  function findFree(){for(let i=0;i<slots.length;i++)if(!used[i]&&!reserved[i])return i;return -1;}
  let active=null,next=0,environmentEnabled=false,envDetail=-1,envMask=0n;
  let draws=0,actorDraws=0,effectDraws=0,environmentDraws=0,uploadBytes=0,uploads=0,skips=0,fallbacks=0;
  function record(shape,m,color,local=-1,glow=0,metal=.2,ground=0){
   const s=active;if(!s)return false;const i=s.used++,r=s.records[i]||(s.records[i]={});r.shape=shape;r.m=m;r.color=color;r.local=local;r.glow=glow;r.metal=metal;r.ground=ground;
   const v=s.variant;if(i>=v.shapes.length||shape!==v.shapes[i]||local!==v.locals[i])s.valid=false;
   if(s.valid)packCompositePart(s.data,v.slots[i],m,color,glow,metal,ground);
   return true;
  }
  function replay(s){for(let i=0;i<s.used;i++){const r=s.records[i];legacyDraw(r.shape,r.local<0?r.m:fixedMatrix(r.m,r.local),r.color,r.glow,r.metal,r.ground);}}
  function capture(kind,key,run,visible=true,identity=null){
   const previous=active,model=models.get(kind),variant=model?.variants[key];
   if(!variant||next>=MAX_DRAWS){if(identity&&actorSlots.has(identity))reserved[actorSlots.get(identity)]=0;active=null;try{return run();}finally{active=previous;}}
   const slotKey=identity||'effect:'+kind+':'+key;
   let index=identity?actorSlots.get(identity):undefined;
   if(index===undefined){index=findSlot(slotKey);if(index<0)index=findFree();}
   if(index<0||used[index]){active=null;try{return run();}finally{active=previous;}}
   used[index]=1;next++;const s=slots[index];s.identity=slotKey;s.used=0;s.valid=true;s.model=model;s.variant=variant;s.kind=kind;active=s;
   try{run();}finally{active=previous;}
   if(!s.used)return;
   if(!s.valid||s.used!==variant.shapes.length){fallbacks++;replay(s);return;}
   if(visible)queue.push(s);else metrics.cull(s.used);
  }
  const environment=models.get('environment');
  function configureEnvironment(groupCount){environmentEnabled=Boolean(environment&&environment.groupCount===groupCount);return environmentEnabled;}
  function setEnvironment(groups,detail){
   if(!environmentEnabled)return false;
   let mask=0n;for(const g of groups)mask|=1n<<BigInt(g.id);
   if(detail===envDetail&&mask===envMask)return true;
   envDetail=detail;envMask=mask;
   for(const ch of environment.chunks){const ranges=ch.ranges;ranges.length=0;let run=null;
    for(const g of ch.groups){const r=g[detail];if(!r||(mask&g.mask)===0n){run=null;continue;}
     if(run&&run.offset+run.count===r.offset)run.count+=r.count;else{run=ch.rangePool[ranges.length];run.offset=r.offset;run.count=r.count;ranges.push(run);}
    }
   }return true;
  }
  function begin(summons=[]){active=null;next=0;queue.length=0;used.fill(0);reserved.fill(0);actorSlots.clear();
   // Reserve every surviving actor's existing slot before assigning newcomers.
   // Skills may use remaining slots but cannot shift character palettes.
   actorIds.length=0;actorIds.push('hero','guardian');for(const f of summons)actorIds.push('familiar:'+f.id);
   for(const id of actorIds){const index=findSlot(id);if(index>=0){reserved[index]=1;actorSlots.set(id,index);}}
   for(const id of actorIds)if(!actorSlots.has(id)){const index=reserved.indexOf(0);if(index>=0){reserved[index]=1;actorSlots.set(id,index);}}
   draws=actorDraws=effectDraws=environmentDraws=uploadBytes=uploads=skips=fallbacks=0;
  }
  function issue(offset,count){gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset*2);metrics.draw(count);draws++;}
  function render({vp,eye,player,boss,budget,detailMap,restoreWinding}){
   if(!queue.length&&!environmentEnabled)return;
   let activeProgram=null;function activate(p,uniforms){if(p===activeProgram)return;activeProgram=p;gl.useProgram(p);gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);detailMap.bind(p,budget.materialStrength);gl.uniform1f(uniforms.lightingQuality,budget.lighting);gl.uniform1f(uniforms.gridReady,detailMap.ready()?1:0);gl.uniform4f(uniforms.contactActors,player.x,player.z,boss.x,boss.z);}gl.disable(gl.CULL_FACE);activate(program,u);
   try{
    if(environmentEnabled){gl.bindVertexArray(environment.vao);for(const ch of environment.chunks){if(!ch.ranges.length)continue;gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ch.buffer);for(const r of ch.ranges){issue(r.offset,r.count);environmentDraws++;}}}
    gl.bindBuffer(gl.UNIFORM_BUFFER,paletteBuffer);
    for(const s of queue){
     if(s.kind==='effects'&&effectProgram)activate(effectProgram,effectUniforms);else activate(program,u);
     const n=s.variant.paletteFloats;
     if(s.rotation<0||s.lastCount!==n||!same(s.previous,s.data,n)){s.rotation=(s.rotation+1)%3;s.previous.set(s.data.subarray(0,n));s.lastCount=n;const offset=(s.i*3+s.rotation)*stride;gl.bufferSubData(gl.UNIFORM_BUFFER,offset,s.data,0,n);uploads++;uploadBytes+=n*4;}else skips++;
     gl.bindBufferRange(gl.UNIFORM_BUFFER,0,paletteBuffer,(s.i*3+s.rotation)*stride,BLOCK_BYTES);
     gl.bindVertexArray(s.model.vao);issue(s.variant.offset,s.variant.count);
     if(s.kind==='effects')effectDraws++;else actorDraws++;
    }
   }finally{gl.bindVertexArray(null);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,null);gl.bindBuffer(gl.UNIFORM_BUFFER,null);restoreWinding();}
  }
  return {begin,capture,record,configureEnvironment,setEnvironment,render,stats:()=>({compositeResident:models.size,compositeEnvironment:environmentEnabled,compositeDraws:draws,compositeActors:actorDraws,compositeEffects:effectDraws,compositeEnvironmentDraws:environmentDraws,compositeUploadBytes:uploadBytes,compositeUploads:uploads,compositeSkipped:skips,compositeFallbacks:fallbacks,compositeGeometryBytes:geometryBytes,compositePaletteBytes:paletteBytes})};
 }catch(error){releaseSince(0);if(gl.isContextLost())throw error;return null;}
 finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.UNIFORM_BUFFER,null);}
}
