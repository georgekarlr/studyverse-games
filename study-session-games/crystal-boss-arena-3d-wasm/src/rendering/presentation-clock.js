// Blend only the main actors between physics steps. Keep collision positions authoritative.
export function createPresentationClock(){
  const previous=[{},{}];
  let fresh=false;
  const keys=['x','z','heading','gait'];
  const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  function capture(hero,boss){
    for(const key of keys){previous[0][key]=hero[key];previous[1][key]=boss[key];}
    fresh=true;
  }
  function blend(actor,index,t){
    const before=previous[index];
    if(Math.hypot(actor.x-before.x,actor.z-before.z)>1)return actor;
    return {...actor,x:before.x+(actor.x-before.x)*t,z:before.z+(actor.z-before.z)*t,
      heading:angle(before.heading,actor.heading,t),gait:angle(before.gait,actor.gait,t)};
  }
  function frame(view,t){
    if(!fresh||t>=1||view.phase!=='arena')return view;
    return {...view,player:blend(view.player,0,t),boss:blend(view.boss,1,t)};
  }
  return {capture,frame,reset(){fresh=false;}};
}
