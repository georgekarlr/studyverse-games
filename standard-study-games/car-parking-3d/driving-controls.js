import {nativeActivation} from './keyboard-controls.js';
// Digital eight-way stick; the existing arcade physics receives the same
// independent arrow commands. No device orientation lock or SDK access.
export function joystickCommands(x,y,deadZone=0.22){
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x,y)<deadZone)return [];
  const sector=(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8;
  return [['right'],['reverse','right'],['reverse'],['reverse','left'],['left'],['forward','left'],['forward'],['forward','right']][sector];
}
export function combineCommands(keys,pointers){
  return new Set([...keys,...[...pointers].flatMap(value=>value)]);
}
const KEY_MAP=new Map([['arrowup','forward'],['w','forward'],['arrowdown','reverse'],['s','reverse'],['arrowleft','left'],['a','left'],['arrowright','right'],['d','right'],[' ','brake'],['b','brake']]);

export function createDrivingControls({joystick,thumb,brake,onCommand}){
  const keys=new Set(),sticks=new Map(),brakes=new Set();
  let enabled=false,held=new Set();
  const arrows=[...joystick.querySelectorAll('[data-command]')];
  function sync(){
    const active=enabled?combineCommands([...keys].map(key=>KEY_MAP.get(key)),[...sticks.values()].map(p=>p.commands).concat(brakes.size?[['brake']]:[])):new Set();
    const previous=held;held=active;
    for(const command of ['forward','reverse','left','right','brake']){
      if(previous.has(command)!==active.has(command))onCommand(command,active.has(command));
    }
    for(const arrow of arrows)arrow.classList.toggle('is-held',held.has(arrow.dataset.command));
    brake.classList.toggle('is-held',held.has('brake'));
    const point=[...sticks.values()].at(-1);
    thumb.style.transform=point?'translate(-50%, -50%) translate('+point.dx+'px, '+point.dy+'px)':'translate(-50%, -50%)';
  }
  function releaseAll(){
    keys.clear();sticks.clear();brakes.clear();sync();
  }
  function readPoint(event){
    const rect=joystick.getBoundingClientRect(),radius=Math.min(rect.width,rect.height)/2;
    if(!radius)return;
    const x=(event.clientX-rect.left-rect.width/2)/radius,y=(event.clientY-rect.top-rect.height/2)/radius;
    const scale=Math.min(1,1/(Math.hypot(x,y)||1))*radius*.66;
    sticks.delete(event.pointerId);
    sticks.set(event.pointerId,{commands:joystickCommands(x,y),dx:x*scale,dy:y*scale});
    sync();
  }
  joystick.addEventListener('pointerdown',event=>{
    if(!enabled||event.button!==0)return;
    event.preventDefault();
    try{joystick.setPointerCapture(event.pointerId);}catch{}
    readPoint(event);
  });
  joystick.addEventListener('pointermove',event=>{
    if(enabled&&sticks.has(event.pointerId)){event.preventDefault();readPoint(event);}
  });
  function releaseStick(event){if(sticks.delete(event.pointerId))sync();}
  function releaseBrake(event){if(brakes.delete(event.pointerId))sync();}
  brake.addEventListener('pointerdown',event=>{
    if(!enabled||event.button!==0)return;
    event.preventDefault();
    try{brake.setPointerCapture(event.pointerId);}catch{}
    brakes.add(event.pointerId);sync();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    joystick.addEventListener(type,releaseStick);
    brake.addEventListener(type,releaseBrake);
  }
  // Fallback if pointer capture is unavailable.
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,event=>{releaseStick(event);releaseBrake(event);});
  return {
    setEnabled(value){
      value=Boolean(value);if(value===enabled)return;
      enabled=value;joystick.setAttribute('aria-disabled',String(!value));brake.disabled=!value;
      if(!enabled)releaseAll();
    },
    releaseAll,
    keyDown(key,target){
      if(!enabled||!KEY_MAP.has(key)||(key===' '&&nativeActivation({target},key)&&target!==brake))return false;
      if(!keys.has(key)){keys.add(key);sync();}return true;
    },
    keyUp(key){if(keys.delete(key))sync();}
  };
}
