import {assertGpuUpload} from './arena-gpu-scope.js';
// R8 has one byte per texel. A 1-wide array slice cannot use the default
// four-byte unpack row alignment with tightly packed layer data.
export function createMaterialDetail(gl,scope){
 let texture=null,ready=false,data=null,enabled=true;const uniforms=new Map();
 function release(){scope.release(texture);texture=null;ready=false;}
 function uploadPixels(size,bytes){
  const alignment=gl.getParameter(gl.UNPACK_ALIGNMENT);
  try{
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
   gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,size,size,5,0,gl.RED,gl.UNSIGNED_BYTE,bytes);
   assertGpuUpload(gl,'Arena material texture');
  }finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,alignment);}
 }
 function ensure(){
  if(texture)return;
  try{
   texture=scope.texture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);
   // A real material payload is uploaded before rendering.
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
   assertGpuUpload(gl,'Arena material texture setup');
  }catch(error){release();throw error;}
 }
 function upload(){
  if(!data||data.size!==256||data.bytes.byteLength!==256*256*5)throw Error('Required arena material data is missing.');ensure();
  const {bytes,size}=data,all=bytes;
  try{
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);
   uploadPixels(size,all);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   assertGpuUpload(gl,'Arena material mipmaps');ready=true;
  }catch(error){release();throw error;}
 }
 ensure();
 return {upload(next){data=next;upload();},setEnabled(wanted){enabled=Boolean(wanted);},
 ready:()=>ready,residentBytes:()=>data?Math.ceil(data.size*data.size*5*4/3):0,
 bind(program,strength){let u=uniforms.get(program);if(!u){u={map:gl.getUniformLocation(program,'detailMap'),strength:gl.getUniformLocation(program,'detailStrength')};uniforms.set(program,u);}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.uniform1i(u.map,0);if(!ready)throw Error('Required material texture is not ready.');gl.uniform1f(u.strength,enabled?strength:0);}};
}
