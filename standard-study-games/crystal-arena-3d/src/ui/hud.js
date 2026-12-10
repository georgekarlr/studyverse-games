import {MOBILITY} from '../gameplay/player-mobility.js';
import {GOLEM_RULES} from '../gameplay/golem-movement.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function createHud(root){
 const strip=root.querySelector('[data-selected-strip]'),select=root.querySelector('[data-ui="select"]'),review=root.querySelector('[data-ui="review"]'),status=root.querySelector('.ca-status');
 const skills=Object.fromEntries(['dash','blink'].map(k=>[k,root.querySelector('[data-ui="'+k+'"]')]));
 const attack=root.querySelector('[data-ui="attack"]'),attackMeter=attack.querySelector('[data-cooldown]');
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
  select.disabled=!active||!['deposit','manage'].includes(kind);review.disabled=!active||!state.crystals.snapshot().length;
  const timers=state.cooldowns();for(const k of Object.keys(skills)){const b=skills[k],left=timers[k],label=left>0?String(Math.ceil(left)):'',ratio=Math.round(100*left/MOBILITY[k].cooldown);b.disabled=!state.skillReady(k);if(cooldownCache[k]!==label+'|'+ratio){cooldownCache[k]=label+'|'+ratio;b.style.setProperty('--ca-cooldown',ratio+'%');b.querySelector('[data-cooldown]').textContent=label;b.setAttribute('aria-label',k==='dash'?'Dash'+(label?', '+label+' seconds remaining':' ready'):'Blink'+(label?', '+label+' seconds remaining':' ready'));}}
  select.dataset.action=kind||'none';
  const aimed=state.crystals.attackTarget(state.player),left=state.crystals.attackRemaining(),carry=state.crystals.carried();
  attack.disabled=!active||!!carry||left>0;attack.dataset.ready=String(active&&!!aimed&&left<=0);attack.style.setProperty('--ca-cooldown',Math.round(100*left/GOLEM_RULES.cooldown)+'%');attackMeter.textContent=left>0?'…':'';attack.setAttribute('aria-label',aimed?'Attack golem '+aimed.letter+', '+aimed.hitsLeft+' hits remaining':'Attack nearby golem');
  const message=kind==='deposit'?'Deposit '+target.letter:kind==='carry'?'Carry '+target.letter+' to CORE':aimed?'Attack '+aimed.letter+' · '+aimed.hitsLeft+'/5 remaining':kind==='manage'?'Manage crystals':'Move closer to a golem';
  if(priorPrompt!==message){priorPrompt=message;prompt.textContent=message;select.setAttribute('aria-label',kind==='deposit'?message:'Select deposited crystals');}prompt.hidden=!active;
 }
 return {render,announce(message){if(status.textContent!==message)status.textContent=message;}};
}
