import './styles.css';
import './study-standard.css';
import {createEncounter} from './encounter-state.js';
import {createControls} from './controls.js';
import {createScene} from './scene.js';
import {createStudyFlow} from './study-flow.js';
import {clearStudyPresentation} from './questions.js';
import {createArenaMotion} from './arena-motion.js';
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function button(label,fn){const e=element('button','',label);e.type='button';e.onclick=fn;return e;}
export function renderSession(ctx){
  const root=element('main','ba-root'),canvas=element('canvas','ba-scene');
  canvas.setAttribute('aria-label','Celestial guardian 3D arena. Move with WASD or arrow keys, Attack with Space or F, rotate camera with Q or E.');canvas.tabIndex=0;
  const hud=element('div','ba-hud'),controlsBar=element('div','ba-controls'),settings=element('div','ba-settings');
  function stat(name,guardian=false){
    const box=element('section','ba-stat'),label=element('strong','',name),track=element('div','ba-track'),fill=element('div','ba-fill'+(guardian?' ba-guardian':'')),detail=element('small');
    track.append(fill);box.append(label,track,detail);hud.append(box);
    return {set(value,max,text){fill.style.width=Math.max(0,Math.min(100,value/max*100))+'%';detail.textContent=text;}};
  }
  const health=stat('Hero vitality'),bossHealth=stat('Celestial guardian',true);
  const overlay=element('div','ba-overlay'),panel=element('section','ba-panel');
  overlay.hidden=true;overlay.append(panel);panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Study or game controls');panel.tabIndex=-1;
  const stick=element('div','ba-stick'),thumb=element('div','ba-thumb');stick.append(thumb);stick.setAttribute('aria-label','Movement joystick');
  const actions=element('div','ba-actions');
  root.append(canvas,hud,settings,controlsBar,overlay);controlsBar.append(stick,actions);ctx.container.append(root);
  const encounter=createEncounter(),player={x:0,z:3.8,heading:Math.PI},boss={x:0,z:-1.8,heading:0};
  let scene=null,input=null,unsubscribe=null,frame=0,disposed=false,latest=null,t=0,prev=0,orbit=0,tilt=.2;
  let paused=false,failed=false,finishedRequest=false,victoryTime=0;
  let priorFocus=null;
  function blocking(){return paused||failed||document.hidden||Boolean(latest?.encounter?.paused)||!overlay.hidden||encounter.view().phase!=='arena';}
  function open(){if(overlay.hidden)priorFocus=document.activeElement;overlay.hidden=false;controlsBar.inert=true;settings.inert=true;canvas.inert=true;input?.release();panel.focus({preventScroll:true});}
  function close(){overlay.hidden=true;controlsBar.inert=false;settings.inert=false;canvas.inert=false;clearStudyPresentation(panel);panel.replaceChildren();if(priorFocus instanceof HTMLElement&&priorFocus.isConnected)priorFocus.focus({preventScroll:true});}
  function notice(title,text,actionsList){
    clearStudyPresentation(panel);panel.replaceChildren(element('h2','',title),element('p','',text));for(const [label,fn] of actionsList)panel.append(button(label,fn));open();
  }
  function exit(){if(latest)ctx.requestExit(latest.revision);}
  function error(text){failed=true;notice('Arena unavailable',text,[['Exit session',exit]]);}
  function canUse(){return latest?.checkMode==='after_answering'&&['completion','mastery'].includes(latest.encounter?.mode);}
  const studyFlow=createStudyFlow({ctx,encounter,panel,getState:()=>latest,open,close,notice,exit});
  function stateChanged(s){
    const previous=latest;latest=s;
    if(!canUse()){if(previous&&previous.checkMode===s.checkMode&&!previous.encounter)return;notice('Choose continuous encounter','Boss Arena requires Check after answering and Continuous encounter progression in Configure Study Session. Choose Completion or Mastery.',[['Exit session',exit]]);return;}
    encounter.configure(s.encounter);
    if(s.encounter.paused){input?.release();return;}
    if(previous?.encounter?.paused&&!s.encounter.paused)input?.release();
    studyFlow.onState(s);
    // The host may cancel a finish confirmation. Leave a deliberate retry action visible.
    if(encounter.view().phase==='victory'&&previous?.encounter?.paused&&!s.encounter.paused)finishedRequest=false;
    drawHud();
  }
  function studyHit(){
    if(!encounter.hit())return false;
    const phase=encounter.view().phase;
    if(phase==='question')studyFlow.question();
    if(phase==='victory')victoryTime=t;
    return phase==='arena';
  }
  const motion=createArenaMotion({player,boss,onHit:studyHit,onDamage:amount=>{encounter.drain(0,amount);return encounter.view().phase==='arena';}});
  function attack(){if(!blocking()&&canUse())motion.attack();}
  function accessibleStudy(){if(blocking()||!canUse()||!encounter.view().relaxed)return;if(!studyHit())motion.resetActions();}
  function perfect(){if(!blocking()&&encounter.finishPerfect()){motion.resetActions();victoryTime=t;}}
  function requestVictory(){if(!latest?.encounter?.eligible||finishedRequest)return;finishedRequest=ctx.requestFinish(latest.revision);}
  const attackButton=button('Attack',()=>attack()),perfectButton=button('Perfect finish',perfect),studyButton=button('Study assist',accessibleStudy);
  attackButton.setAttribute('aria-label','Attack combo');attackButton.setAttribute('aria-keyshortcuts','Space F');attackButton.title='Attack (Space or F)';
  attackButton.addEventListener('click',e=>{if(e.detail>0&&!blocking())canvas.focus({preventScroll:true});});
  const keyboardHint=element('span','ba-keyboard-hint','WASD / Arrows: Move · Space / F: Attack · Q / E: Camera');
  controlsBar.append(keyboardHint);actions.append(attackButton,perfectButton,studyButton);
  const quality=element('select');quality.setAttribute('aria-label','Graphics quality');for(const name of ['Low','Medium','High','Ultra']){const o=element('option','',name);o.value=name;quality.append(o);}quality.value='High';quality.onchange=()=>encounter.setQuality(quality.value);
  const relaxed=button('Relaxed: off',()=>{encounter.setRelaxed(!encounter.view().relaxed);relaxed.textContent='Relaxed: '+(encounter.view().relaxed?'on':'off');drawHud();});
  const pause=button('Pause',()=>{if(blocking())return;paused=true;notice('Paused','Game vitality is frozen. The optional StudyVerse session timer still runs.',[['Resume',()=>{paused=false;close();}],['Exit session',exit]]);});
  settings.append(quality,relaxed,pause);
  function drawHud(){
    const v=encounter.view(),s=latest?.encounter;
    health.set(v.health,100,Math.ceil(v.health)+'% · Power ×'+v.power.toFixed(1));
    bossHealth.set(v.guardian,v.maximum,(v.eligible?'Vulnerable':'Protected')+' · '+(latest?latest.answeredCount+'/'+latest.total+' studied':'Loading')+(s?' · Pass '+s.pass+' · '+s.mastered+'/'+s.gradedTotal+' mastered':'')+' · Charge '+v.charge+'/3');
    perfectButton.hidden=!v.perfect;studyButton.hidden=!v.relaxed;attackButton.disabled=v.phase!=='arena'||!canUse();
    const combo=motion.view().combo,label=combo?'Attack · '+combo+'/3':'Attack';if(attackButton.textContent!==label)attackButton.textContent=label;
  }
  function loop(now){
    if(disposed)return;
    const dt=prev?Math.min(.05,Math.max(0,(now-prev)/1000)):0;prev=now;
    if(!blocking()){
      t+=dt;const d=input.read(dt);orbit=d.orbit;tilt=d.tilt;
      motion.step(dt,d);
      encounter.drain(dt*.35);
      if(encounter.view().phase==='recover')motion.resetActions();
      if(encounter.view().phase==='recover')notice('Recover vitality','Your study progress is unchanged. Recover or use relaxed mode.',[['Recover',()=>{encounter.recover();close();}],['Relaxed recovery',()=>{encounter.setRelaxed(true);relaxed.textContent='Relaxed: on';encounter.recover();close();}],['Exit session',exit]]);
    }else if(encounter.view().phase==='victory'&&!document.hidden&&!latest?.encounter?.paused&&!failed){t+=dt;if(t-victoryTime>.9&&overlay.hidden)notice('Guardian resolved','The study requirement is satisfied. Confirm Finish & Review to save your accepted answers.',[['Finish & Review',requestVictory],['Exit session',exit]]);}
    if(!failed){try{scene.render({player,boss,t,orbit,tilt,...motion.view(),victory:encounter.view().phase==='victory'?Math.min(.95,(t-victoryTime)/.85):0},encounter.view());}catch(e){error(e instanceof Error?e.message:'Unable to render arena.');}}
    drawHud();frame=requestAnimationFrame(loop);
  }
  function keytrap(e){if(overlay.hidden||e.key!=='Tab')return;const nodes=Array.from(panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary'));if(!nodes.length){e.preventDefault();return;}const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel)){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  root.addEventListener('keydown',keytrap);
  function dispose(){if(disposed)return;disposed=true;studyFlow.dispose();cancelAnimationFrame(frame);unsubscribe?.();input?.dispose();scene?.dispose();root.removeEventListener('keydown',keytrap);root.remove();}
  try{input=createControls(root,stick,thumb,canvas,{attack,canPlay:()=>!blocking()&&canUse()});scene=createScene(canvas,error);unsubscribe=ctx.subscribe(stateChanged);drawHud();frame=requestAnimationFrame(loop);}
  catch(e){dispose();throw e;}
  return dispose;
}
