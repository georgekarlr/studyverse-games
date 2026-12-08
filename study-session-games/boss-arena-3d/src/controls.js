export function createControls(root,stick,thumb,canvas,actions){
  const keys=new Set(),listeners=[],pointer={id:null,x:0,z:0},camera={id:null,x:0,y:0};
  let orbit=0,tilt=.20;
  const on=(target,name,fn,opts)=>{target.addEventListener(name,fn,opts);listeners.push(()=>target.removeEventListener(name,fn,opts));};
  const capture=(el,id)=>{try{el.setPointerCapture(id);}catch{}};
  function move(e){
    const b=stick.getBoundingClientRect(),radius=Math.max(1,Math.min(b.width,b.height)/2);
    let x=(e.clientX-b.left-b.width/2)/radius,z=(e.clientY-b.top-b.height/2)/radius;
    const len=Math.hypot(x,z);if(len>1){x/=len;z/=len;}
    pointer.x=len<.15?0:x;pointer.z=len<.15?0:z;
    thumb.style.transform='translate('+x*radius*.55+'px,'+z*radius*.55+'px)';
  }
  function resetStick(){pointer.id=null;pointer.x=0;pointer.z=0;thumb.style.transform='';}
  on(stick,'pointerdown',e=>{if(pointer.id!==null)return;pointer.id=e.pointerId;capture(stick,e.pointerId);move(e);e.preventDefault();});
  on(stick,'pointermove',e=>{if(pointer.id===e.pointerId)move(e);});
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])on(stick,evt,e=>{if(pointer.id===e.pointerId)resetStick();});
  on(canvas,'pointerdown',e=>{if(camera.id!==null)return;camera.id=e.pointerId;camera.x=e.clientX;camera.y=e.clientY;capture(canvas,e.pointerId);});
  on(canvas,'pointermove',e=>{if(camera.id!==e.pointerId)return;orbit-= (e.clientX-camera.x)*.009;tilt=Math.max(-.15,Math.min(.65,tilt+(e.clientY-camera.y)*.003));camera.x=e.clientX;camera.y=e.clientY;});
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])on(canvas,evt,e=>{if(camera.id===e.pointerId)camera.id=null;});
  function release(){keys.clear();resetStick();camera.id=null;}
  on(window,'blur',release);on(document,'visibilitychange',release);
  on(window,'keydown',e=>{
    if(e.target instanceof HTMLElement&&e.target.closest('input,select,textarea,button,[contenteditable=true]'))return;
    const k=e.key.toLowerCase();
    if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','shift','q','e'].includes(k)){e.preventDefault();keys.add(k);}
    if(!e.repeat){if(k===' ')actions.pulse();if(k==='shift')actions.dodge();}
  });
  on(window,'keyup',e=>keys.delete(e.key.toLowerCase()));
  function read(dt){
    if(keys.has('q'))orbit+=dt*1.6;if(keys.has('e'))orbit-=dt*1.6;
    let x=pointer.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
    let z=pointer.z+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
    const n=Math.max(1,Math.hypot(x,z));x/=n;z/=n;
    return {x:x*Math.cos(orbit)+z*Math.sin(orbit),z:-x*Math.sin(orbit)+z*Math.cos(orbit),orbit,tilt};
  }
  return {read,release,dispose(){release();for(const off of listeners.splice(0))off();}};
}
