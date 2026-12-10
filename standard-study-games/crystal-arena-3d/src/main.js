import {safeArenaMessage} from './arena-errors.js';
import {createStudyContract} from './study-contract.js';
import {createArenaState} from './arena-state.js';
import {createArenaController} from './arena-controller.js';
import {createControls} from './ui/controls.js';
import {createHud} from './ui/hud.js';
import {createDialogs} from './ui/dialogs.js';
import {createGpuScene} from './rendering/gpu-scene.js';
import {createArenaCamera} from './rendering/camera.js';
import {createArenaAudio} from './audio/arena-audio.js';
import {createSceneCues} from './audio/scene-cues.js';
import {createUiPreferences} from './ui/preferences.js';
import {createGraphicsQuality} from './rendering/graphics-quality.js';
const root=document.querySelector('.ca-game'),field=root.querySelector('.ca-world'),abort=new AbortController(),signal=abort.signal;
const session=createStudyContract(window.GameSDK?.module),hud=createHud(root),camera=createArenaCamera(),audio=createArenaAudio(signal),sceneCues=createSceneCues(audio),preferences=createUiPreferences(root),quality=createGraphicsQuality();
let state=null,controls=null,controller=null,renderer=null,item=null,disposed=false,hidden=document.hidden,exitPending=false,graphicsBlocked=true;
const ui=name=>root.querySelector('[data-ui="'+name+'"]');
const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal});
function updatePause(){if(state)state.pause(hidden||dialogs.isOpen()||exitPending||graphicsBlocked);controls?.release();controller?.resetClock();quality.resetClock();audio.pause(!state?.active());}
const dialogs=createDialogs(root,{onOpen:updatePause,onClose:updatePause,onExit:exit,signal});
function openQuestion(){if(item&&state)dialogs.question(item,state);}
function useSkill(kind){if(!state?.active()||!state.useSkill(kind))return;audio.play(kind);controller?.invalidate();hud.render(state);}
function select(pressed=null){
 if(!state?.active())return;const result=state.crystals.interact(state.player,pressed);if(['pickup','deposit','drop'].includes(result.kind))audio.play(result.kind);
 if(result.kind==='pickup')hud.announce('Carrying '+result.letter+' · Reach the core to deposit.');
 else if(result.kind==='deposit')hud.announce('Crystal '+result.letter+' selected.');
 else if(result.kind==='drop')hud.announce('Crystal '+result.letter+' placed down.');
 else if(result.kind==='manage')dialogs.collection(state);
 else hud.announce(pressed?'Crystal no longer within reach. Move closer and select again.':'Move closer to a crystal until its letter is highlighted.');
 controller?.invalidate();hud.render(state);
}
async function confirm(){
 const ids=state?.beginSubmit();if(!ids){dialogs.result('No crystals selected.');return;}hud.render(state);
 try{const result=await session.submit(ids);if(disposed)return;state.finish(true);dialogs.result(result?.status==='sample_only'?'Sample complete. No grade or progress was saved.':result?.status==='preview_only'?'Preview received your selection. No study progress changed.':'Selection sent to StudyVerse.');}
 catch{if(disposed)return;state.finish(false);dialogs.result('Submission could not be confirmed. Return to Study Standard or restart Preview; do not submit again.');}
}
async function exit(){if(exitPending||disposed)return;exitPending=true;updatePause();try{await session.exit();if(!disposed){state?.exit();hud.announce('Exit requested.');dialogs.result('Returning to Study Standard.');}}catch{if(!disposed)dialogs.result('Use the StudyVerse host controls to exit.');}finally{exitPending=false;updatePause();}}
function dispose(){if(disposed)return;disposed=true;controls?.release();controller?.dispose();renderer?.dispose();audio.dispose();abort.abort();}
listen(window,'pagehide',e=>{if(e.persisted){hidden=true;updatePause();}else dispose();});
listen(window,'pageshow',()=>{hidden=document.hidden;updatePause();});
listen(document,'visibilitychange',()=>{hidden=document.hidden;updatePause();});
listen(root,'pointerdown',()=>audio.unlock());listen(root,'keydown',()=>audio.unlock());
listen(ui('settings'),'click',()=>dialogs.settings(session.hosted,camera,patch=>{camera.set(patch);controller?.invalidate();},audio,preferences,quality,()=>controller?.invalidate()));
for(const k of ['dash','blink'])listen(ui(k),'click',()=>useSkill(k));
listen(ui('question'),'click',openQuestion);
listen(ui('collection'),'click',()=>{if(state)dialogs.collection(state);});
// Keep the initial highlighted target for a touch/mouse press. Keyboard F and
// keyboard-activated buttons use the current target, not an old pointer target.
let pressedTarget=null,pressedPointer=null,pressedAt=0;
function clearSelectPress(){pressedTarget=null;pressedPointer=null;pressedAt=0;}
listen(ui('select'),'pointerdown',e=>{clearSelectPress();if(e.button!==0||!state?.active())return;pressedPointer=e.pointerId;pressedAt=performance.now();pressedTarget=state.crystals.target(state.player);});
listen(ui('select'),'pointercancel',clearSelectPress);
listen(window,'pointerup',e=>{if(pressedPointer!==null&&e.pointerId===pressedPointer&&!ui('select').contains(e.target))clearSelectPress();});
listen(ui('select'),'click',e=>{const pressed=e.detail!==0&&performance.now()-pressedAt<=750?pressedTarget:null;clearSelectPress();select(pressed);});
listen(window,'blur',clearSelectPress);
listen(ui('review'),'click',()=>{if(state?.active()&&state.crystals.snapshot().length)dialogs.review(state,item,confirm);});
ui('question').disabled=ui('collection').disabled=true;
async function start(){
 let stage='question_service';
 try{
  item=await session.load();if(disposed)return;if(!root.isConnected){dispose();return;}
  stage='arena_state';state=createArenaState(item);updatePause();stage='render';renderer=await createGpuScene({canvas:root.querySelector('canvas'),labels:root.querySelector('[data-world-labels]'),layout:state.layout,signal,camera,quality,onAvailability(ok,message){graphicsBlocked=!ok;updatePause();controller?.invalidate();hud.announce(message);if(!ok&&!message.includes('Waiting for WebGL 2'))dialogs.result(message,session.hosted?exit:null);}});if(disposed||!root.isConnected){renderer.dispose();dispose();return;}graphicsBlocked=false;
  stage='controls';controls=createControls({joystick:root.querySelector('[data-joystick]'),thumb:root.querySelector('[data-thumb]'),field,onMove:state.setMovement,onSelect:select,onQuestion:openQuestion,onSkill:useSkill,enabled:()=>state.active()&&!hidden,signal});
  controller=createArenaController({state,draw:renderer.draw,onFrame:view=>{hud.render(state);sceneCues.frame(view);let waveNotice=null;for(const e of state.drainEvents()){sceneCues.event(e);if(e.returned){controls?.release();clearSelectPress();waveNotice=e.letter?'Energy wave · Crystal '+e.letter+' dropped. Returned to start.':'Energy wave · Returned to start.';continue;}if(e.kind==='wraith-wave')hud.announce(e.letter?'Energy wave · Wraith dropped crystal '+e.letter+'.':'Energy wave · Wraith displaced.');else if(e.kind==='wraith-stolen')hud.announce('Wraith · Crystal '+e.letter+' stolen.');else if(e.kind==='wraith-relocated')hud.announce('Wraith · Crystal '+e.letter+' relocated.');else if(e.kind==='wraith-appeared'||e.kind==='wraith-hidden'){/* compact countdown already shows cycle */}else{const source=e.kind==='wave'?'Energy wave':e.kind==='wraith'?'Wraith':'Fireball';hud.announce(e.letter?source+' · Crystal '+e.letter+' dropped.':source+' · Recover and keep moving.');}}if(waveNotice)hud.announce(waveNotice);},onDisconnect:dispose,root});
  ui('question').disabled=ui('collection').disabled=false;dialogs.question(item,state,true);updatePause();controller.start();hud.announce(session.hosted?'Collect crystals inside the marked region and deposit them at the core.':'Sample round · No grade. Collect crystals and deposit them at the core.');
 }catch(e){if(!disposed){graphicsBlocked=true;updatePause();const message=safeArenaMessage(e,stage)+(session.hosted?' Return to Study Standard or restart Preview.':' Restart the local game.');hud.announce(message);dialogs.result(message,session.hosted?exit:null);}}
}
void start();
