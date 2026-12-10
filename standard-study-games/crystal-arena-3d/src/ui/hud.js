import {MOBILITY} from '../gameplay/player-mobility.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function createHud(root){
 const strip=root.querySelector('[data-selected-strip]'),select=root.querySelector('[data-ui="select"]'),review=root.querySelector('[data-ui="review"]'),status=root.querySelector('.ca-status');
 const skills=Object.fromEntries(['dash','blink'].map(k=>[k,root.querySelector('[data-ui="'+k+'"]')]));
 const prompt=root.querySelector('[data-interaction]');let prior=null,priorPrompt='';const cooldownCache={};
 function render(state){
  const revision=state.crystals.revision();
  if(revision!==prior){
   prior=revision;const selected=state.crystals.selected();strip.replaceChildren();
   if(!selected.length){const icon=node('span','◇');icon.className='ca-empty';strip.append(icon);}
   else for(const c of selected){const letter=node('span',c.letter);letter.className='ca-letter';strip.append(letter);}
  }
  const target=state.crystals.target(state.player),kind=target?.kind,active=state.active();
  select.disabled=!active||!kind;review.disabled=!active||!state.crystals.snapshot().length;
  const timers=state.cooldowns();for(const k of Object.keys(skills)){const b=skills[k],left=timers[k],label=left>0?String(Math.ceil(left)):'',ratio=Math.round(100*left/MOBILITY[k].cooldown);b.disabled=!state.skillReady(k);if(cooldownCache[k]!==label+'|'+ratio){cooldownCache[k]=label+'|'+ratio;b.style.setProperty('--ca-cooldown',ratio+'%');b.querySelector('[data-cooldown]').textContent=label;b.setAttribute('aria-label',k==='dash'?'Dash'+(label?', '+label+' seconds remaining':' ready'):'Blink'+(label?', '+label+' seconds remaining':' ready'));}}
  const message=kind==='pickup'?'Collect '+target.letter:kind==='deposit'?'Deposit '+target.letter:kind==='drop'?'Drop '+target.letter:kind==='manage'?'Manage crystals':'';
  if(priorPrompt!==message){priorPrompt=message;prompt.textContent=message;select.setAttribute('aria-label',message||'Select');}prompt.hidden=!active||!message;
 }
 return {render,announce(message){if(status.textContent!==message)status.textContent=message;}};
}
