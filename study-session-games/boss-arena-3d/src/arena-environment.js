import {SCENE_ROWS,OBSTRUCTIONS} from './arena-scene-data.js';
// Decode authored instance data once; no runtime scenery placement or geometry generation.
export function createArenaEnvironment(){const obstruction=OBSTRUCTIONS.map(o=>({...o}));return SCENE_ROWS.map(([shape,color,m,glow,metal,ground,detail,id])=>({shape,color,m:new Float32Array(m),glow,metal,ground,detail,obstruction:obstruction[id]??null}));}
