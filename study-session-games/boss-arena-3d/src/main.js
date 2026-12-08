import './styles.css';
import {createEncounter} from './encounter-state.js';
import {createControls} from './controls.js';
import {createScene} from './scene.js';
import {renderQuestion,renderFeedback} from './questions.js';
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function button(label,fn){const e=element('button','',label);e.type='button';e.onclick=fn;return e;}
export function renderSession(ctx){
  const root=element('main','ba-root'),canvas=element('canvas','ba-scene');
  canvas.setAttribute('aria-label','Celestial guardian 3D arena');canvas.tabIndex=0;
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
  const encounter=createEncounter(),player={x:0,z:5.2,heading:Math.PI},boss={x:0,z:0,heading:0};
  let scene=null,input=null,unsubscribe=null,frame=0,disposed=false,latest=null,t=0,prev=0,lastPulse=0,lastDodge=0,waveTime=0,orbit=0,tilt=.2;
  let openedRevision=-1,awaiting=false,awaitingNext=false,paused=false,failed=false,finishedRequest=false,victoryTime=0;
  let pulseAnim=0,dodgeAnim=0,moveAnim=0,priorFocus=null;
  function blocking(){return paused||failed||document.hidden||Boolean(latest?.encounter?.paused)||!overlay.hidden||encounter.view().phase!=='arena';}
  function open(){if(overlay.hidden)priorFocus=document.activeElement;overlay.hidden=false;controlsBar.inert=true;settings.inert=true;canvas.inert=true;input?.release();panel.focus({preventScroll:true});}
  function close(){overlay.hidden=true;controlsBar.inert=false;settings.inert=false;canvas.inert=false;panel.replaceChildren();if(priorFocus instanceof HTMLElement&&priorFocus.isConnected)priorFocus.focus({preventScroll:true});}
  function notice(title,text,actionsList){
    panel.replaceChildren(element('h2','',title),element('p','',text));for(const [label,fn] of actionsList)panel.append(button(label,fn));open();
  }
  function exit(){if(latest)ctx.requestExit(latest.revision);}
  function error(text){failed=true;notice('Arena unavailable',text,[['Exit session',exit]]);}
  function canUse(){return latest&&latest.checkMode==='after_answering'&&latest.encounter;}
  function question(){
    if(!latest||!canUse())return;
    if(openedRevision===latest.revision)return;
    openedRevision=latest.revision;awaiting=false;
    renderQuestion(panel,latest.item,(answer,form,status)=>{
      if(awaiting||!latest||latest.revision!==openedRevision||latest.encounter.paused)return;
      awaiting=true;const controls=Array.from(form.querySelectorAll('button,input,select'));controls.forEach(e=>e.disabled=true);
      if(!ctx.submit(answer,openedRevision)){awaiting=false;controls.forEach(e=>e.disabled=false);status.textContent='Question changed. Please try again.';return;}
      // Allow retry on an unacknowledged submission without changing the host revision.
      window.setTimeout(()=>{if(!disposed&&awaiting&&latest?.revision===openedRevision){awaiting=false;controls.forEach(e=>e.disabled=false);status.textContent='No acceptance received. Check your response and try again.';}},1500);
    });open();
  }
  function resumeFeedback(){
    if(!latest||latest.encounter.paused||awaitingNext)return;
    if(latest.encounter.eligible){encounter.advance();close();return;}
    if(!latest.encounter.canAdvance){notice('Review limit reached','Your accepted answers are preserved. Use the StudyVerse menu to finish and review.',[['Exit session',exit]]);return;}
    awaitingNext=true;const before=latest.revision;
    if(!ctx.next(before)){awaitingNext=false;return;}
    window.setTimeout(()=>{if(!disposed&&awaitingNext&&latest?.revision===before){awaitingNext=false;panel.append(element('p','','Next question was not acknowledged. Try Continue again.'));}},1500);
  }
  function stateChanged(s){
    const previous=latest;latest=s;
    if(!canUse()){if(previous&&previous.checkMode===s.checkMode&&!previous.encounter)return;notice('Choose continuous encounter','Boss Arena requires Check after answering and Continuous encounter progression in Configure Study Session. Choose Completion or Mastery.',[['Exit session',exit]]);return;}
    encounter.configure(s.encounter);
    if(s.encounter.paused){input?.release();return;}
    if(previous?.encounter?.paused&&!s.encounter.paused)input?.release();
    if(awaitingNext&&s.revision!==previous?.revision&&!s.answer){awaitingNext=false;openedRevision=-1;encounter.advance();close();}
    if(encounter.view().phase==='question'&&s.answer&&s.feedback&&encounter.outcome(s.feedback)){
      awaiting=false;renderFeedback(panel,s.feedback,resumeFeedback,s.encounter.eligible?'Return to arena':s.encounter.limitReached?'Review options':'Continue');open();
    }else if(encounter.view().phase==='question'&&!s.answer)question();
    // The host may cancel a finish confirmation. Leave a deliberate retry action visible.
    if(encounter.view().phase==='victory'&&previous?.encounter?.paused&&!s.encounter.paused)finishedRequest=false;
    drawHud();
  }
  function pulse(){
    if(blocking()||!canUse()||t-lastPulse<.48)return;
    lastPulse=t;pulseAnim=1;
    const range=Math.hypot(player.x-boss.x,player.z-boss.z);
    if(range<=3.7){encounter.hit();if(encounter.view().phase==='question'){question();}else if(encounter.view().phase==='victory')victoryTime=t;}
  }
  function dodge(){if(blocking()||t-lastDodge<1.0)return;lastDodge=t;dodgeAnim=1;const d=input.read(0),x=d.x||Math.sin(orbit),z=d.z||Math.cos(orbit),n=Math.hypot(x,z)||1;player.x+=1.5*x/n;player.z+=1.5*z/n;clamp();}
  function clamp(){const r=Math.hypot(player.x,player.z);if(r>10.3){player.x*=10.3/r;player.z*=10.3/r;}}
  function accessibleStudy(){if(blocking()||!canUse()||!encounter.view().relaxed)return;encounter.hit();if(encounter.view().phase==='question')question();else if(encounter.view().phase==='victory')victoryTime=t;}
  function perfect(){if(!blocking()&&encounter.finishPerfect()){pulseAnim=1;victoryTime=t;}}
  function requestVictory(){if(!latest?.encounter?.eligible||finishedRequest)return;finishedRequest=ctx.requestFinish(latest.revision);}
  const pulseButton=button('Magic pulse',pulse),dodgeButton=button('Dodge',dodge),perfectButton=button('Perfect finish',perfect),studyButton=button('Study assist',accessibleStudy);
  actions.append(pulseButton,dodgeButton,perfectButton,studyButton);
  const quality=element('select');quality.setAttribute('aria-label','Graphics quality');for(const name of ['Low','Medium','High','Ultra']){const o=element('option','',name);o.value=name;quality.append(o);}quality.value='High';quality.onchange=()=>encounter.setQuality(quality.value);
  const relaxed=button('Relaxed: off',()=>{encounter.setRelaxed(!encounter.view().relaxed);relaxed.textContent='Relaxed: '+(encounter.view().relaxed?'on':'off');drawHud();});
  const pause=button('Pause',()=>{if(blocking())return;paused=true;notice('Paused','Game vitality is frozen. The optional StudyVerse session timer still runs.',[['Resume',()=>{paused=false;close();}],['Exit session',exit]]);});
  settings.append(quality,relaxed,pause);
  function drawHud(){
    const v=encounter.view(),s=latest?.encounter;
    health.set(v.health,100,Math.ceil(v.health)+'% · Power ×'+v.power.toFixed(1));
    bossHealth.set(v.guardian,v.maximum,(v.eligible?'Vulnerable':'Protected')+' · '+(latest?latest.answeredCount+'/'+latest.total+' studied':'Loading')+(s?' · Pass '+s.pass+' · '+s.mastered+'/'+s.gradedTotal+' mastered':'')+' · Charge '+v.charge+'/3');
    perfectButton.hidden=!v.perfect;studyButton.hidden=!v.relaxed;dodgeButton.disabled=v.phase!=='arena';pulseButton.disabled=v.phase!=='arena';
  }
  function loop(now){
    if(disposed)return;
    const dt=prev?Math.min(.05,Math.max(0,(now-prev)/1000)):0;prev=now;
    if(!blocking()){
      t+=dt;const d=input.read(dt);orbit=d.orbit;tilt=d.tilt;moveAnim=Math.min(1,Math.hypot(d.x,d.z));
      player.x+=d.x*dt*3.5;player.z+=d.z*dt*3.5;clamp();
      if(moveAnim>.05)player.heading=Math.atan2(d.x,d.z);
      boss.heading=Math.atan2(player.x-boss.x,player.z-boss.z);
      // Keep the two stylized characters from intersecting; no real-world physics model.
      const separation=Math.hypot(player.x-boss.x,player.z-boss.z);if(separation<1.55){const angle=separation>.001?Math.atan2(player.x-boss.x,player.z-boss.z):player.heading;player.x=boss.x+Math.sin(angle)*1.55;player.z=boss.z+Math.cos(angle)*1.55;}
      waveTime+=dt;
      if(waveTime>=4.2){waveTime=0;const near=Math.hypot(player.x-boss.x,player.z-boss.z)<4.6;encounter.drain(dt,near&&t-lastDodge>.9?9:0);}else encounter.drain(dt);
      pulseAnim=Math.max(0,pulseAnim-dt*1.8);dodgeAnim=Math.max(0,dodgeAnim-dt*2.5);
      if(encounter.view().phase==='recover')notice('Recover vitality','Your study progress is unchanged. Recover or use relaxed mode.',[['Recover',()=>{encounter.recover();close();}],['Relaxed recovery',()=>{encounter.setRelaxed(true);relaxed.textContent='Relaxed: on';encounter.recover();close();}],['Exit session',exit]]);
    }else if(encounter.view().phase==='victory'&&!document.hidden&&!latest?.encounter?.paused&&!failed){t+=dt;pulseAnim=Math.max(0,pulseAnim-dt);if(t-victoryTime>.9&&overlay.hidden)notice('Guardian resolved','The study requirement is satisfied. Confirm Finish & Review to save your accepted answers.',[['Finish & Review',requestVictory],['Exit session',exit]]);}
    if(!failed){try{scene.render({player,boss,t,orbit,tilt,moving:moveAnim,pulse:pulseAnim,dodge:dodgeAnim,wave:waveTime>3.5?(4.2-waveTime)/.7:0,victory:encounter.view().phase==='victory'?Math.min(.95,(t-victoryTime)/.85):0},encounter.view());}catch(e){error(e instanceof Error?e.message:'Unable to render arena.');}}
    drawHud();frame=requestAnimationFrame(loop);
  }
  function keytrap(e){if(overlay.hidden||e.key!=='Tab')return;const nodes=Array.from(panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary'));if(!nodes.length){e.preventDefault();return;}const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel)){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  root.addEventListener('keydown',keytrap);
  function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);unsubscribe?.();input?.dispose();scene?.dispose();root.removeEventListener('keydown',keytrap);root.remove();}
  try{input=createControls(root,stick,thumb,canvas,{pulse,dodge});scene=createScene(canvas,error);unsubscribe=ctx.subscribe(stateChanged);drawHud();frame=requestAnimationFrame(loop);}
  catch(e){dispose();throw e;}
  return dispose;
}
