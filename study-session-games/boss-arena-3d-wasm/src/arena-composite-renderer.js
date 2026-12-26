import {uploadSpan} from './arena-upload-cache.js';
// Required indexed rigid-skin renderer. Actors submit baked local palettes;
// standalone composed effects submit their explicitly authored effect variants.
import {COMPOSITE_STRIDE,MAX_COMPOSITE_PARTS,COMPOSITE_FLOATS,packCompositePart} from './arena-composite-format.js';
import {COMPOSITE_KEYS} from './arena-composite-format.js';
const IDENTITY=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const BLOCK_FLOATS=MAX_COMPOSITE_PARTS*COMPOSITE_FLOATS,BLOCK_BYTES=BLOCK_FLOATS*4,MAX_DRAWS=128;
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
uniform mat4 vp,actorPlacement;
out vec3 world,n,local;
flat out vec4 colorGlow;
flat out vec2 params;
void main(){
 int i=int(partId)*5;
 vec4 a=rows[i],b=rows[i+1],c=rows[i+2];
 vec3 p=packedPosition*8.;
 vec3 posed=a.xyz*p.x+b.xyz*p.y+c.xyz*p.z+vec3(a.w,b.w,c.w);
 world=(actorPlacement*vec4(posed,1.)).xyz;
 local=vec3(grain*4.,0.);
 n=normalize(mat3(actorPlacement)*mat3(a.xyz/max(dot(a.xyz,a.xyz),1e-12),b.xyz/max(dot(b.xyz,b.xyz),1e-12),c.xyz/max(dot(c.xyz,c.xyz),1e-12))*norm);
 colorGlow=rows[i+3];params=rows[i+4].xy;
 gl_Position=vp*vec4(world,1.);
}`;
function same(a,b,n){for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true;}
function gpuOK(gl){if(gl.getError()!==gl.NO_ERROR)throw Error('Required composed graphics unavailable.');}
export function createCompositeRenderer(gl,scope,assets,compile,fragment,metrics){
 if(!assets||!COMPOSITE_KEYS.every(kind=>assets[kind]))throw Error('Required arena models are missing.');
 const owned=[],models=new Map(),keep=x=>{owned.push(x);return x;};
 function releaseSince(start){for(const h of owned.splice(start).reverse())scope.release(h);}
 try{
  if(gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE)<BLOCK_BYTES)throw Error('Required graphics palette is unsupported.');
  const alignment=Math.max(1,gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT)),stride=Math.ceil(BLOCK_BYTES/alignment)*alignment;
  const program=keep(scope.program(compile(gl,VERTEX,fragment))),block=gl.getUniformBlockIndex(program,'PartPalette');
  if(block===gl.INVALID_INDEX||block===0xffffffff)throw Error('Missing composed palette block.');
  gl.uniformBlockBinding(program,block,0);
  const locations=p=>Object.fromEntries(['vp','eye','lightingQuality','contactQuality','guardianScale','contactActors','gridReady','actorPlacement'].map(k=>[k,gl.getUniformLocation(p,k)])),u=locations(program);
  const effectSource=fragment.replace('ground=params.y','ground=0.');if(effectSource===fragment)throw Error('Required effect shader is missing.');
  const effectProgram=keep(scope.program(compile(gl,VERTEX,effectSource))),effectBlock=gl.getUniformBlockIndex(effectProgram,'PartPalette');if(effectBlock===gl.INVALID_INDEX||effectBlock===0xffffffff)throw Error('Missing effect palette block.');gl.uniformBlockBinding(effectProgram,effectBlock,0);const effectUniforms=locations(effectProgram);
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
   }catch(error){releaseSince(start);throw error;}
   finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.UNIFORM_BUFFER,null);}
  }
  if(models.size!==COMPOSITE_KEYS.length)throw Error('Required composed graphics could not load.');
  const slots=Array.from({length:MAX_DRAWS},(_,i)=>({i,placement:IDENTITY,identity:null,data:new Float32Array(BLOCK_FLOATS),previous:new Float32Array(BLOCK_FLOATS),lastCount:0,history:[{},{},{}],rotation:-1,used:0,valid:false,model:null,variant:null,kind:''})),queue=[];
  const used=new Uint8Array(MAX_DRAWS),reserved=new Uint8Array(MAX_DRAWS),actorSlots=new Map(),actorIds=[];
  function findSlot(identity){for(let i=0;i<slots.length;i++)if(!used[i]&&!reserved[i]&&slots[i].identity===identity)return i;return -1;}
  function findFree(){for(let i=0;i<slots.length;i++)if(!used[i]&&!reserved[i])return i;return -1;}
  let active=null,next=0,environmentEnabled=false,envDetail=-1,envMask=0n;
  let draws=0,actorDraws=0,effectDraws=0,environmentDraws=0,uploadBytes=0,uploads=0,skips=0;
  function record(shape,m,color,local=-1,glow=0,metal=.2,ground=0){
   const s=active;if(!s)return false;const i=s.used++,v=s.variant;
   if(i>=v.shapes.length||shape!==v.shapes[i]||local!==v.locals[i])throw Error('Required effect geometry does not match its authored pose.');
   packCompositePart(s.data,v.slots[i],m,color,glow,metal,ground);return true;
  }
  function acquireSlot(kind,key,identity,placement){
   const model=models.get(kind),variant=model?.variants[key];if(!variant)throw Error('Required composed body or effect variant is missing.');
   if(next>=MAX_DRAWS)throw Error('Arena graphics capacity exceeded.');
   const slotKey=identity||'effect:'+kind+':'+key;let index=identity?actorSlots.get(identity):undefined;
   if(index===undefined){index=findSlot(slotKey);if(index<0)index=findFree();}
   if(index<0||used[index])throw Error('Arena graphics palette slot is unavailable.');
   used[index]=1;next++;const s=slots[index];s.identity=slotKey;s.used=0;s.model=model;s.variant=variant;s.kind=kind;s.placement=placement;return s;
  }
  function capture(kind,key,run,visible=true,identity=null){
   const previous=active,s=acquireSlot(kind,key,identity,IDENTITY);s.data.fill(0);active=s;
   try{run();}finally{active=previous;}
   if(!s.used)return;if(s.used!==s.variant.shapes.length)throw Error('Incomplete required effect palette.');
   if(visible)queue.push(s);else metrics.cull(s.used);
  }
  function captureBaked(kind,key,fill,placement,visible=true,identity=null){
   const s=acquireSlot(kind,key,identity,placement),result=fill(s.data);s.used=s.variant.shapes.length;
   if(visible)queue.push(s);else metrics.cull(s.used);return result;
  }
  const environment=models.get('environment');
  function configureEnvironment(groupCount){if(!environment||environment.groupCount!==groupCount)throw Error('Required environment geometry does not match the arena.');environmentEnabled=true;}
  function setEnvironment(groups,detail){
   if(!environmentEnabled)throw Error('Required environment is not initialized.');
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
   draws=actorDraws=effectDraws=environmentDraws=uploadBytes=uploads=skips=0;
  }
  function issue(offset,count){gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset*2);metrics.draw(count);draws++;}
  // Submit changes before the first draw that reads this shared buffer.
  // Each queued actor or effect owns a distinct slot for the entire frame.
  function uploadPalettes(){
   gl.bindBuffer(gl.UNIFORM_BUFFER,paletteBuffer);
   for(const s of queue){
    const n=s.variant.paletteFloats;
    if(s.rotation>=0&&s.lastCount===n&&same(s.previous,s.data,n)){skips++;continue;}
    s.rotation=(s.rotation+1)%3;
    s.lastCount=n;
    const bytes=uploadSpan(gl,gl.UNIFORM_BUFFER,(s.i*3+s.rotation)*stride,s.history[s.rotation],s.data,n);
    const previous=s.previous;
    s.previous=s.data;
    s.data=previous;
    if(bytes){uploads++;uploadBytes+=bytes;}else skips++;
   }
  }
  function render({vp,eye,player,boss,budget,detailMap,contactQuality,guardianScale,restoreWinding}){
   if(!queue.length&&!environmentEnabled)return;
   let activeProgram=null,activeVao=null;function bindVao(vao){if(vao!==activeVao){gl.bindVertexArray(vao);activeVao=vao;}}function activate(p,uniforms){if(p===activeProgram)return;activeProgram=p;gl.useProgram(p);gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);detailMap.bind(p,budget.materialStrength);gl.uniform1f(uniforms.lightingQuality,budget.lighting);gl.uniform1f(uniforms.gridReady,detailMap.ready()?1:0);gl.uniform4f(uniforms.contactActors,player.x,player.z,boss.x,boss.z);}gl.disable(gl.CULL_FACE);activate(program,u);
   try{
    if(environmentEnabled){
     gl.uniform1f(u.contactQuality,contactQuality);
     gl.uniform1f(u.guardianScale,guardianScale);
     gl.uniformMatrix4fv(u.actorPlacement,false,IDENTITY);bindVao(environment.vao);for(const ch of environment.chunks){if(!ch.ranges.length)continue;gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ch.buffer);for(const r of ch.ranges){issue(r.offset,r.count);environmentDraws++;}}}
    if(queue.length)uploadPalettes();
    for(const s of queue){
     const uniforms=s.kind==='effects'?effectUniforms:u;activate(s.kind==='effects'?effectProgram:program,uniforms);gl.uniformMatrix4fv(uniforms.actorPlacement,false,s.placement);
     gl.bindBufferRange(gl.UNIFORM_BUFFER,0,paletteBuffer,(s.i*3+s.rotation)*stride,BLOCK_BYTES);
     bindVao(s.model.vao);issue(s.variant.offset,s.variant.count);
     if(s.kind==='effects')effectDraws++;else actorDraws++;
    }
   }finally{gl.bindVertexArray(null);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,null);gl.bindBuffer(gl.UNIFORM_BUFFER,null);restoreWinding();}
  }
  return {begin,capture,captureBaked,record,configureEnvironment,setEnvironment,render,stats:()=>({compositeResident:models.size,compositeEnvironment:environmentEnabled,compositeDraws:draws,compositeActors:actorDraws,compositeEffects:effectDraws,compositeEnvironmentDraws:environmentDraws,compositeUploadBytes:uploadBytes,compositeUploads:uploads,compositeSkipped:skips,compositeFallbacks:0,compositeGeometryBytes:geometryBytes,compositePaletteBytes:paletteBytes})};
 }catch(error){releaseSince(0);throw error;}
 finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.UNIFORM_BUFFER,null);}
}
