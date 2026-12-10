const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function createHud(root){
 const strip=root.querySelector('[data-selected-strip]'),select=root.querySelector('[data-ui="select"]'),review=root.querySelector('[data-ui="review"]'),status=root.querySelector('.ca-status');
 let prior=null;
 function render(state){
  const revision=state.crystals.revision();
  if(revision!==prior){
   prior=revision;const selected=state.crystals.selected();strip.replaceChildren();
   if(!selected.length){const icon=node('span','◇');icon.className='ca-empty';strip.append(icon);}
   else for(const c of selected){const letter=node('span',c.letter);letter.className='ca-letter';strip.append(letter);}
  }
  const kind=state.crystals.interaction(state.player),active=state.active();
  select.disabled=!active||!kind;review.disabled=!active||!state.crystals.snapshot().length;
  select.setAttribute('aria-label',kind==='deposit'?'Select carried crystal':kind==='pickup'?'Collect nearby crystal':kind==='manage'?'Manage selected crystals':'Select');
 }
 return {render,announce(message){if(status.textContent!==message)status.textContent=message;}};
}
