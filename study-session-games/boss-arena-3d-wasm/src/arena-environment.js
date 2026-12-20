import {SCENE_ROWS,OBSTRUCTIONS} from './arena-scene-data.js';
// Decode authored instance data once; no runtime scenery placement or geometry generation.
export function createArenaEnvironment(){const obstruction=OBSTRUCTIONS.map(o=>({...o}));return SCENE_ROWS.map(([shape,color,m,glow,metal,ground,detail,id])=>({shape,color,m:new Float32Array(m),glow,metal,ground,detail,obstruction:obstruction[id]??null}));}

 // Shared stable grouping for offline composition and runtime camera visibility.
export function groupArenaEnvironment(){
 const groups=new Map();
 createArenaEnvironment().forEach((prop,index)=>{
  const c={...prop,index},x=c.m[12],z=c.m[14],sector=Math.hypot(x,z)<2?'center':Math.floor((Math.atan2(z,x)+Math.PI)*2/Math.PI);
  const key=c.obstruction||sector;let g=groups.get(key);if(!g){g={id:groups.size,obstruction:c.obstruction,props:[]};groups.set(key,g);}g.props.push(c);
 });
 return [...groups.values()];
}
