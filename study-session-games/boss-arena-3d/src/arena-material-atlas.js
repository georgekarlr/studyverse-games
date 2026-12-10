const LEGACY='assets/celestial-material-detail.bin',PATH='assets/celestial-material-array.bin',SIZE=256,LAYERS=4;
export async function readMaterialDetail(signal){
 const api=window.StudyVerseAssets;if(!api?.has||typeof api.readArrayBuffer!=='function')return null;
 for(const [path,size,layers] of [[PATH,SIZE,LAYERS],[LEGACY,128,1]]){
  try{if(signal.aborted||!api.has(path))continue;const meta=api.getMetadata?.(path);if(meta&&meta.byteLength!==size*size*layers)continue;
   const b=await api.readArrayBuffer(path,{signal});if(!signal.aborted&&b instanceof ArrayBuffer&&b.byteLength===size*size*layers)return {bytes:new Uint8Array(b),size,layers};
  }catch{}
 }
 return null;
}
export function createMaterialDetail(gl,scope){
 let texture=null,ready=false,data=null,enabled=false;const uniforms=new Map();
 function release(){scope.release(texture);texture=null;ready=false;}
 function ensure(){
  if(texture)return;
  try{texture=scope.texture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);
   gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,1,1,4,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]));
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
  }catch{release();}
 }
 function upload(){
  if(!enabled||!data)return;ensure();if(!texture)return;
  const {bytes,size,layers}=data,all=layers===4?bytes:new Uint8Array(size*size*4);
  if(layers===1)for(let i=0;i<4;i++)all.set(bytes,i*size*size);
  try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,size,size,4,0,gl.RED,gl.UNSIGNED_BYTE,all);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);ready=gl.getError()===gl.NO_ERROR;}catch{ready=false;}
 }
 ensure();
 return {upload(next){data=next;upload();},setEnabled(wanted){if(wanted===enabled)return;enabled=wanted;if(wanted)upload();else{release();ensure();}},
 bind(program,strength){let u=uniforms.get(program);if(!u){u={map:gl.getUniformLocation(program,'detailMap'),strength:gl.getUniformLocation(program,'detailStrength')};uniforms.set(program,u);}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.uniform1i(u.map,0);gl.uniform1f(u.strength,ready?strength:0);}};
}
