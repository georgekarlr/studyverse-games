import './styles.css';
import { makeYard, newRun, sameCell, currentPairs, stepCrane, tickForklift, cargoAction, shipment } from './yard.js';

export function renderGame(ctx) {
  const {container,item,submit}=ctx;
  container.replaceChildren();
  const root=document.createElement('main');
  root.className='cc-game'; root.setAttribute('aria-label','Cargo Crane');
  container.appendChild(root);
  if(item?.item_type!=='matching'){
    root.textContent='Cargo Crane supports Matching study items.';return;
  }
  let yard;
  try{yard=makeYard(item.content);}catch(error){root.textContent=error.message;return;}
  let run=newRun(yard),target=null,tile=64,hold=null,activePointer=null,lastFocus=null;
  root.innerHTML='<section class="cc-field" aria-label="Cargo yard"><div class="cc-world"></div></section><header class="cc-hud"><div><h1>CARGO CRANE</h1><p class="cc-progress"></p></div><div class="cc-menu"><button type="button" data-ui="manifest">Manifest</button><button type="button" data-ui="map">Map</button></div></header><p class="cc-status" role="status" aria-live="polite"></p><section class="cc-controls" aria-label="Game controls"><div class="cc-dpad"><button type="button" data-move="0,-1" aria-label="Move up">↑</button><div><button type="button" data-move="-1,0" aria-label="Move left">←</button><button type="button" data-move="0,1" aria-label="Move down">↓</button><button type="button" data-move="1,0" aria-label="Move right">→</button></div></div><div class="cc-actions"><button type="button" data-ui="grab" class="cc-primary">Grab cargo</button><div><button type="button" data-ui="reset">Reset</button><button type="button" data-ui="submit" class="cc-primary" disabled>Submit</button></div></div></section><dialog class="cc-dialog" aria-label="Cargo yard information"><header><h2></h2><button type="button" data-ui="close">Close</button></header><div class="cc-dialog-body"></div><button type="button" class="cc-resume" data-ui="resume">Resume operation</button></dialog>';
  const $=selector=>root.querySelector(selector);
  const field=$('.cc-field'),world=$('.cc-world'),dialog=$('.cc-dialog'),body=$('.cc-dialog-body');
  const progress=$('.cc-progress'),status=$('.cc-status'),grab=$('[data-ui="grab"]'),send=$('[data-ui="submit"]');
  const nodes=new Map(),bayNodes=new Map();
  const make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const place=(node,p)=>{node.style.left=(p.x*tile)+'px';node.style.top=(p.y*tile)+'px';node.style.width=tile+'px';node.style.height=tile+'px';};
  const lane=make('div','cc-lane');world.append(lane);
  const blocks=yard.blocks.map(p=>{const n=make('div','cc-block','▧');world.append(n);return [n,p];});
  for(const b of yard.bays){
    const n=make('div','cc-bay');n.append(make('b','cc-number','BAY '+b.number),make('span','cc-label',b.label));world.append(n);bayNodes.set(b.id,n);
  }
  for(const c of yard.cargo){
    const n=make('div','cc-cargo');n.append(make('b','cc-number','C'+c.number),make('span','cc-label',c.label));world.append(n);nodes.set(c.id,n);
  }
  const forklift=make('div','cc-forklift','▰'),crane=make('div','cc-crane');
  crane.append(make('div','cc-beam'),make('div','cc-hook','+'));world.append(forklift,crane);
  function announce(message){if(message)status.textContent=message;}
  function paint(){
    world.style.width=yard.width*tile+'px';world.style.height=yard.height*tile+'px';
    world.style.backgroundSize=tile+'px '+tile+'px';
    lane.style.top=yard.lane*tile+'px';lane.style.height=tile+'px';
    for(const [n,p] of blocks)place(n,p);
    for(const b of yard.bays){const n=bayNodes.get(b.id);place(n,b);n.classList.toggle('cc-target',b.id===target);}
    for(const c of yard.cargo){const n=nodes.get(c.id);place(n,run.positions.get(c.id));n.classList.toggle('cc-lifted',run.holding===c.id);}
    place(forklift,{x:run.forkX,y:yard.lane});place(crane,run.crane);
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const axis=(viewport,extent,coordinate)=>extent<=viewport?(viewport-extent)/2:clamp(viewport/2-(coordinate+.5)*tile,viewport-extent,0);
    world.style.transform='translate('+axis(field.clientWidth,yard.width*tile,run.crane.x)+'px,'+axis(field.clientHeight,yard.height*tile,run.crane.y)+'px)';
    const pairs=currentPairs(run);
    for(const b of yard.bays)bayNodes.get(b.id).classList.toggle('cc-occupied',pairs.some(p=>p.right===b.id));
    progress.textContent='Delivered '+pairs.length+'/'+yard.cargo.length+' · Moves '+run.moves;
    grab.textContent=run.holding===null?'Grab cargo':'Release cargo';
    grab.disabled=run.submitted;send.disabled=run.submitted||run.holding!==null||pairs.length!==yard.cargo.length;
    root.querySelectorAll('[data-move],[data-ui="reset"]').forEach(n=>n.disabled=run.submitted);
  }
  function fit(){tile=Math.max(52,Math.min(84,Math.floor(Math.min(field.clientWidth||320,field.clientHeight||480)/5)));paint();}
  function playable(){return !run.submitted&&!dialog.open&&!document.hidden;}
  function move(dx,dy){if(!playable())return;const msg=stepCrane(run,dx,dy);if(msg)announce(msg);paint();}
  function act(){if(!playable())return;announce(cargoAction(run));paint();}
  function reset(){if(!playable())return;stopHold();run=newRun(yard);target=null;announce('Yard reset. Deliver every cargo.');paint();}
  function finish(){if(!playable())return;const answer=shipment(run);if(!answer)return;stopHold();announce('Shipment submitted for StudyVerse checking.');paint();submit(answer);}
  function stopHold(){if(hold!==null)clearInterval(hold);hold=null;activePointer=null;}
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
      const p={x,y};row.push(sameCell(p,run.crane)?'P':y===yard.lane&&x===run.forkX?'F':yard.blocks.some(b=>sameCell(b,p))?'#':yard.cargo.some(c=>sameCell(run.positions.get(c.id),p))?'C':yard.bays.some(b=>sameCell(b,p))?'B':y===yard.lane?'=':'.');
    }lines.push(row.join(' '));}
    body.append(make('pre','cc-map',lines.join('\n')));
    body.append(make('p','cc-help','Move with arrows/WASD. Space grabs or releases. I opens Manifest, M opens Map, R resets, Enter submits when all cargo is delivered. Use the StudyVerse session menu to exit.'));
  }
  function open(mode){if(run.submitted||dialog.open)return;stopHold();lastFocus=document.activeElement;dialog.querySelector('h2').textContent=mode==='map'?'Yard map':'Cargo manifest';if(mode==='map')map();else manifest();dialog.showModal();}
  function close(){if(dialog.open)dialog.close();}
  dialog.addEventListener('close',()=>{if(lastFocus?.isConnected)lastFocus.focus();paint();});
  for(const [name,fn] of [['manifest',()=>open('manifest')],['map',()=>open('map')],['close',close],['resume',close],['grab',act],['reset',reset],['submit',finish]])$('[data-ui="'+name+'"]').addEventListener('click',fn);
  root.querySelectorAll('[data-move]').forEach(button=>{
    const [dx,dy]=button.dataset.move.split(',').map(Number);
    button.addEventListener('pointerdown',e=>{if(!playable()||e.button!==0)return;e.preventDefault();stopHold();activePointer=e.pointerId;button.setPointerCapture(e.pointerId);move(dx,dy);hold=setInterval(()=>move(dx,dy),120);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(activePointer===e.pointerId)stopHold();});
    button.addEventListener('click',e=>{if(e.detail===0)move(dx,dy);});
  });
  const keys={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
  function keydown(e){if(!playable()||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(keys[k]){e.preventDefault();move(...keys[k]);return;}if(e.repeat)return;if(k==='i'){e.preventDefault();open('manifest');}else if(k==='m'){e.preventDefault();open('map');}else if(k==='r'){e.preventDefault();reset();}else if((k===' '||k==='Enter')&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();k===' '?act():finish();}}
  window.addEventListener('keydown',keydown);
  window.addEventListener('blur',stopHold);document.addEventListener('visibilitychange',stopHold);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  if(observer)observer.observe(field);else window.addEventListener('resize',fit);
  const traffic=setInterval(()=>{
    if(!root.isConnected){clearInterval(traffic);stopHold();observer?.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('keydown',keydown);window.removeEventListener('blur',stopHold);document.removeEventListener('visibilitychange',stopHold);return;}
    if(!playable())return;if(tickForklift(run))announce('Forklift crossing! Cargo returned to its pickup point.');paint();
  },720);
  announce('Open Manifest for all terms and bays. Move over cargo to grab it.');fit();
}
