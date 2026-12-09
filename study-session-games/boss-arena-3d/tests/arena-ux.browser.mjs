import {createArenaHud,createCameraAnchor} from '../src/arena-ux.js';
import {createArenaCamera,createCameraPanel} from '../src/arena-camera.js';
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
    const cam=createCameraAnchor();check(cam.update({x:0,z:0},0,false).x===0,'Camera initializes');
    const p=cam.update({x:2,z:0},.05,false);check(p.x>0&&p.x<2,'Camera follows smoothly');check(cam.update({x:4,z:1},.05,true).x===4,'Reduced motion removes camera lag');cam.reset();check(cam.update({x:1,z:2},0,false).z===2,'Internal anchor initialization');
    const settings=createArenaCamera();let closes=0;const panel=createCameraPanel(settings,()=>{closes++;panel.close();});stage.append(panel.root);panel.open();const distance=panel.root.querySelector('[aria-label="Camera distance"]');distance.value='150';distance.dispatchEvent(new Event('input'));check(settings.view().distance===150,'Camera distance updates');panel.root.querySelector('button').click();check(closes===1&&panel.root.hidden,'Camera panel closes');panel.open();check(distance.value==='150','Camera adjustment retained on reopen');panel.root.remove();
  }finally{stage.remove();}
  return {checks};
}
