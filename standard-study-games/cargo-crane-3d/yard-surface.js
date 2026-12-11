// World-space concrete and painted markings. Heights never depend on visibility,
// iteration order, camera position or graphics quality. No overlapping tile seams.
const LEVEL=Object.freeze({concrete:0,seam:.003,lane:.006,paint:.010,bay:.014,bayInset:.018,detail:.021});
export function drawYardSurface(view,yard,target,pairs){
 const {width:w,height:h,lane}=yard,cx=(w-1)/2,cy=(h-1)/2;
 const ground=(x,y,width,depth,color,z)=>view.ground(x,y,width,depth,color,undefined,z);
 // Single continuous slab, with stable expansion joints rather than checkerboard quads.
 ground(cx,cy,w,h,'#52636a',LEVEL.concrete);
 const ranges=view.range(w,h);
 for(let x=Math.max(0,Math.floor(ranges.x0/4)*4);x<ranges.x1;x+=4)if(x>0)ground(x-.5,cy,.028,h,'#46565d',LEVEL.seam);
 ground(cx,lane,w,1.28,'#333f46',LEVEL.lane);
 for(const side of [-1,1])ground(cx,lane+side*.60,w,.035,'#d2b36a',LEVEL.paint);
 for(let x=Math.max(0,Math.floor(ranges.x0/2)*2);x<ranges.x1;x+=2)ground(x,lane,.64,.055,'#d2b36a',LEVEL.paint);
 // Perimeter markings do not extend into movement cells or block the crane.
 for(const side of [-1,1]){
  ground(cx,cy+side*(h/2-.10),w-.20,.045,'#8da0a1',LEVEL.paint);
  ground(cx+side*(w/2-.10),cy,.045,h-.27,'#8da0a1',LEVEL.paint);
 }
 const occupied=new Set(pairs.map(p=>p.right));
 for(const bay of yard.bays){
  if(!view.visible(bay.x,bay.y))continue;
  const color=bay.id===target?'#f6ce71':occupied.has(bay.id)?'#8bdabb':'#b8c8ca';
  ground(bay.x,bay.y,1.02,1.02,color,LEVEL.bay);
  ground(bay.x,bay.y,.90,.90,'#30464e',LEVEL.bayInset);
  ground(bay.x,bay.y+.39,.63,.055,color,LEVEL.detail);
  view.label(bay.x,bay.y-.36,.055,'B'+bay.number,color);
 }
 for(const c of yard.cargo){
  if(!view.visible(c.x,c.y))continue;
  ground(c.x,c.y,.97,.97,'#8e784e',LEVEL.bay);
  ground(c.x,c.y,.87,.87,'#48575a',LEVEL.bayInset);
 }
 const s=yard.start;
 ground(s.x,s.y,.98,.98,'#a0c3bd',LEVEL.bay);
 ground(s.x,s.y,.86,.86,'#3b575a',LEVEL.bayInset);
 view.label(s.x,s.y+.35,.06,'START','#b8ded5');
}
// Decorative dockside curbs and short bollards outside the playable yard.
// Keep the front edge open so it cannot hide cargo or the operator.
export function drawYardEdges(view,yard){
 const steel=['#6e8186','#36484f','#52676e'],yellow=['#d4b16a','#806838','#ae904d'];
 for(let x=0;x<yard.width;x+=2){
  if(!view.visible(x,-.74,3))continue;
  view.model(x,-.76,0,1.88,.28,.20,steel,'barrier',3);
  view.model(x,-.76,.20,.12,.12,.22,yellow,'bay-marker',0);
 }
 for(const x of [-.76,yard.width-.24])for(let y=0;y<yard.height;y+=3){
  if(!view.visible(x,y,3))continue;
  view.model(x,y,0,.26,.36,.20,steel,'barrier',3);
  view.model(x,y,.20,.12,.12,.18,yellow,'bay-marker',0);
 }
}
