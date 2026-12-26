import {Entity,Mesh,MeshInstance} from 'playcanvas';
import {createMaterials} from './playcanvas-materials.js';

// Extract clip planes once per camera change, before expanding visible pieces.
function clipVolume(){
  const planes=new Float32Array(24);
  let pixels,vp;
  function set(m,height){
    vp=m;pixels=height*Math.hypot(m[1],m[5],m[9]);
    for(let i=0;i<6;i++){
      const j=i>>1,s=(i&1)?-1:1,b=i*4;
      for(let k=0;k<4;k++)planes[b+k]=m[4*k+3]+s*m[4*k+j];
      const length=Math.hypot(planes[b],planes[b+1],planes[b+2])||1;
      for(let k=0;k<4;k++)planes[b+k]/=length;
    }
  }
  function diameter(x,y,z,r){
    for(let i=0;i<24;i+=4){
      if(planes[i]*x+planes[i+1]*y+planes[i+2]*z+planes[i+3]<-r)return -1;
    }
    return pixels*r/Math.max(.001,vp[3]*x+vp[7]*y+vp[11]*z+vp[15]);
  }
  return {set,diameter};
}

function makePage(app,source,surface){
  const {vertices,indices}=source,n=vertices.length/6;
  const limit=Math.floor(65535/n);
  if(!limit)throw Error('Model exceeds the vertex budget.');
  let positions,normals,colors,uv,faces,capacity=0,dirty=false,count=0,uploaded=0,idle=0;
  let node,mesh,material;
  const slots=[];
  function grow(){
    const old=capacity;
    capacity=Math.min(limit,Math.max(1,2*old));
    function resize(Type,array,length){
      const result=new Type(capacity*length);
      if(array)result.set(array);
      return result;
    }
    positions=resize(Float32Array,positions,n*3);
    normals=resize(Float32Array,normals,n*3);
    colors=resize(Uint8Array,colors,n*4);
    uv=resize(Float32Array,uv,n*2);
    faces=resize(Uint16Array,faces,indices.length);
    for(let i=old;i<capacity;i++)for(let j=0;j<indices.length;j++){
      faces[i*indices.length+j]=indices[j]+i*n;
    }
  }
  function append(x,y,z,w,d,h,angle,spin,palette){
    const index=count++,prev=slots[index];
    if(prev&&prev.x===x&&prev.y===y&&prev.z===z&&prev.w===w&&prev.d===d&&prev.h===h&&
      prev.angle===angle&&prev.spin===spin&&prev.paint.length===palette.length&&
      palette.every((color,i)=>prev.paint[i]===color))return;
    dirty=true;
    if(index===capacity)grow();
    const paint=palette.slice();
    slots[index]={x,y,z,w,d,h,angle,spin,paint};
    const rgb=paint.map(color=>parseInt(color.slice(1),16));
    const top=rgb[0],side=rgb[1]??top,end=rgb[2]??side;
    const swatch=rgb.length>=5?rgb:[top,side,end,side,end];
    const c=Math.cos(angle),s=Math.sin(angle),ca=Math.cos(spin),sa=Math.sin(spin);
    for(let i=0,v=index*n;i<vertices.length;i+=6,v++){
      const px=vertices[i],py=vertices[i+1],pz=vertices[i+2];
      const nx=vertices[i+3],ny=vertices[i+4],nz=vertices[i+5];
      const dx=w*px,dy=ca*d*py-sa*h*(pz-.5),dz=sa*d*py+ca*h*(pz-.5)+h*.5;
      const wx=x+c*dx-s*dy,wy=y+s*dx+c*dy;
      positions[v*3]=wx;positions[v*3+1]=wy;positions[v*3+2]=z+dz;
      const a=nx/w,b=ca*ny/d-sa*nz/h,f=sa*ny/d+ca*nz/h;
      const inv=1/Math.hypot(a,b,f);
      normals[v*3]=(c*a-s*b)*inv;normals[v*3+1]=(s*a+c*b)*inv;normals[v*3+2]=f*inv;
      const ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz);
      const tint=swatch[az>=Math.max(ax,ay)?0:ax>ay?(nx>0?2:4):(ny>0?3:1)];
      colors[v*4]=tint>>16;colors[v*4+1]=tint>>8;colors[v*4+2]=tint;colors[v*4+3]=255;
      uv[v*2]=surface===2?wx*.005:surface===3?(wx+.5)*.25:px+.5;
      uv[v*2+1]=surface===2?wy*.005:surface===3?wy*.25:py+.5+(surface===0?pz:0);
    }
  }
  function flush(mat,stats){
    if(!count){
      if(node)node.enabled=false;
      return ++idle<=180;
    }
    idle=0;
    if(!mesh)mesh=new Mesh(app.graphicsDevice);
    if(dirty||uploaded!==count){
      const size=count*n;
      mesh.setPositions(positions,3,size);mesh.setNormals(normals,3,size);
      mesh.setColors32(colors,size);mesh.setUvs(0,uv,2,size);
      if(uploaded!==count)mesh.setIndices(faces,count*indices.length);
      mesh.update();uploaded=count;dirty=false;
    }
    if(!node){
      node=new Entity('Scene batch',app);
      node.addComponent('render',{meshInstances:[new MeshInstance(mesh,mat,node)],
        castShadows:false,receiveShadows:false});
      app.root.addChild(node);
    }else if(material!==mat)node.render.meshInstances[0].material=mat;
    material=mat;node.enabled=true;
    stats.groups++;stats.triangles+=count*indices.length/3;
    return true;
  }
  return {append,flush,reset(){count=0;},get full(){return count===limit;},
    dispose(){if(node)node.destroy();else mesh?.destroy();}};
}

export function createBatches(app,assets){
  const clip=clipVolume(),groups=new Map(),materials=createMaterials(app.graphicsDevice,assets);
  let config,shadow;
  function begin(matrix,settings,view){
    clip.set(matrix,view.height);config=settings;shadow=view.shadow;
    for(const group of groups.values()){
      group.page=0;
      for(const page of group.pages)page.reset();
    }
  }
  function model(x,y,z,w,d,h,palette,angle=0,name='block',layer=0,options={}){
    if(!Number.isFinite(x+y+z+w+d+h+angle)||w<=0||d<=0||h<=0)return;
    if(options.contact&&shadow==='off')return;
    const size=clip.diameter(x,y,z+h/2,Math.hypot(w,d,h)*.501);
    if(size<0)return;
    const high=!!assets.high[name]&&size>=config.lod;
    const source=high?assets.high[name]:assets.base[name];
    const surface=options.contact?-1:options.surface||(options.unlit?1:0);
    const opacity=options.contact ? (shadow==='low' ? .23 : shadow==='high' ? .45 : .38) : (options.opacity??1);
    const key=[name,high,layer,surface,opacity].join('/');
    let group=groups.get(key);
    if(!group){
      group={pages:[],page:0,layer,surface,opacity};groups.set(key,group);
    }
    if(group.pages[group.page]?.full)group.page++;
    const page=group.pages[group.page]??=makePage(app,source,surface);
    page.append(x,y,z,w,d,h,angle,options.spin||0,palette);
  }
  function flush(){
    const stats={groups:0,triangles:0};
    for(const [key,group] of groups){
      const {layer,surface,opacity,pages}=group;
      const mat=materials.get(layer,surface,config.texture,opacity);
      for(let i=pages.length-1;i>=0;i--){
        if(!pages[i].flush(mat,stats)){pages[i].dispose();pages.splice(i,1);}
      }
      if(!pages.length)groups.delete(key);
    }
    return stats;
  }
  function dispose(){
    for(const group of groups.values())for(const page of group.pages)page.dispose();
    groups.clear();materials.dispose();
  }
  return {begin,model,flush,dispose};
}
