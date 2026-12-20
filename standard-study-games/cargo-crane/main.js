// Supported Study Item Type: matching
import { createSession } from './studyverse-session.js';
import { makeYard, newRun, sameCell, currentPairs, advanceCrane, brakeCrane, withinBay, tickTraffic, cargoAction, shipment, coverTile } from './yard.js';

async function start(){
  const root=document.querySelector('.cc-game'),session=createSession(window.GameSDK?.module);
  let item,yard;
  try{item=await session.load();yard=makeYard(item.content);}catch(error){root.querySelector('.cc-status').textContent=error.message;root.querySelectorAll('button').forEach(n=>n.disabled=true);const exit=root.querySelector('[data-ui="exit"]');exit.disabled=false;exit.addEventListener('click',()=>session.exit());return;}
  let run=newRun(yard),target=null,tile=64,lastFocus=null,lastTime=null;
  const heldKeys=new Set(),pointers=new Map(),actionPointers=new Map(),brakePointers=new Set();
  if(!session.hosted)root.querySelector('[data-ui="exit"]').hidden=true;
  const $=selector=>root.querySelector(selector);
  const field=$('.cc-field'),world=$('.cc-world'),dialog=$('.cc-dialog'),body=$('.cc-dialog-body');
  const progress=$('.cc-progress'),status=$('.cc-status'),grab=$('[data-ui="grab"]'),send=$('[data-ui="submit"]');
  const nodes=new Map(),bayNodes=new Map();
  const make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const place=(node,p)=>{node.style.left=(p.x*tile)+'px';node.style.top=(p.y*tile)+'px';node.style.width=tile+'px';node.style.height=tile+'px';};
  const lane=make('div','cc-lane');world.append(lane);
  const blocks=yard.blocks.map(p=>{const n=make('div','cc-block','▧');world.append(n);return [n,p];});
  for(const b of yard.bays){
    const n=make('div','cc-bay');n.append(make('b','cc-number','Bay'+b.number));world.append(n);bayNodes.set(b.id,n);
  }
  for(const c of yard.cargo){
    const n=make('div','cc-cargo');n.append(make('b','cc-number','C'+c.number));world.append(n);nodes.set(c.id,n);
  }
  const forklift=make('div','cc-forklift','▰'),crane=make('div','cc-crane');
  crane.append(make('div','cc-beam'),make('div','cc-hook','+'));world.append(forklift,crane);
  const driveButtons=root.querySelectorAll('[data-move],[data-ui="reset"]');
  function announce(message){if(message)status.textContent=message;}
  let paintedTile=0,craneX,craneY,lastHolding;
  function paint(motionOnly=false){
    const resized=tile!==paintedTile;
    const trafficOnly=motionOnly&&!resized&&craneX===run.crane.x&&craneY===run.crane.y&&lastHolding===run.holding;
    if(!trafficOnly){
      craneX=run.crane.x;craneY=run.crane.y;lastHolding=run.holding;
      const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
      const axis=(viewport,extent,coordinate)=>extent<=viewport?(viewport-extent)/2:clamp(viewport/2-(coordinate+.5)*tile,viewport-extent,0);
      const x=axis(field.clientWidth,yard.width*tile,craneX),y=axis(field.clientHeight,yard.height*tile,craneY);
      world.style.transform='translate('+x+'px,'+y+'px)';
    }
    forklift.style.transform='translate3d('+(run.forkX*tile)+'px,0,0)';
    if(trafficOnly)return;
    if(resized){
      paintedTile=tile;
      world.style.width=yard.width*tile+'px';world.style.height=yard.height*tile+'px';
      world.style.backgroundSize=tile+'px '+tile+'px';
      lane.style.top=yard.lane*tile+'px';lane.style.height=tile+'px';
      for(const [n,p] of blocks)place(n,p);
      for(const b of yard.bays)place(bayNodes.get(b.id),b);
      place(forklift,{x:0,y:yard.lane});
    }
    if(!motionOnly)for(const b of yard.bays)bayNodes.get(b.id).classList.toggle('cc-target',b.id===target);
    for(const c of yard.cargo){const n=nodes.get(c.id);place(n,run.positions.get(c.id));n.classList.toggle('cc-lifted',run.holding===c.id);}
    place(crane,run.crane);
    const pairs=currentPairs(run);
    for(const b of yard.bays)bayNodes.get(b.id).classList.toggle('cc-occupied',pairs.some(p=>p.right===b.id));
    const label='Delivered '+pairs.length+'/'+yard.cargo.length+' · Distance '+Math.floor(run.moves);
    if(progress.textContent!==label)progress.textContent=label;
    const action=run.holding===null?'Grab cargo':'Release cargo';
    if(grab.textContent!==action)grab.textContent=action;
    const aligned=run.holding===null?yard.cargo.some(c=>withinBay(run.positions.get(c.id),run.crane)):yard.bays.some(b=>withinBay(b,run.crane)&&!pairs.some(p=>p.right===b.id))||withinBay(yard.cargo.find(c=>c.id===run.holding),run.crane);
    grab.disabled=run.submitted;grab.classList.toggle('cc-ready',aligned);send.disabled=run.submitted||run.holding!==null||pairs.length!==yard.cargo.length;
    if(!motionOnly)driveButtons.forEach(n=>n.disabled=run.submitted);
  }
  function fitCodeLabels(){
    for(const [collection,inset,limit] of [[nodes,14,30],[bayNodes,16,26]]){
      for(const node of collection.values()){
        const label=node.querySelector('.cc-number');
        label.style.fontSize=Math.min(limit,Math.floor((tile-inset)/(label.textContent.length*.68)))+'px';
      }
    }
  }
  function fit(){tile=coverTile(field.clientWidth||320,field.clientHeight||480,yard);fitCodeLabels();paint();}
  function playable(){return !run.submitted&&!dialog.open&&!document.hidden;}
  function nudge(dx,dy){if(!playable())return;for(let i=0;i<4;i++){const msg=advanceCrane(run,dx,dy,.04);if(msg){announce(msg);break;}}brakeCrane(run);paint();}
  function act(){if(!playable())return;brakeCrane(run);announce(cargoAction(run));paint();}
  function reset(){if(!playable())return;stopHold();run=newRun(yard);target=null;announce('Yard reset. Deliver every cargo.');paint();}
  async function finish(){if(!playable())return;const answer=shipment(run);if(!answer)return;stopHold();paint();try{await session.submit(item,answer.pairs);announce(session.hosted?'Shipment submitted for StudyVerse checking.':'Sample shipment complete. No study grade recorded.');}catch(error){announce(error.message+' Use the StudyVerse session menu to retry.');}}
  function stopHold(){heldKeys.clear();pointers.clear();actionPointers.clear();brakePointers.clear();brakeCrane(run);}
  function manifest(){
    body.replaceChildren();
    body.append(make('p','cc-help','Match each cargo term to a delivery bay. Track any bay to highlight it; tracking does not check correctness.'));
    if(item.content.hint)body.append(make('p','cc-help','Hint: '+item.content.hint));
    const groups=make('div','cc-lists'),a=make('section','cc-list'),b=make('section','cc-list');
    a.append(make('h3','','Cargo manifest'));b.append(make('h3','','Delivery bays'));
    const pairs=currentPairs(run);
    for(const c of yard.cargo){const p=pairs.find(p=>p.left===c.id),destination=yard.bays.find(x=>x.id===p?.right);a.append(make('p','cc-entry','C'+c.number+' · '+c.label+(destination?' — Bay '+destination.number:run.holding===c.id?' — lifted':' — awaiting delivery')));}
    for(const x of yard.bays){const button=make('button','cc-entry','Bay '+x.number+' · '+x.label);button.type='button';button.setAttribute('aria-pressed',String(target===x.id));button.addEventListener('click',()=>{target=target===x.id?null:x.id;manifest();paint();const choices=body.querySelectorAll('button');choices[x.number-1]?.focus();});b.append(button);}
    groups.append(a,b);body.append(groups);
  }
  function map(){
    body.replaceChildren(make('p','cc-help','P = crane · F = forklift · B = bay · C = cargo · # = obstacle. The crossing lane is between cargo and bays.'));
    const lines=[];
    for(let y=0;y<yard.height;y++){let row=[];for(let x=0;x<yard.width;x++){
      const p={x,y};row.push(sameCell(p,{x:Math.round(run.crane.x),y:Math.round(run.crane.y)})?'P':y===yard.lane&&x===Math.round(run.forkX)?'F':yard.blocks.some(b=>sameCell(b,p))?'#':yard.cargo.some(c=>sameCell(run.positions.get(c.id),p))?'C':yard.bays.some(b=>sameCell(b,p))?'B':y===yard.lane?'=':'.');
    }lines.push(row.join(' '));}
    body.append(make('pre','cc-map',lines.join('\n')));
    body.append(make('p','cc-help','Hold arrows/WASD for smooth movement. On touchscreens, hold a direction while pressing Grab/Release or hold Brake with a second finger. Space grabs or releases, B brakes, I opens Manifest, M opens Map, R resets, Enter submits when all cargo is delivered. Exit returns to Study Standard.'));
  }
  function open(mode){if(run.submitted||dialog.open)return;stopHold();lastFocus=document.activeElement;dialog.querySelector('h2').textContent=mode==='map'?'Yard map':'Cargo manifest';if(mode==='map')map();else manifest();dialog.showModal();}
  function close(){if(dialog.open)dialog.close();}
  dialog.addEventListener('close',()=>{if(lastFocus?.isConnected)lastFocus.focus();paint();});
  for(const [name,fn] of [['manifest',()=>open('manifest')],['map',()=>open('map')],['close',close],['resume',close],['reset',reset],['exit',()=>{stopHold();session.exit().catch(error=>announce(error.message));}],['submit',finish]])$('[data-ui="'+name+'"]').addEventListener('click',fn);
  // Each touch owns its own movement or action. Physical presses fire immediately;
  // native keyboard/assistive clicks still activate once, without a duplicate tap.
  function releasePointer(e){pointers.delete(e.pointerId);actionPointers.delete(e.pointerId);brakePointers.delete(e.pointerId);}
  function bindAction(button,activate,holdBrake=false){
    let mirrorPress=false;
    button.addEventListener('pointerdown',e=>{
      if(!playable()||button.disabled||(e.button!=null&&e.button!==0)||actionPointers.has(e.pointerId))return;
      e.preventDefault();mirrorPress=true;actionPointers.set(e.pointerId,button);
      if(holdBrake)brakePointers.add(e.pointerId);
      try{button.setPointerCapture(e.pointerId);}catch{}
      activate();
    });
    const release=e=>{if(actionPointers.get(e.pointerId)===button){actionPointers.delete(e.pointerId);brakePointers.delete(e.pointerId);}};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,release);
    button.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')mirrorPress=false;});
    button.addEventListener('click',e=>{
      // The trusted DOM mirror supplies no detail; consume the matching click.
      if(e.detail==null&&mirrorPress){mirrorPress=false;return;}
      mirrorPress=false;
      if((e.detail==null||e.detail===0)&&!e.pointerType&&playable()&&!button.disabled)activate();
    });
  }
  bindAction(grab,act);
  bindAction($('[data-ui="brake"]'),()=>brakeCrane(run),true);
  root.querySelectorAll('[data-move]').forEach(button=>{
    const vector=button.dataset.move.split(',').map(Number);
    button.addEventListener('pointerdown',e=>{if(!playable()||(e.button!=null&&e.button!==0))return;e.preventDefault();pointers.set(e.pointerId,vector);try{button.setPointerCapture(e.pointerId);}catch{}});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>pointers.delete(e.pointerId));
    button.addEventListener('click',e=>{if(e.detail===0)nudge(...vector);});
  });
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,releasePointer);
  const keys={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
  const key=e=>e.key.length===1?e.key.toLowerCase():e.key;
  function keydown(e){if(!playable()||e.ctrlKey||e.metaKey||e.altKey)return;const k=key(e);if(keys[k]){e.preventDefault();heldKeys.add(k);return;}if(e.repeat)return;if(k==='i'){e.preventDefault();open('manifest');}else if(k==='m'){e.preventDefault();open('map');}else if(k==='r'){e.preventDefault();reset();}else if(k==='b'){e.preventDefault();stopHold();}else if((k===' '||k==='Enter')&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();k===' '?act():finish();}}
  function keyup(e){heldKeys.delete(key(e));}
  window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
  window.addEventListener('blur',stopHold);window.addEventListener('pagehide',stopHold);document.addEventListener('visibilitychange',stopHold);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  if(observer)observer.observe(field);else window.addEventListener('resize',fit);
  function animate(now){
    if(!root.isConnected){stopHold();observer?.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',stopHold);window.removeEventListener('pagehide',stopHold);for(const type of ['pointerup','pointercancel'])window.removeEventListener(type,releasePointer);document.removeEventListener('visibilitychange',stopHold);return;}
    const dt=lastTime===null?0:Math.min(.05,(now-lastTime)/1000);lastTime=now;
    if(playable()){
      let horizontal=0,vertical=0;
      for(const k of heldKeys){horizontal+=keys[k][0];vertical+=keys[k][1];}
      for(const direction of pointers.values()){horizontal+=direction[0];vertical+=direction[1];}
      const dx=Math.sign(horizontal),dy=Math.sign(vertical);
      const msg=brakePointers.size?(brakeCrane(run),null):advanceCrane(run,dx,dy,dt);
      if(msg){stopHold();announce(msg);}if(tickTraffic(run,dt)){stopHold();announce('Forklift crossing! Cargo returned to its pickup point.');}
      paint(true);
    }
    if(!run.submitted)requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
  announce('Open Manifest for all terms and bays. Move over cargo to grab it.');fit();
}

start().catch(error=>{const status=document.querySelector('.cc-status');if(status)status.textContent=error.message;});
