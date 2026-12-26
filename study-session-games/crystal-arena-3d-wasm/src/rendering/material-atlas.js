// Four independent monochrome layers. Never filter across a layer boundary.
function reduce(pixels,n){
 const half=n/2,out=new Uint8Array(4*half*half);
 let i=0;
 for(let y=0;y<4*n;y+=2)for(let x=0;x<n;x+=2){
  const a=y*n+x;
  out[i++]=(pixels[a]+pixels[a+1]+pixels[a+n]+pixels[a+n+1]+2)>>2;
 }
 return out;
}
export function baseAtlas(material,compact){
 return compact?{pixels:reduce(material,256),size:128}:{pixels:material,size:256};
}

// BC4 unsigned normalized. Choose endpoints per 4x4 block and pack two
// independent 24-bit halves so JS bitwise operations never exceed 32 bits.
function compress(pixels,n){
 const out=new Uint8Array(n*n*2);
 let index=0;
 for(let y=0;y<4*n;y+=4)for(let x=0;x<n;x+=4){
  let lo=255,hi=0;
  const start=y*n+x;
  for(let i=0;i<16;i++){
   const v=pixels[start+(i>>2)*n+(i&3)];
   if(v<lo)lo=v;
   if(v>hi)hi=v;
  }
  out[index++]=hi;out[index++]=lo;
  if(lo===hi){index+=6;continue;}
  const scale=7/(hi-lo);
  for(let half=0;half<2;half++){
   let word=0;
   for(let j=0;j<8;j++){
    const v=pixels[start+(half*2+(j>>2))*n+(j&3)];
    const step=Math.round((hi-v)*scale);
    word|=(step===0?0:step===7?1:step+1)<<(3*j);
   }
   out[index++]=word;out[index++]=word>>8;out[index++]=word>>16;
  }
 }
 return out;
}
export function uploadAtlas(device,material,compact){
 let {pixels,size}=baseAtlas(material,compact);
 const bc=device.features.has('texture-compression-bc');
 const levels=Math.log2(size)+1;
 const texture=device.createTexture({size:[size,size,4],mipLevelCount:levels,
  format:bc?'bc4-r-unorm':'r8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 let bytes=0;
 for(let mipLevel=0;mipLevel<levels;mipLevel++){
  // Sub-block mips have one physical BC4 block per layer.
  const n=bc?Math.max(4,size):size;
  let source=pixels;
  if(size<n){
   source=new Uint8Array(64);
   for(let y=0;y<16;y++)for(let x=0;x<4;x++)
    source[y*4+x]=pixels[((y>>2)*size+(y%size))*size+x%size];
  }
  const data=bc?compress(source,n):source;
  bytes+=data.byteLength;
  device.queue.writeTexture({texture,mipLevel},data,
   {bytesPerRow:bc?n*2:n,rowsPerImage:bc?n/4:n},[n,n,4]);
  if(size>1){pixels=reduce(pixels,size);size/=2;}
 }
 return {view:texture.createView({dimension:'2d-array'}),bytes};
}
