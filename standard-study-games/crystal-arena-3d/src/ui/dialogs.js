// Accessible paused dialogs; settings sections share small composable controls.
import {QUALITY_NAMES} from '../rendering/graphics-quality.js';
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn,disabled=false){const b=el('button',text);b.type='button';b.disabled=disabled;b.addEventListener('click',fn);return b;}
function section(title){const s=el('section',undefined,'ca-setting-section');s.append(el('h3',title));return s;}
function choice(label,options,current,onChange){const l=el('label',label,'ca-setting'),s=el('select');for(const [id,text] of options){const o=el('option',text);o.value=id;s.append(o);}s.value=current;s.addEventListener('change',()=>onChange(s.value));l.append(s);return l;}
function range(label,min,max,step,current,onChange){const l=el('label',undefined,'ca-setting'),head=el('span',undefined,'ca-setting-head'),value=el('output',current+'%'),r=el('input');head.append(el('span',label),value);r.type='range';r.min=min;r.max=max;r.step=step;r.value=current;r.setAttribute('aria-label',label);r.addEventListener('input',()=>{value.textContent=r.value+'%';onChange(Number(r.value));});l.append(head,r);return l;}
function toggle(label,current,onChange){const l=el('label',label,'ca-setting ca-toggle'),i=el('input');i.type='checkbox';i.checked=current;i.addEventListener('change',()=>onChange(i.checked));l.append(i);return l;}
function answerRow(c){const row=el('div',undefined,'ca-option');row.append(el('strong',c.letter),el('span',c.text));return row;}
export function createDialogs(root,{onOpen,onClose,onExit,signal}){
 const overlay=root.querySelector('[data-overlay]'),panel=overlay.querySelector('.ca-dialog'),heading=panel.querySelector('h2'),body=panel.querySelector('[data-dialog-body]'),footer=panel.querySelector('[data-dialog-footer]'),closeButton=panel.querySelector('[data-ui="close"]');
 let kind=null,priorFocus=null,locked=false;const background=[...root.children].filter(n=>n!==overlay);
 function open(name,title){const wasOpen=!!kind;if(!wasOpen)priorFocus=document.activeElement;kind=name;if(!wasOpen)onOpen();locked=false;closeButton.disabled=false;heading.textContent=title;panel.dataset.kind=name;panel.removeAttribute('aria-busy');body.replaceChildren();footer.replaceChildren();overlay.hidden=false;for(const n of background)n.inert=true;body.scrollTop=0;panel.focus({preventScroll:true});}
 function close(){if(!kind||locked)return;overlay.hidden=true;for(const n of background)n.inert=false;kind=null;onClose();const focus=priorFocus?.isConnected&&!priorFocus.disabled&&root.contains(priorFocus)?priorFocus:root.querySelector('.ca-world');focus?.focus({preventScroll:true});priorFocus=null;}
 function done(label='Resume'){footer.append(button(label,close));}
 function question(item,state,initial=false){
  open('question','Question');body.append(el('p',item.question,'ca-question'));
  body.append(el('p','Approach the lettered golem you want. Use Attack five times to collect its crystal automatically if your hands are empty. While carrying, you can prepare other golems. Carry it to CORE and press Select to deposit.','ca-hint'));
  if(item.hint)body.append(el('p',item.hint,'ca-hint'));
  const selected=new Set(state.crystals.snapshot());
  for(const o of item.options){const row=answerRow(o);if(selected.has(o.id)){const mark=el('small','In core','ca-choice-state');row.append(mark);}body.append(row);}done(initial?'Enter arena':'Resume');
 }
 function collection(state){
  open('collection','Selected crystals');const selected=state.crystals.selected();
  if(!selected.length)body.append(el('p','No crystals deposited.'));
  for(const c of selected){const row=answerRow(c),b=button('Withdraw',()=>{if(state.crystals.withdraw(c.id,state.player))close();},!state.crystals.atCore(state.player)||!!state.crystals.carried()||state.phase()!=='playing');b.setAttribute('aria-label','Withdraw crystal '+c.letter);row.append(b);body.append(row);}
  const held=state.crystals.carried();if(held){body.append(el('p','Carrying '+held.letter+' · Deposit at CORE or return it as a golem.','ca-hint'));footer.append(button('Return carried crystal',()=>{if(state.phase()!=='playing')return;state.crystals.reform(state.player);close();},state.phase()!=='playing'));}
  body.append(el('p','Stand near the core with empty hands to withdraw a crystal.','ca-hint'));done();
 }
 function review(state,item,onConfirm){
  open('review','Review & Confirm');body.append(el('p',item.question,'ca-question'),el('h3','Answers in the core','ca-section-title'));
  for(const c of state.crystals.selected())body.append(answerRow(c));
  const held=state.crystals.carried();if(held)body.append(el('p','Crystal '+held.letter+' is still being carried and is not included. Return to the core to select it.','ca-notice'));
  body.append(el('p','Confirm to send only these deposited answers to StudyVerse.','ca-hint'));
  footer.append(button('Continue playing',close),button('Confirm',()=>{if(locked)return;locked=true;panel.setAttribute('aria-busy','true');closeButton.disabled=true;for(const b of footer.querySelectorAll('button'))b.disabled=true;footer.lastElementChild.textContent='Submitting…';panel.focus();void onConfirm();},!state.crystals.snapshot().length));
 }
 function helpSections(){
  const play=section('How to play');play.append(el('p','Each answer has a lettered, passive stone golem. Golems patrol and flee within the purple wave boundary; they never attack. Hit the highlighted golem with five magical energy pulses. Its crystal is collected automatically on the fifth hit when your hands are empty. While carrying one crystal, you can keep attacking; a zero-hit golem stays ready for collection after depositing. Tap Attack again near that golem to collect. Carry one crystal at a time to CORE and use Select to deposit. Review & Confirm sends only deposited answers.'));
  const controls=section('Controls');for(const line of ['Move — WASD, arrow keys or joystick','Attack — R or tap Attack; short combo buffer, multi-touch movement and abilities','Dash — Shift or Dash (3s)','Blink — 1 / E or Blink (8s)','Select / deposit — F or Select','Question — I or Question','Information — H or ⓘ','Review & Confirm — review deposited answers'])controls.append(el('p',line));
  const rules=section('Arena rules');rules.append(el('p','The central crystal emits an energy wave every eight seconds. A stationary tower launches magical fireballs every three seconds. Either hazard returns you to START on an unprotected hit. A carried crystal reforms into a five-hit golem and flees inside the wave boundary; no loose crystals are left. Deposited answers stay in CORE unless you withdraw them. Dash and Blink briefly protect you. Use the collection dialog to withdraw or return a crystal. Only StudyVerse grades your answers.','ca-hint'));
  return [play,controls,rules];
 }
 function info(){open('info','How to play');body.append(...helpSections());done();}
 function settings(hosted,camera,onCamera,audio,preferences,quality,onGraphics){
  open('settings','Settings');const current=camera.view(),sound=audio.view(),prefs=preferences.view();
  const cam=section('Camera & motion');cam.append(choice('Camera view',[['follow','Follow player'],['wide','Wide arena'],['overhead','Overhead']],current.mode,mode=>onCamera({mode})),range('Camera distance',80,140,5,current.zoom,zoom=>onCamera({zoom})),toggle('Reduced motion',current.reduced,reduced=>onCamera({reduced})));
  const ui=section('Interface');ui.append(choice('Touch control size',[['compact','Compact'],['standard','Standard'],['large','Large']],prefs.size,size=>preferences.set({size})),choice('Reading text size',[['standard','Standard'],['large','Large']],prefs.text,text=>preferences.set({text})),toggle('High-contrast labels and HUD',prefs.contrast,contrast=>preferences.set({contrast})));
  const aud=section('Sound');aud.append(toggle('Sound effects',sound.enabled,enabled=>audio.set({enabled})),range('Sound volume',0,100,5,Math.round(sound.volume*100),volume=>audio.set({volume:volume/100})));if(!sound.available)aud.append(el('p','Sound effects are unavailable on this device.','ca-hint'));
  const help=section('Controls & help');help.append(...helpSections());
  const graphics=section('Graphics');const report=el('p',undefined,'ca-hint');function refresh(){const q=quality.view(),s=q.stats;if(!s){report.textContent='Performance data will appear after rendering.';return;}const fps=s.frameMs?Math.round(1000/s.frameMs)+' FPS estimate':'FPS not sampled yet',gpu=s.gpuMs===null?'GPU timing unavailable':s.gpuMs.toFixed(1)+' ms GPU';report.textContent=[s.tier+' · '+s.width+' × '+s.height,fps+' · '+gpu+' · '+s.cpuMs.toFixed(1)+' ms CPU submission',s.calls+' scene draws · '+s.shadowCalls+' shadow draws · '+Math.round(s.triangles+s.shadowTriangles).toLocaleString()+' submitted triangles',s.culled+' culled · '+s.simplified+' lower-detail instances',s.meshes+' resident meshes · ~'+Math.round(s.residentBytes/1024).toLocaleString()+' KiB tracked GPU buffers/textures',s.shadow?s.shadow+' × '+s.shadow+' shadow map':'Dynamic shadows off'].join('\n');report.style.whiteSpace='pre-line';}graphics.append(choice('Graphics quality',QUALITY_NAMES.map(n=>[n,n]),quality.view().mode,value=>{quality.set(value);onGraphics();refresh();}),el('p','Auto adjusts render quality from frame pacing. All presets keep the same gameplay, controls and native 3D renderer.','ca-hint'),report,button('Refresh performance data',refresh));refresh();
  body.append(graphics,cam,ui,aud,help);if(hosted)footer.append(button('Exit to Study Standard',()=>void onExit()));done();
 }
 function result(message,onReturn=null){locked=false;open('result','Round status');body.append(el('p',message));if(onReturn)footer.append(button('Exit to Study Standard',()=>void onReturn()));done('Close');}
 closeButton.addEventListener('click',close,{signal});
 panel.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();close();return;}
  if(e.key==='Tab'){const focusable=[...panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')];if(!focusable.length){e.preventDefault();return;}const first=focusable[0],last=focusable[focusable.length-1],active=document.activeElement;if(e.shiftKey&&(active===first||active===panel)){e.preventDefault();last.focus();}else if(!e.shiftKey&&active===last){e.preventDefault();first.focus();}}
 },{signal});
 return {question,collection,review,settings,info,result,close,isOpen:()=>!!kind};
}
