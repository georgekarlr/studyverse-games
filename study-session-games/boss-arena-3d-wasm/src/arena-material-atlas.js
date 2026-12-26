import {assertGpuUpload} from './arena-gpu-scope.js';
// R8 has one byte per texel. A 1-wide array slice cannot use the default
// four-byte unpack row alignment with tightly packed layer data.
export function createMaterialDetail(gl,scope){
 let texture=null,ready=false,data=null,enabled=false,resident=0;const uniforms=new Map();
 function release(){scope.release(texture);texture=null;ready=false;}
 function uploadPixels(size,bytes,layers){
  const alignment=gl.getParameter(gl.UNPACK_ALIGNMENT);
  try{
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
   gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,size,size,layers,0,gl.RED,gl.UNSIGNED_BYTE,bytes);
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
  // The floor needs only the authored grout mask. Keep the other layers
  // in the validated CPU payload until textured materials are requested.
  const {bytes,size}=data;
  const source=enabled?bytes:bytes.subarray(4*size*size);
  const layers=enabled?5:1;
  try{
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);
   uploadPixels(size,source,layers);
   if(enabled)gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
   gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,enabled?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
   resident=enabled?Math.ceil(source.byteLength*4/3):source.byteLength;
   assertGpuUpload(gl,'Arena material mipmaps');ready=true;
  }catch(error){release();throw error;}
 }
 ensure();
 return {upload(next){data=next;upload();},setEnabled(wanted){if(enabled===Boolean(wanted))return;enabled=Boolean(wanted);if(data)upload();},
 ready:()=>ready,residentBytes:()=>ready?resident:0,
 bind(program,strength){let u=uniforms.get(program);if(!u){u={grid:gl.getUniformLocation(program,'gridLayer'),map:gl.getUniformLocation(program,'detailMap'),strength:gl.getUniformLocation(program,'detailStrength')};uniforms.set(program,u);}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.uniform1i(u.map,0);gl.uniform1f(u.grid,enabled?4:0);if(!ready)throw Error('Required material texture is not ready.');gl.uniform1f(u.strength,enabled?strength:0);}};
}
