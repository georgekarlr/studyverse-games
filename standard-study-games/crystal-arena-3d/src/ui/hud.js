import {MOBILITY} from '../gameplay/player-mobility.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function createHud(root){
 const strip=root.querySelector('[data-selected-strip]'),select=root.querySelector('[data-ui="select"]'),review=root.querySelector('[data-ui="review"]'),status=root.querySelector('.ca-status');
 const skills=Object.fromEntries(['dash','blink'].map(k=>[k,root.querySelector('[data-ui="'+k+'"]')]));
 const prompt=root.querySelector('[data-interaction]'),wave=root.querySelector('[data-wave-status]'),waveMeter=root.querySelector('[data-wave-meter]');const enemy=root.querySelector('[data-enemy-status]'),enemyMeter=root.querySelector('[data-enemy-meter]');let lastWave='',lastEnemy='';let prior=null,priorSelection=null,priorPrompt='';const selectedButton=root.querySelector('[data-ui="collection"]');const cooldownCache={};
 function render(state){
  const hazard=state.hazardStatus(),waveText=hazard.phase==='active'?'Active':hazard.phase==='warning'?'Warning':Math.ceil(hazard.remaining)+'s';const waveKey=hazard.phase+'|'+waveText+'|'+Math.round(hazard.progress*100);if(lastWave!==waveKey){lastWave=waveKey;wave.textContent=waveText;wave.dataset.phase=hazard.phase;waveMeter.style.width=Math.round(hazard.progress*100)+'%';waveMeter.dataset.phase=hazard.phase;}
  const wraith=state.enemyStatus(),seconds=Math.ceil(wraith.remaining),enemyText=(wraith.active?'Active ':'Hidden ')+seconds+'s',enemyKey=enemyText+'|'+Math.round(wraith.progress*100);if(lastEnemy!==enemyKey){lastEnemy=enemyKey;enemy.textContent=enemyText;enemy.dataset.phase=wraith.active?'active':'hidden';enemyMeter.style.width=Math.round(wraith.progress*100)+'%';enemyMeter.dataset.phase=enemy.dataset.phase;}
  const revision=state.crystals.revision();
  if(revision!==prior){
   prior=revision;const selected=state.crystals.selected(),key=JSON.stringify(selected.map(c=>c.id));
   if(key!==priorSelection){priorSelection=key;const oldScroll=strip.scrollLeft;strip.replaceChildren();
    if(!selected.length){const icon=node('span','◇');icon.className='ca-empty';strip.append(icon);}
    else for(const c of selected){const letter=node('span',c.letter);letter.className='ca-letter';strip.append(letter);}
    strip.scrollLeft=oldScroll;selectedButton.setAttribute('aria-label',selected.length?'Selected crystals: '+selected.map(c=>c.letter).join(', '):'Selected crystals: none');
   }
  }
  const target=state.crystals.target(state.player),kind=target?.kind,active=state.active();
  select.disabled=!active;review.disabled=!active||!state.crystals.snapshot().length;
  const timers=state.cooldowns();for(const k of Object.keys(skills)){const b=skills[k],left=timers[k],label=left>0?String(Math.ceil(left)):'',ratio=Math.round(100*left/MOBILITY[k].cooldown);b.disabled=!state.skillReady(k);if(cooldownCache[k]!==label+'|'+ratio){cooldownCache[k]=label+'|'+ratio;b.style.setProperty('--ca-cooldown',ratio+'%');b.querySelector('[data-cooldown]').textContent=label;b.setAttribute('aria-label',k==='dash'?'Dash'+(label?', '+label+' seconds remaining':' ready'):'Blink'+(label?', '+label+' seconds remaining':' ready'));}}
  select.dataset.action=kind||'none';
  const message=kind==='pickup'?'Collect '+target.letter:kind==='deposit'?'Deposit '+target.letter:kind==='drop'?'Drop '+target.letter:kind==='manage'?'Manage crystals':'Move closer to a crystal';
  if(priorPrompt!==message){priorPrompt=message;prompt.textContent=message;select.setAttribute('aria-label',message||'Select');}prompt.hidden=!active;
 }
 return {render,announce(message){if(status.textContent!==message)status.textContent=message;}};
}
