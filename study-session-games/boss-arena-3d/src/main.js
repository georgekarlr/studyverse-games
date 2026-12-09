import './styles.css';
import './study-standard.css';
import './arena-ux.css';
import {createArenaHud} from './arena-ux.js';
import {createArenaCamera,createCameraPanel} from './arena-camera.js';
import {createArenaAudio} from './arena-audio.js';
import {createArenaAnnouncements,renderCompletionSummary} from './arena-presentation.js';
import {createArenaSkills,createSkillBar,DIFFICULTIES,HERO_SKILLS} from './arena-skills.js';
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
  const hud=createArenaHud(),controlsBar=element('div','ba-controls'),settings=element('div','ba-settings');
  const overlay=element('div','ba-overlay'),panel=element('section','ba-panel');
  overlay.hidden=true;overlay.append(panel);panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Study or game controls');panel.tabIndex=-1;
  const stick=element('div','ba-stick'),thumb=element('div','ba-thumb');stick.append(thumb);stick.setAttribute('aria-label','Movement joystick');
  const actions=element('div','ba-actions');
  const rightDock=element('div','ba-ux-dock');rightDock.append(settings,actions);root.append(canvas,hud.root,controlsBar,overlay);controlsBar.append(stick,rightDock);ctx.container.append(root);
  const audio=createArenaAudio(),announcements=createArenaAnnouncements();
  const announcement=element('div','ba-phase-banner');announcement.hidden=true;announcement.setAttribute('role','status');root.append(announcement);
  const unlockAudio=e=>{if(e.isTrusted&&!document.hidden)void audio.unlock();};const onAudioVisibility=()=>{if(document.hidden)audio.setActive(false);};root.addEventListener('pointerdown',unlockAudio);root.addEventListener('keydown',unlockAudio);document.addEventListener('visibilitychange',onAudioVisibility);
  const encounter=createEncounter(),player={x:0,z:3.8,heading:Math.PI},boss={x:0,z:-1.8,heading:0};
  let scene=null,input=null,unsubscribe=null,frame=0,disposed=false,latest=null,t=0,prev=0;
  let paused=false,failed=false,finishedRequest=false,victoryTime=0;
  let priorFocus=null,menuOpen=false,reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  const camera=createArenaCamera();let cameraOpen=false;
  const cameraPanel=createCameraPanel(camera,()=>closeCamera(true));root.append(cameraPanel.root);
  function closeCamera(focus=false){cameraOpen=false;cameraPanel.close();cameraButton.setAttribute('aria-expanded','false');if(focus){cameraButton.focus({preventScroll:true});drawHud();}}
  function blocking(){return cameraOpen||paused||failed||document.hidden||Boolean(latest?.encounter?.paused)||!overlay.hidden||encounter.view().phase!=='arena';}
  function open(){if(cameraOpen)closeCamera();if(overlay.hidden){priorFocus=document.activeElement;audio.cue('open');}audio.setActive(false);overlay.hidden=false;controlsBar.inert=true;settings.inert=true;canvas.inert=true;input?.release();panel.focus({preventScroll:true});}
  function close(){menuOpen=false;overlay.hidden=true;controlsBar.inert=false;settings.inert=false;canvas.inert=false;clearStudyPresentation(panel);panel.replaceChildren();if(priorFocus instanceof HTMLElement&&priorFocus.isConnected&&!priorFocus.closest('[hidden]'))priorFocus.focus({preventScroll:true});else canvas.focus({preventScroll:true});drawHud();}
  function notice(title,text,actionsList){
    clearStudyPresentation(panel);panel.replaceChildren(element('h2','',title),element('p','',text));for(const [label,fn] of actionsList)panel.append(button(label,fn));open();
  }
  function exit(){if(latest)ctx.requestExit(latest.revision);}
  function error(text){failed=true;notice('Arena unavailable',text,[['Exit session',exit]]);}
  function canUse(){return latest?.checkMode==='after_answering'&&['completion','mastery'].includes(latest.encounter?.mode);}
  const studyFlow=createStudyFlow({ctx,encounter,panel,getState:()=>latest,open,close,notice,exit,onFeedback:feedback=>{skills.reward(feedback);audio.cue(feedback.isCompletionOnly?'reviewed':feedback.isCorrect?'correct':feedback.score>0?'partial':'retry');}});
  function stateChanged(s){
    const previous=latest;latest=s;
    if(!canUse()){if(previous&&previous.checkMode===s.checkMode&&!previous.encounter)return;notice('Choose continuous encounter','Boss Arena requires Check after answering and Continuous encounter progression in Configure Study Session. Choose Completion or Mastery.',[['Exit session',exit]]);return;}
    encounter.configure(s.encounter);
    if(s.encounter.paused){if(cameraOpen)closeCamera();input?.release();audio.setActive(false);return;}
    if(previous?.encounter?.paused&&!s.encounter.paused)input?.release();
    studyFlow.onState(s);
    // The host may cancel a finish confirmation. Leave a deliberate retry action visible.
    if(encounter.view().phase==='victory'&&previous?.encounter?.paused&&!s.encounter.paused)finishedRequest=false;
    drawHud();
  }
  function studyHit(){
    if(!encounter.hit(skills.hitScale()))return false;
    const phase=encounter.view().phase;
    if(phase==='question')studyFlow.question();
    if(phase==='victory'){skills.resetTransient();victoryTime=t;}
    return phase==='arena';
  }
  const skills=createArenaSkills({player,boss,heal:amount=>encounter.heal(amount),damage:amount=>{encounter.drain(0,amount);return encounter.view().phase==='arena';}});
  const motion=createArenaMotion({player,boss,onHit:()=>{audio.cue('pulse');return studyHit();},onDamage:skills.receive,guardianReady:skills.canGuardian,guardianUsed:skills.markGuardian,getPacing:skills.motionPacing,getPlayerPacing:skills.playerPacing,getFamiliarTarget:skills.familiarTarget,onFamiliar:id=>{if(skills.dispelFamiliar(id))audio.cue('pulse');}});
  function activate(id){if(!blocking()&&canUse()){if(skills.use(id,input?.read(0)))audio.cue(id==='barrier'?'aegis':id==='awakening'?'ascension':'skill');drawHud();}}
  const skillBar=createSkillBar(activate);rightDock.append(skillBar.root);skillBar.root.addEventListener('click',e=>{if(e.detail>0&&!blocking())canvas.focus({preventScroll:true});});
  function attack(){if(!blocking()&&canUse())motion.attack();}
  function accessibleStudy(){if(blocking()||!canUse()||!encounter.view().relaxed)return;if(!studyHit())motion.resetActions();}
  function perfect(){if(!blocking()&&encounter.finishPerfect()){motion.resetActions();skills.resetTransient();victoryTime=t;}}
  function requestVictory(){if(!latest?.encounter?.eligible||finishedRequest)return false;try{finishedRequest=ctx.requestFinish(latest.revision)===true;}catch{finishedRequest=false;}return finishedRequest;}
  function showCompletion(){clearStudyPresentation(panel);renderCompletionSummary(panel,latest,requestVictory,exit);open();audio.cue('complete');}
  const attackButton=button('Attack',()=>attack()),perfectButton=button('Perfect finish',perfect),studyButton=button('Study assist',accessibleStudy);
  attackButton.setAttribute('aria-label','Attack combo');attackButton.setAttribute('aria-keyshortcuts','Space F');attackButton.title='Attack (Space or F)';
  attackButton.addEventListener('click',e=>{if(e.detail>0&&!blocking())canvas.focus({preventScroll:true});});
  const keyboardHint=element('span','ba-keyboard-hint','WASD / Arrows: Move · Space / F: Attack · Q / E: Camera');
  const skillInfo=element('div','ba-skill-info');const guardianTimers=element('div','ba-skill-info ba-guardian-timers');guardianTimers.setAttribute('aria-label','Guardian cooldowns');const familiarStatus=element('div','ba-skill-info');familiarStatus.setAttribute('aria-label','Familiar vitality');familiarStatus.hidden=true;rightDock.prepend(keyboardHint,skillInfo,familiarStatus,guardianTimers);actions.append(attackButton,perfectButton,studyButton);
  function resumeMenu(){paused=false;close();canvas.focus({preventScroll:true});drawHud();}
  function showMenu(){
    if(blocking())return;
    paused=true;menuOpen=true;
    notice('Game paused','Take your time. Arena movement is paused; the optional StudyVerse timer remains active.',[]);
    const options=element('div','ba-ux-menu-options');
    const field=element('label','ba-ux-field','Graphics quality'),quality=element('select');quality.setAttribute('aria-label','Graphics quality');
    for(const name of ['Low','Medium','High','Ultra']){const option=element('option','',name);option.value=name;quality.append(option);}
    quality.value=encounter.view().quality;quality.onchange=()=>encounter.setQuality(quality.value);field.append(quality);options.append(field);
    function toggle(name,value,change){const row=element('label','ba-ux-toggle'),text=element('span','',name),control=element('input');control.type='checkbox';control.checked=value;control.addEventListener('change',()=>change(control.checked));row.append(text,control);options.append(row);}
    const difficultyField=element('label','ba-ux-field','Difficulty'),difficulty=element('select');difficulty.setAttribute('aria-label','Difficulty');for(const name of Object.keys(DIFFICULTIES)){const option=element('option','',name);option.value=name;difficulty.append(option);}difficulty.value=skills.view().difficulty;difficulty.onchange=()=>{skills.setDifficulty(difficulty.value);drawHud();};difficultyField.append(difficulty);options.append(difficultyField);
    toggle('Relaxed mode',encounter.view().relaxed,value=>{encounter.setRelaxed(value);drawHud();});
    toggle('Reduced motion',reducedMotion,value=>{reducedMotion=value;root.classList.toggle('ba-reduced-motion',value);});
    const sound=audio.view();toggle('Mute sound',sound.muted,value=>audio.setMuted(value));toggle('Ambient sound',sound.ambience,value=>audio.setAmbience(value));
    const volumeField=element('label','ba-ux-field','Sound volume'),volume=element('input');volume.type='range';volume.min='0';volume.max='100';volume.step='5';volume.value=String(Math.round(sound.volume*100));volume.setAttribute('aria-label','Sound volume');volume.oninput=()=>audio.setVolume(Number(volume.value)/100);volumeField.append(volume);options.append(volumeField);
    const abilityHelp=element('section','ba-ux-help');abilityHelp.append(element('strong','','Abilities'));for(const s of HERO_SKILLS)abilityHelp.append(element('p','',s.name+' ('+s.key+') — '+s.description+' Cooldown: '+s.cooldown+'s.'));abilityHelp.append(element('p','','Ascension energy comes from study feedback. Ability timers pause during study and camera configuration.'));
    const help=element('section','ba-ux-help');help.append(element('strong','','Controls'),element('p','','WASD / arrows or joystick — Move\nSpace / F — Attack\nShift — Dash · 1 — Blink · 2 — Aegis Shield · 3 — Heal · R — Ascension\nQ / E or drag — Camera\nP — Pause / Resume'));
    const footer=element('div','ba-ux-menu-footer'),resume=button('Resume',resumeMenu),exitButton=button('Exit session',exit);resume.classList.add('ba-ux-primary');footer.append(exitButton,resume);
    panel.append(options,help,abilityHelp,footer);resume.focus({preventScroll:true});
  }
  const cameraButton=button('Camera',()=>{if(cameraOpen){closeCamera(true);return;}if(blocking()||!canUse())return;cameraOpen=true;cameraButton.setAttribute('aria-expanded','true');input?.release();cameraPanel.open();drawHud();});cameraButton.setAttribute('aria-label','Camera configuration');cameraButton.setAttribute('aria-expanded','false');
  const pause=button('Menu',showMenu);pause.setAttribute('aria-label','Game menu');pause.setAttribute('aria-keyshortcuts','P');settings.append(cameraButton,pause);
  function menuKey(e){
    if(cameraOpen&&e.key==='Escape'){e.preventDefault();closeCamera(true);return;}
    if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.key.toLowerCase()!=='p'||(e.target instanceof HTMLElement&&e.target.closest('input,select,textarea,[contenteditable=true]')))return;
    if(menuOpen&&!latest?.encounter?.paused){e.preventDefault();resumeMenu();}
    else if(!blocking()){e.preventDefault();showMenu();}
  }
  root.classList.toggle('ba-reduced-motion',reducedMotion);root.addEventListener('keydown',menuKey);
  function drawHud(){
    const v=encounter.view();
    hud.update(v,latest);const sk=skills.view();skillBar.update(sk,blocking()||!canUse());
    const ga=motion.view().guardianAction,action=ga.kind;const chain=ga.total>1?' · '+ga.index+'/'+ga.total:'';const warning=action==='smash_warning'?'Guardian preparing a pulse'+chain:action==='orb_warning'?'Guardian charging an orb'+chain:action==='orb_release'||action==='smash_effect'?'Guardian recovering'+chain:sk.specialWarning?'Guardian preparing '+sk.specialWarning.id:'';
    const info='Phase '+sk.phase+' · '+sk.difficulty+' · Familiars '+sk.summons.filter(f=>f.state!=='disperse').length+(warning?' · '+warning:'');if(skillInfo.textContent!==info)skillInfo.textContent=info;
    const familiarText=sk.summons.filter(f=>f.state!=='disperse').map(f=>f.kind+' '+f.health+'/'+f.maximum).join(' · ');if(familiarStatus.textContent!==familiarText)familiarStatus.textContent=familiarText;familiarStatus.hidden=!familiarText;
    const timers=Object.entries(sk.guardianCooldowns).map(([name,left])=>name+' '+(left>0?Math.ceil(left)+'s':'ready')).join(' · ');if(guardianTimers.textContent!==timers)guardianTimers.textContent=timers;
    perfectButton.hidden=!v.perfect;studyButton.hidden=!v.relaxed;attackButton.disabled=blocking()||!canUse();
    const playerAction=motion.view(),combo=playerAction.combo;const label=combo?playerAction.swing.name+' · '+combo+'/'+playerAction.comboTotal+(playerAction.comboQueued?' +':''):'Attack';if(attackButton.textContent!==label)attackButton.textContent=label;
  }
  function loop(now){
    if(disposed)return;
    const dt=prev?Math.min(.05,Math.max(0,(now-prev)/1000)):0;prev=now;
    const active=!blocking()&&canUse();audio.setActive(active);if(!active)announcement.hidden=true;
    if(active){
      t+=dt;const d=input.read(dt);
      motion.step(dt,d);
      if(!blocking()){const v=encounter.view();skills.tick(dt,v.guardian/v.maximum,motion.view().guardianAction.kind);const a=announcements.update(skills.view().phase,dt);announcement.hidden=!a.visible; if(announcement.textContent!==a.text)announcement.textContent=a.text;}
      if(encounter.view().phase==='recover'){motion.resetActions();skills.resetTransient();}
      if(encounter.view().phase==='recover')notice('Recover vitality','Your study progress is unchanged. Recover or use relaxed mode.',[['Recover',()=>{encounter.recover();close();}],['Relaxed recovery',()=>{encounter.setRelaxed(true);encounter.recover();close();}],['Exit session',exit]]);
    }else if(encounter.view().phase==='victory'&&!document.hidden&&!latest?.encounter?.paused&&!failed){t+=dt;if((reducedMotion||t-victoryTime>.9)&&overlay.hidden)showCompletion();}
    if(!failed){try{scene.render({player,boss,t,camera:camera.view(),reducedMotion,...motion.view(),...skills.view(),victory:encounter.view().phase==='victory'?(reducedMotion?.95:Math.min(.95,(t-victoryTime)/.85)):0},encounter.view());}catch(e){error(e instanceof Error?e.message:'Unable to render arena.');}}
    drawHud();frame=requestAnimationFrame(loop);
  }
  function keytrap(e){if(overlay.hidden||e.key!=='Tab')return;const nodes=Array.from(panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary')).filter(e=>!e.closest('[hidden]')&&e.getClientRects().length);if(!nodes.length){e.preventDefault();return;}const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel)){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  root.addEventListener('keydown',keytrap);
  function dispose(){if(disposed)return;disposed=true;audio.dispose();document.removeEventListener('visibilitychange',onAudioVisibility);root.removeEventListener('pointerdown',unlockAudio);root.removeEventListener('keydown',unlockAudio);studyFlow.dispose();cancelAnimationFrame(frame);unsubscribe?.();input?.dispose();scene?.dispose();root.removeEventListener('keydown',keytrap);root.removeEventListener('keydown',menuKey);root.remove();}
  try{input=createControls(root,stick,thumb,canvas,{attack,skill:activate,canPlay:()=>!blocking()&&canUse()},camera);scene=createScene(canvas,error);unsubscribe=ctx.subscribe(stateChanged);drawHud();frame=requestAnimationFrame(loop);}
  catch(e){dispose();throw e;}
  return dispose;
}
