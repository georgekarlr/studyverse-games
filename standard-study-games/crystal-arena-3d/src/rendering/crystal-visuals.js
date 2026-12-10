// Read-only presentation. A crystal has one rendered instance while ownership changes.
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));
function destination(c,view,reduced){
 const p=view.player;
 if(c.owner==='player'){
  const a=p.heading,dx=.36,dz=.26;return {x:p.x+dx*Math.cos(a)+dz*Math.sin(a),y:1.08,z:p.z-dx*Math.sin(a)+dz*Math.cos(a),sx:.18,sy:.33,sz:.18,angle:a};
 }
 if(c.owner==='thief'){const w=view.wraith,a=w.heading;return {x:w.x+.34*Math.cos(a)+.24*Math.sin(a),y:1.32,z:w.z-.34*Math.sin(a)+.24*Math.cos(a),sx:.19,sy:.36,sz:.19,angle:a};}
 if(c.owner==='core'){
  const ring=Math.floor(c.slot/20),n=Math.min(20,view.crystals.length-ring*20),a=(c.slot%20)*Math.PI*2/Math.max(1,n),r=.87+ring*.105;
  return {x:Math.cos(a)*r,y:.41+ring*.14,z:Math.sin(a)*r,sx:.085,sy:.16,sz:.085,angle:a};
 }
 const a=c.heading||0,bob=reduced?0:Math.abs(Math.sin(c.gait||0))*.035;
 return {x:c.x+Math.sin(a)*.35,y:1.08+bob,z:c.z+Math.cos(a)*.35,sx:.18,sy:.29,sz:.18,angle:a};
}
export function createCrystalPresentation(){
 const cache=new Map();
 function frame(view,reduced){
  return view.crystals.map(c=>{
   const target=destination(c,view,reduced);let record=cache.get(c.id);
   if(!record){record={owner:c.owner,position:target,from:null,start:view.elapsed};cache.set(c.id,record);}
   else if(record.owner!==c.owner){record.from=c.owner==='world'?null:{...record.position};record.start=view.elapsed;record.owner=c.owner;}
   let position=target,transition=0;
   if(record.from&&!reduced){
    const t=clamp((view.elapsed-record.start)/.23);
    if(t<1){transition=t;position={};for(const k of ['x','y','z','sx','sy','sz','angle'])position[k]=mix(record.from[k],target[k],smooth(t));position.y+=Math.sin(t*Math.PI)*.21;}
    else record.from=null;
   }else record.from=null;
   record.position=position;return {...c,...position,transition};
  });
 }
 return {frame,clear(){cache.clear();}};
}
