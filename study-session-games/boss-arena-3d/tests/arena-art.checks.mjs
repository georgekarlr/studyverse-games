import {createPoseBlend,getVisualBudget,renderSize} from '../src/arena-art.js';
import {transform,multiply} from '../src/math3d.js';
export function runArenaArtChecks(){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 function reference(x,y,z,sx,sy,sz,ry,rx,rz){
 const cy=Math.cos(ry),s=Math.sin(ry),cx=Math.cos(rx),t=Math.sin(rx),cz=Math.cos(rz),u=Math.sin(rz);
 const a=new Float32Array([cy,0,-s,0,0,1,0,0,s,0,cy,0,x,y,z,1]),b=new Float32Array([1,0,0,0,0,cx,t,0,0,-t,cx,0,0,0,0,1]),c=new Float32Array([cz,u,0,0,-u,cz,0,0,0,0,1,0,0,0,0,1]),d=new Float32Array([sx,0,0,0,0,sy,0,0,0,0,sz,0,0,0,0,1]);return multiply(multiply(multiply(a,b),c),d);
 }
 for(let i=0;i<24;i++){const a=[i*.2,-i*.1,3,.5+i*.1,1.2,.8,i*.31,i*.12,-i*.17];const m=transform(...a),r=reference(...a);check(m.every((v,j)=>Math.abs(v-r[j])<.00001),'Expanded transform equivalence '+i);}
 const p=createPoseBlend();const source={moving:0,bossMoving:0,swing:{index:1},reducedMotion:false};p.update(source,0);const next=p.update({...source,moving:1,bossMoving:1},.05);check(next.moving>0&&next.moving<1&&next.bossMoving>0,'Smooth locomotion blend');check(source.moving===0&&next.swing===source.swing,'No simulation mutation');const stopped=p.update({...source,moving:0},0);check(stopped.moving===next.moving,'Frozen pose without simulation time');check(p.update({...source,moving:0,reducedMotion:true},0).moving===0,'Reduced motion bypass');p.reset();check(p.update({...source,moving:1},0).moving===1,'Reset pose');
 for(const q of ['Low','Medium','High','Ultra']){const size=renderSize(3840,2160,2,q);check(size.w*size.h<=2500000&&size.w>0&&size.h>0,q+' pixel cap');}
 check(getVisualBudget('Low').detail<getVisualBudget('High').detail,'Detail budget');check(getVisualBudget('Ultra').particles>getVisualBudget('High').particles,'Particle budget');check(renderSize(800,600,1,'Low').w<renderSize(800,600,1,'High').w,'Resolution budget');return {checks};
}
