// Modal UI owns focus and pauses the authoritative simulation via callbacks.
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn,disabled=false){const b=el('button',text);b.type='button';b.disabled=disabled;b.addEventListener('click',fn);return b;}
export function createDialogs(root,{onOpen,onClose,onExit,signal}){
 const overlay=root.querySelector('[data-overlay]'),panel=overlay.querySelector('.ca-dialog'),heading=panel.querySelector('h2'),body=panel.querySelector('[data-dialog-body]'),footer=panel.querySelector('[data-dialog-footer]'),closeButton=panel.querySelector('[data-ui="close"]');
 let kind=null,priorFocus=null,locked=false;const background=[...root.children].filter(n=>n!==overlay);
 function open(name,title){const wasOpen=!!kind;if(!wasOpen)priorFocus=document.activeElement;kind=name;if(!wasOpen)onOpen();locked=false;closeButton.disabled=false;heading.textContent=title;body.replaceChildren();footer.replaceChildren();overlay.hidden=false;for(const n of background)n.inert=true;panel.focus();}
 function close(){if(!kind||locked)return;overlay.hidden=true;for(const n of background)n.inert=false;kind=null;onClose();if(priorFocus?.isConnected&&!priorFocus.disabled)priorFocus.focus({preventScroll:true});priorFocus=null;}
 function done(label='Resume'){footer.append(button(label,close));}
 function question(item,state){
  open('question','Question');body.append(el('p',item.question,'ca-question'));
  if(item.hint)body.append(el('p',item.hint,'ca-hint'));
  for(const o of item.options){const row=el('div',undefined,'ca-option');row.append(el('strong',o.letter),el('span',o.text));body.append(row);}done();
 }
 function collection(state){
  open('collection','Selected crystals');const selected=state.crystals.selected();
  if(!selected.length)body.append(el('p','No crystals deposited.'));
  for(const c of selected){const row=el('div',undefined,'ca-option');row.append(el('strong',c.letter),el('span',c.text),button('Withdraw',()=>{if(state.crystals.withdraw(c.id,state.player))close();},!state.crystals.atCore(state.player)||!!state.crystals.carried()||state.phase()!=='playing'));body.append(row);}
  const held=state.crystals.carried();if(held)body.append(el('p','Carrying '+held.letter+' · Use Select away from the core to place it down.','ca-hint'));
  body.append(el('p','Stand near the core with empty hands to withdraw a crystal.','ca-hint'));done();
 }
 function review(state,onConfirm){
  open('review','Review & Confirm');
  for(const c of state.crystals.selected()){const row=el('div',undefined,'ca-option');row.append(el('strong',c.letter),el('span',c.text));body.append(row);}
  const held=state.crystals.carried();if(held)body.append(el('p','Crystal '+held.letter+' is still being carried and is not included. Return to the core to select it.','ca-hint'));
  body.append(el('p','Confirm to send only these deposited answers to StudyVerse.','ca-hint'));
  footer.append(button('Continue playing',close),button('Confirm',()=>{locked=true;closeButton.disabled=true;for(const b of footer.querySelectorAll('button'))b.disabled=true;void onConfirm();},!state.crystals.snapshot().length));
 }
 function settings(hosted,camera,onCamera,audio){open('settings','Settings');body.append(el('p','Move with WASD, arrow keys or the joystick. Shift: Dash. 1 or E: Blink. F: Select (collect, deposit or place down). I: Question.'),el('p','Dodge the magical waves and fireballs. Impacts drop a carried crystal; deposited answers remain safe from these hazards. Dash and Blink briefly protect you. The Wraith appears for eight seconds, disappears for eight, and can relocate loose or selected crystals. Recover stolen letters before confirming. Native WebGL 2 is required.','ca-hint'));const current=camera.view();const mode=el('select');for(const [id,text] of [['follow','Follow player'],['wide','Wide arena'],['overhead','Overhead']]){const o=el('option',text);o.value=id;mode.append(o);}mode.value=current.mode;mode.addEventListener('change',()=>onCamera({mode:mode.value}));const modeLabel=el('label','Camera view','ca-setting');modeLabel.append(mode);const zoom=el('input');zoom.type='range';zoom.min='80';zoom.max='140';zoom.step='5';zoom.value=String(current.zoom);const zoomLabel=el('label','Camera distance','ca-setting');zoomLabel.append(zoom);zoom.addEventListener('input',()=>onCamera({zoom:Number(zoom.value)}));const reduce=el('input');reduce.type='checkbox';reduce.checked=current.reduced;reduce.addEventListener('change',()=>onCamera({reduced:reduce.checked}));const reduceLabel=el('label','Reduced motion','ca-setting ca-toggle');reduceLabel.append(reduce);body.append(modeLabel,zoomLabel,reduceLabel);const sound=audio.view(),toggle=el('input');toggle.type='checkbox';toggle.checked=sound.enabled;toggle.addEventListener('change',()=>audio.set({enabled:toggle.checked}));const soundLabel=el('label','Sound effects','ca-setting ca-toggle');soundLabel.append(toggle);const volume=el('input');volume.type='range';volume.min='0';volume.max='100';volume.step='5';volume.value=String(Math.round(sound.volume*100));volume.addEventListener('input',()=>audio.set({volume:Number(volume.value)/100}));const volumeLabel=el('label','Sound volume','ca-setting');volumeLabel.append(volume);body.append(soundLabel,volumeLabel);if(!sound.available)body.append(el('p','Sound effects are unavailable on this device.','ca-hint'));if(hosted)footer.append(button('Exit to Study Standard',()=>void onExit()));done();}
 function result(message){locked=false;open('result','Round status');body.append(el('p',message));done('Close');}
 closeButton.addEventListener('click',close,{signal});
 panel.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();close();return;}
  if(e.key==='Tab'){const focusable=[...panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')];if(!focusable.length){e.preventDefault();return;}const first=focusable[0],last=focusable[focusable.length-1],active=document.activeElement;if(e.shiftKey&&(active===first||active===panel)){e.preventDefault();last.focus();}else if(!e.shiftKey&&active===last){e.preventDefault();first.focus();}}
 },{signal});
 return {question,collection,review,settings,result,close,isOpen:()=>!!kind};
}
