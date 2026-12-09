import {createArenaHud,createCameraAnchor,createEncounterStatus,renderArenaDetails} from '../src/arena-ux.js';
import {createArenaCamera,createCameraPanel} from '../src/arena-camera.js';
import {createScene} from '../src/scene.js';
import {PLAYER_COMBO} from '../src/arena-combo.js';
import {FAMILIAR_TYPES} from '../src/arena-familiars.js';
import {createArenaSkills,createSkillBar} from '../src/arena-skills.js';
export function runArenaUxChecks(){
  let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
  const stage=document.createElement('div');stage.className='ba-root';stage.style.cssText='width:360px;height:640px;';document.body.append(stage);
  const hud=createArenaHud();stage.append(hud.root);
  const v={health:75,guardian:120,maximum:180,power:1.2,relaxed:false,eligible:false,charge:2,phase:'arena'};
  try{
    hud.update(v,null);check(hud.root.textContent.includes('Preparing study session'),'Loading label');check(hud.root.querySelector('.ba-ux-mode').textContent==='SESSION','No invented mode during loading');
    const s={answeredCount:2,total:5,encounter:{mode:'mastery',pass:2,mastered:1,gradedTotal:4}};
    hud.update(v,s);check(hud.root.textContent.includes('2 / 5 studied'),'Public progress');check(hud.root.textContent.includes('Pass 2 · 1 / 4 mastered'),'Mastery details preserved');
    check(hud.root.querySelectorAll('.ba-ux-dot.filled').length===2,'Charge count');check(hud.root.querySelector('[role=meter]').getAttribute('aria-valuenow')==='75','Accessible vitality meter');
    check(hud.root.getBoundingClientRect().right<=stage.getBoundingClientRect().right,'Portrait HUD fits width');
    hud.update({...v,phase:'question'},s);check(hud.root.querySelector('[role=status]').textContent==='Answer the study question','Question status');
    hud.update({...v,eligible:true},s);check(hud.root.querySelector('.ba-ux-charge').hidden,'Completed charge hidden');
    hud.update({...v,relaxed:true},s);check(hud.root.textContent.includes('no vitality loss'),'Relaxed mode status');
    const live=createEncounterStatus();const sk={phase:2,difficulty:'Hard',summons:[{kind:'Astral Wisp',health:1,maximum:2,state:'roam'}],guardianCooldowns:{orb:2,shield:0}};live.update(sk,{kind:'orb_warning',index:1,total:3});check(live.root.textContent.includes('1 familiar')&&live.root.textContent.includes('1/3'),'Compact status and sequence');live.update(sk,{kind:'idle'});check(live.root.querySelector('[role=status]').hidden,'No stale warning');const details=renderArenaDetails(sk);check(details.textContent.includes('Astral Wisp 1/2')&&details.textContent.includes('Magic orb'),'Optional details preserve information');
    const cam=createCameraAnchor();check(cam.update({x:0,z:0},0,false).x===0,'Camera initializes');
    const p=cam.update({x:2,z:0},.05,false);check(p.x>0&&p.x<2,'Camera follows smoothly');check(cam.update({x:4,z:1},.05,true).x===4,'Reduced motion removes camera lag');cam.reset();check(cam.update({x:1,z:2},0,false).z===2,'Internal anchor initialization');
    const settings=createArenaCamera();let closes=0;const panel=createCameraPanel(settings,()=>{closes++;panel.close();});stage.append(panel.root);panel.open();const distance=panel.root.querySelector('[aria-label="Camera distance"]');distance.value='150';distance.dispatchEvent(new Event('input'));check(settings.view().distance===150,'Camera distance updates');panel.root.querySelector('button').click();check(closes===1&&panel.root.hidden,'Camera panel closes');panel.open();check(distance.value==='150','Camera adjustment retained on reopen');panel.root.remove();
    const skill=createArenaSkills({player:{x:0,z:0,heading:0},boss:{x:0,z:5}}),bar=createSkillBar(id=>skill.use(id));stage.append(bar.root);bar.update(skill.view(),false);const energy=bar.root.querySelector('[role=progressbar]'),ascend=bar.root.querySelector('[data-skill=awakening]');check(energy.getAttribute('aria-valuenow')==='0'&&ascend.disabled,'Ascension initially locked');for(let i=0;i<3;i++)skill.reward({isCorrect:true,score:1});bar.update(skill.view(),false);check(energy.getAttribute('aria-valuenow')==='100'&&!ascend.disabled,'Ascension ready at full energy');ascend.click();bar.update(skill.view(),false);check(ascend.classList.contains('active')&&bar.root.querySelector('.ba-ability-active').textContent.includes('Aegis'),'Both active durations visible');skill.receive(5);bar.update(skill.view(),false);check(bar.root.querySelector('.ba-ability-notice').textContent.includes('protected'),'Blocked feedback');bar.root.remove();
    const canvas=document.createElement('canvas');canvas.style.cssText='width:360px;height:640px';stage.append(canvas);
    const renderer=createScene(canvas,message=>{throw Error(message);});
    try{
      const gl=canvas.getContext('webgl2'),signatures=new Set();
      const camera=createArenaCamera().view();
      for(let i=0;i<PLAYER_COMBO.length;i++){
        const stageData=PLAYER_COMBO[i];
        renderer.render({player:{x:0,z:2.8,heading:Math.PI},boss:{x:0,z:0,heading:0},t:0,camera,moving:0,bossMoving:0,reducedMotion:true,swing:{index:i,progress:stageData.mark/stageData.duration}},{quality:'Low',eligible:false});
        const data=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
        let hash=2166136261;for(let j=0;j<data.length;j+=4)hash=Math.imul(hash^data[j]^data[j+1]<<8^data[j+2]<<16,16777619);
        check(gl.getError()===gl.NO_ERROR,'WebGL draws combo stage '+(i+1));signatures.add(hash>>>0);
      }
      check(signatures.size===5,'Five rendered fantasy poses have distinct pixels');
      const creaturePixels=new Set();for(const kind of FAMILIAR_TYPES){renderer.render({player:{x:0,z:2.8,heading:Math.PI},boss:{x:0,z:0,heading:0},t:0,camera,moving:0,bossMoving:0,reducedMotion:true,summons:[{kind,x:1.6,z:3,age:1,gait:.2,heading:0,state:'roam',health:2,maximum:3}]},{quality:'Low',eligible:false});const pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let hash=2166136261;for(let i=0;i<pixels.length;i+=4)hash=Math.imul(hash^pixels[i]^pixels[i+1]<<8^pixels[i+2]<<16,16777619);creaturePixels.add(hash>>>0);check(gl.getError()===gl.NO_ERROR,'Familiar renders: '+kind);}check(creaturePixels.size===3,'Three distinct rendered familiar models');
      const abilityPixels=new Set();for(const effect of [{},{barrier:3,blockedFlash:.2},{awaken:6},{awaken:6,barrier:3}]){renderer.render({player:{x:0,z:2.8,heading:Math.PI},boss:{x:0,z:0,heading:0},t:0,camera,moving:0,bossMoving:0,reducedMotion:true,...effect},{quality:'Low',eligible:false});const pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let hash=2166136261;for(let i=0;i<pixels.length;i+=4)hash=Math.imul(hash^pixels[i]^pixels[i+1]<<8^pixels[i+2]<<16,16777619);abilityPixels.add(hash>>>0);check(gl.getError()===gl.NO_ERROR&&gl.getParameter(gl.DEPTH_WRITEMASK)&&!gl.isEnabled(gl.BLEND),'Ability rendering restores GL state');}check(abilityPixels.size===4,'Distinct normal, protected, ascended and combined visuals');
    }finally{renderer.dispose();canvas.remove();}
  }finally{stage.remove();}
  return {checks};
}
