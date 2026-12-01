// Presentation helpers: codes are independent of academic labels and original IDs.
import {sameCell,currentPairs,withinBay} from './yard.js';
export const cargoCode=entry=>'C'+entry.number;
export const bayCode=entry=>'Bay'+entry.number;
export function cameraTile(width,height,yard){
  return Math.max(56,Math.min(100,Math.floor(Math.max(width/yard.width,height/yard.height))));
}
export function yardState(run,target){
  const {yard,crane,holding}=run,pairs=currentPairs(run);
  const held=yard.cargo.find(c=>c.id===holding);
  const nearby=holding===null?yard.cargo.find(c=>withinBay(run.positions.get(c.id),crane)):null;
  const bay=yard.bays.find(b=>withinBay(b,crane));
  const home=held&&withinBay(held,crane);
  const occupied=!!bay&&pairs.some(p=>p.right===bay.id);
  const ready=holding===null?!!nearby:!!((bay&&!occupied)||home);
  const tracked=yard.bays.find(b=>b.id===target);
  const zone=crane.y<yard.lane-.5?'DELIVERY YARD':crane.y>yard.lane+.5?'PICKUP YARD':'TRAFFIC LANE';
  return {pairs,held,nearby,bay,home,occupied,ready,tracked,zone};
}
export function makeElement(tag,cls,text){
  const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;
}
export function renderManifest(body,item,run,target,onTrack){
  const make=makeElement,{yard}=run,{pairs,held}=yardState(run,target);
  body.replaceChildren();
  body.append(make('p','cc-help','Match each cargo code to a bay using the full terms below. Select a bay to track it in the yard. Tracking is not an answer check.'));
  if(item.content.hint)body.append(make('p','cc-hint','Hint: '+item.content.hint));
  const groups=make('div','cc-lists'),a=make('section','cc-list'),b=make('section','cc-list');
  a.append(make('h3','','Cargo'),make('p','cc-list-note','Pickup terms'));b.append(make('h3','','Delivery bays'),make('p','cc-list-note','Destination terms'));
  for(const c of yard.cargo){
    const pair=pairs.find(p=>p.left===c.id),destination=yard.bays.find(x=>x.id===pair?.right);
    const entry=make('div','cc-entry'),code=make('strong','cc-code cc-cargo-code',cargoCode(c)),detail=make('div','cc-entry-detail');
    detail.append(make('span','cc-entry-label',c.label),make('small','cc-entry-state',destination?'Placed in '+bayCode(destination):held?.id===c.id?'On hook':'Awaiting pickup'));entry.append(code,detail);a.append(entry);
  }
  for(const bay of yard.bays){
    const pair=pairs.find(p=>p.right===bay.id),placed=yard.cargo.find(c=>c.id===pair?.left);
    const entry=make('button','cc-entry cc-bay-entry'),code=make('strong','cc-code cc-bay-code',bayCode(bay)),detail=make('div','cc-entry-detail');
    entry.type='button';entry.setAttribute('aria-pressed',String(target===bay.id));detail.append(make('span','cc-entry-label',bay.label),make('small','cc-entry-state',(target===bay.id?'Tracking · ':'')+(placed?'Contains '+cargoCode(placed):'Empty bay')));entry.append(code,detail);
    entry.addEventListener('click',()=>onTrack(bay));b.append(entry);
  }
  groups.append(a,b);body.append(groups);
}
export function renderMap(body,run,target){
  const make=makeElement,{yard}=run,{pairs}=yardState(run,target);
  body.replaceChildren(make('p','cc-help','Overview of pickup positions, delivery bays and the forklift crossing. Gold identifies the crane and tracked bay; teal identifies occupied bays, not correct answers.'));
  const scroll=make('div','cc-map-scroll'),grid=make('div','cc-map-grid');
  grid.style.gridTemplateColumns='repeat('+yard.width+', minmax(24px, 1fr))';grid.style.minWidth=yard.width*24+'px';
  const crane={x:Math.round(run.crane.x),y:Math.round(run.crane.y)};
  for(let y=0;y<yard.height;y++)for(let x=0;x<yard.width;x++){
    const p={x,y},bay=yard.bays.find(b=>sameCell(b,p)),cargo=yard.cargo.find(c=>c.id!==run.holding&&sameCell(run.positions.get(c.id),p));
    const cell=make('div','cc-map-cell');if(y===yard.lane)cell.classList.add('cc-map-lane');
    if(yard.blocks.some(b=>sameCell(b,p)))cell.classList.add('cc-map-block');
    if(bay){cell.classList.add('cc-map-bay');if(pairs.some(pair=>pair.right===bay.id))cell.classList.add('cc-map-occupied');if(bay.id===target)cell.classList.add('cc-map-target');cell.append(make('span','',bayCode(bay)));}
    if(cargo){cell.classList.add('cc-map-cargo');cell.append(make('span','',cargoCode(cargo)));}
    if(y===yard.lane&&x===Math.round(run.forkX))cell.append(make('span','cc-map-vehicle','F'));
    if(sameCell(p,crane))cell.append(make('span','cc-map-player','P'));
    grid.append(cell);
  }
  scroll.append(grid);body.append(scroll,make('p','cc-help','P = crane · F = forklift · C = cargo · Bay = destination. Hold arrows/WASD to move, Space to grab/release, B to brake, I for Manifest, M for Map, R to reset, Enter to submit.'));
}
