// Supported Study Item Type: matching
import { createSession } from './studyverse-session.js';
import { makeYard, newRun, advanceCrane, brakeCrane, tickTraffic, cargoAction, shipment } from './yard.js';
import { cargoCode, bayCode, cameraTile, yardState, makeElement, renderManifest, renderMap } from './yard-view.js';

async function start(){
  const root=document.querySelector('.cc-game'),session=createSession(window.GameSDK?.module);
  let item,yard;
  try{item=await session.load();yard=makeYard(item.content);}catch(error){root.querySelector('.cc-status').textContent=error.message;root.querySelectorAll('button').forEach(n=>n.disabled=true);const exit=root.querySelector('[data-ui="exit"]');exit.disabled=false;exit.addEventListener('click',()=>session.exit());return;}
  let run=newRun(yard),target=null,tile=64,lastFocus=null,lastTime=null;
  const heldKeys=new Set(),pointers=new Map();
  if(!session.hosted)root.querySelector('[data-ui="exit"]').hidden=true;
  const $=selector=>root.querySelector(selector);
  const field=$('.cc-field'),world=$('.cc-world'),dialog=$('.cc-dialog'),body=$('.cc-dialog-body');
  const progress=$('.cc-progress'),status=$('.cc-status'),grab=$('[data-ui="grab"]'),send=$('[data-ui="submit"]');
  const nodes=new Map(),bayNodes=new Map();
  const make=makeElement;
  const meter=$('.cc-meter'),meterFill=meter.querySelector('span'),zone=$('.cc-zone'),tracking=$('.cc-tracking'),held=$('.cc-held'),alignment=$('.cc-alignment');
  const place=(node,p)=>{node.style.left=(p.x*tile)+'px';node.style.top=(p.y*tile)+'px';node.style.width=tile+'px';node.style.height=tile+'px';};
  const lane=make('div','cc-lane');world.append(lane);
  const pickupZone=make('div','cc-ground cc-ground-pickup'),deliveryZone=make('div','cc-ground cc-ground-delivery');world.prepend(deliveryZone,pickupZone);
  const startPad=make('div','cc-start','START');world.append(startPad);
  const blocks=yard.blocks.map(p=>{const n=make('div','cc-block','▧');world.append(n);return [n,p];});
  for(const b of yard.bays){
    const n=make('div','cc-bay');n.append(make('b','cc-number',bayCode(b)));world.append(n);bayNodes.set(b.id,n);
  }
  for(const c of yard.cargo){
    const n=make('div','cc-cargo cc-container-'+((c.number-1)%4));n.append(make('b','cc-number',cargoCode(c)));world.append(n);nodes.set(c.id,n);
  }
  const forklift=make('div','cc-forklift','▰'),crane=make('div','cc-crane');
  crane.append(make('div','cc-beam'),make('div','cc-beam cc-beam-bottom'),make('div','cc-hook','+'));world.append(forklift,crane);
  function announce(message){if(message)status.textContent=message;}
  function paint(){
    world.style.width=yard.width*tile+'px';world.style.height=yard.height*tile+'px';
    world.style.backgroundSize=tile+'px '+tile+'px';world.style.setProperty('--cc-tile',tile+'px');
    deliveryZone.style.height=yard.lane*tile+'px';pickupZone.style.top=(yard.lane+1)*tile+'px';pickupZone.style.bottom='0';place(startPad,yard.start);
    lane.style.top=yard.lane*tile+'px';lane.style.height=tile+'px';
    for(const [n,p] of blocks)place(n,p);
    for(const b of yard.bays){const n=bayNodes.get(b.id);place(n,b);n.classList.toggle('cc-target',b.id===target);}
    for(const c of yard.cargo){const n=nodes.get(c.id);place(n,run.positions.get(c.id));n.classList.toggle('cc-lifted',run.holding===c.id);}
    place(forklift,{x:run.forkX,y:yard.lane});place(crane,run.crane);
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const axis=(viewport,extent,coordinate)=>extent<=viewport?(viewport-extent)/2:clamp(viewport/2-(coordinate+.5)*tile,viewport-extent,0);
    world.style.transform='translate('+axis(field.clientWidth,yard.width*tile,run.crane.x)+'px,'+axis(field.clientHeight,yard.height*tile,run.crane.y)+'px)';
    const state=yardState(run,target),{pairs,ready,nearby,held:carried,bay,occupied,tracked,home}=state;
    for(const b of yard.bays){const n=bayNodes.get(b.id);n.classList.toggle('cc-occupied',pairs.some(p=>p.right===b.id));n.classList.toggle('cc-align',!!carried&&bay?.id===b.id&&!occupied);}
    for(const c of yard.cargo)nodes.get(c.id).classList.toggle('cc-align',nearby?.id===c.id);
    progress.textContent=pairs.length+' / '+yard.cargo.length+' delivered';
    const percent=Math.round(pairs.length/yard.cargo.length*100);meter.setAttribute('aria-valuenow',String(percent));meterFill.style.width=percent+'%';
    zone.textContent=state.zone;held.textContent=carried?'On hook: '+cargoCode(carried):'Hook empty';
    tracking.hidden=!tracked;tracking.textContent=tracked?'Tracking '+bayCode(tracked):'';
    if(tracked){const dx=tracked.x-run.crane.x,dy=tracked.y-run.crane.y;tracking.textContent+=' · '+(Math.abs(dx)<.14&&Math.abs(dy)<.14?'Here':Math.abs(dx)>Math.abs(dy)?(dx>0?'→':'←'):(dy>0?'↓':'↑'));}
    alignment.textContent=run.submitted?'Shipment submitted':carried?(occupied?'Bay occupied':ready?(home?'Ready to return':'Ready to release at '+bayCode(bay)):'Align with an empty bay'):(nearby?'Ready to grab '+cargoCode(nearby):pairs.length===yard.cargo.length?'Ready to submit':'Move over cargo');
    alignment.classList.toggle('cc-good',ready||pairs.length===yard.cargo.length);
    grab.textContent=carried?'Release '+cargoCode(carried):nearby?'Grab '+cargoCode(nearby):'Grab cargo';
    grab.disabled=run.submitted;grab.classList.toggle('cc-ready',ready);send.disabled=run.submitted||run.holding!==null||pairs.length!==yard.cargo.length;
    crane.classList.toggle('cc-align',ready);
    root.querySelectorAll('[data-move],[data-ui="reset"]').forEach(n=>n.disabled=run.submitted);
  }
  function fit(){tile=cameraTile(field.clientWidth||320,field.clientHeight||480,yard);paint();}
  function playable(){return !run.submitted&&!dialog.open&&!document.hidden;}
  function nudge(dx,dy){if(!playable())return;for(let i=0;i<4;i++){const msg=advanceCrane(run,dx,dy,.04);if(msg){announce(msg);break;}}brakeCrane(run);paint();}
  function act(){if(!playable())return;brakeCrane(run);announce(cargoAction(run));paint();}
  function reset(){if(!playable())return;stopHold();run=newRun(yard);target=null;announce('Yard reset. Deliver every cargo.');paint();}
  async function finish(){if(!playable())return;const answer=shipment(run);if(!answer)return;stopHold();paint();try{await session.submit(item,answer.pairs);announce(session.hosted?'Shipment submitted for StudyVerse checking.':'Sample shipment complete. No study grade recorded.');}catch(error){announce(error.message+' Use the StudyVerse session menu to retry.');}}
  function stopHold(){heldKeys.clear();pointers.clear();root.querySelectorAll('.cc-pressed').forEach(n=>n.classList.remove('cc-pressed'));brakeCrane(run);}
  function manifest(){
    renderManifest(body,item,run,target,bay=>{
      target=target===bay.id?null:bay.id;
      manifest();paint();body.querySelectorAll('.cc-bay-entry')[bay.number-1]?.focus();
    });
  }
  function map(){renderMap(body,run,target);}
  function open(mode){if(run.submitted||dialog.open)return;stopHold();lastFocus=document.activeElement;dialog.querySelector('h2').textContent=mode==='map'?'Yard map':'Cargo manifest';if(mode==='map')map();else manifest();dialog.showModal();}
  function close(){if(dialog.open)dialog.close();}
  dialog.addEventListener('close',()=>{if(lastFocus?.isConnected)lastFocus.focus();paint();});
  for(const [name,fn] of [['manifest',()=>open('manifest')],['map',()=>open('map')],['close',close],['resume',close],['grab',act],['reset',reset],['brake',stopHold],['exit',()=>{stopHold();session.exit().catch(error=>announce(error.message));}],['submit',finish]])$('[data-ui="'+name+'"]').addEventListener('click',fn);
  root.querySelectorAll('[data-move]').forEach(button=>{
    const vector=button.dataset.move.split(',').map(Number);
    button.addEventListener('pointerdown',e=>{if(!playable()||e.button!==0)return;e.preventDefault();pointers.set(e.pointerId,vector);button.classList.add('cc-pressed');button.setPointerCapture(e.pointerId);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>{pointers.delete(e.pointerId);button.classList.remove('cc-pressed');});
    button.addEventListener('click',e=>{if(e.detail===0)nudge(...vector);});
  });
  const keys={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
  const key=e=>e.key.length===1?e.key.toLowerCase():e.key;
  function keydown(e){if(!playable()||e.ctrlKey||e.metaKey||e.altKey)return;const k=key(e);if(keys[k]){e.preventDefault();heldKeys.add(k);return;}if(e.repeat)return;if(k==='i'){e.preventDefault();open('manifest');}else if(k==='m'){e.preventDefault();open('map');}else if(k==='r'){e.preventDefault();reset();}else if(k==='b'){e.preventDefault();stopHold();}else if((k===' '||k==='Enter')&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();k===' '?act():finish();}}
  function keyup(e){heldKeys.delete(key(e));}
  window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
  window.addEventListener('blur',stopHold);document.addEventListener('visibilitychange',stopHold);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  if(observer)observer.observe(field);else window.addEventListener('resize',fit);
  function animate(now){
    if(!root.isConnected){stopHold();observer?.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',stopHold);document.removeEventListener('visibilitychange',stopHold);return;}
    const dt=lastTime===null?0:Math.min(.05,(now-lastTime)/1000);lastTime=now;
    if(playable()){
      const vectors=[...Array.from(heldKeys,k=>keys[k]),...pointers.values()];
      const dx=Math.sign(vectors.reduce((n,v)=>n+v[0],0)),dy=Math.sign(vectors.reduce((n,v)=>n+v[1],0));
      const msg=advanceCrane(run,dx,dy,dt);
      if(msg){stopHold();announce(msg);}if(tickTraffic(run,dt)){stopHold();announce('Forklift crossing! Cargo returned to its pickup point.');}
      paint();
    }
    if(!run.submitted)requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
  announce('Use Manifest to read terms, then move over a cargo code to grab it.');fit();
}

start().catch(error=>{const status=document.querySelector('.cc-status');if(status)status.textContent=error.message;});
