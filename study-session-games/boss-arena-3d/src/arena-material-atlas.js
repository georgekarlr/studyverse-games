// Small mipmapped offline detail map; the original procedural material is retained.
const PATH='assets/celestial-material-detail.bin',SIZE=128;
export async function readMaterialDetail(signal){
 const api=window.StudyVerseAssets;if(!api?.has?.(PATH)||typeof api.readArrayBuffer!=='function')return null;
 const meta=api.getMetadata?.(PATH);if(meta&&meta.byteLength!==SIZE*SIZE)return null;
 const bytes=await api.readArrayBuffer(PATH,{signal});
 return !signal.aborted&&bytes instanceof ArrayBuffer&&bytes.byteLength===SIZE*SIZE?new Uint8Array(bytes):null;
}
export function createMaterialDetail(gl,scope){
 let texture=null,ready=false;const uniforms=new Map();
 try{
  texture=scope.texture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([128]));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
 }catch{scope.release(texture);texture=null;}
 return {
  upload(bytes){if(!texture||!bytes)return;try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,SIZE,SIZE,0,gl.RED,gl.UNSIGNED_BYTE,bytes);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);ready=gl.getError()===gl.NO_ERROR;}catch{ready=false;}},
  bind(program,strength){let u=uniforms.get(program);if(!u){u={map:gl.getUniformLocation(program,'detailMap'),strength:gl.getUniformLocation(program,'detailStrength')};uniforms.set(program,u);}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(u.map,0);gl.uniform1f(u.strength,ready?strength:0);}
 };
}
