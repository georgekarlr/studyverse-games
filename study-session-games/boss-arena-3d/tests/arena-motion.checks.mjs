import {createArenaMotion,sceneryObstructsView} from '../src/arena-motion.js';
import {guardianPacing} from '../src/arena-difficulty.js';
import {PLAYER_COMBO} from '../src/arena-combo.js';

export function runArenaMotionChecks(){
  let checks=0;
  const check=(value,message)=>{if(!value)throw Error(message);checks++;};
  check(sceneryObstructsView({x:0,z:12},{x:0,z:13},{x:0,z:4}),'Foreground column occludes hero');
  check(!sceneryObstructsView({x:4,z:12},{x:0,z:13},{x:0,z:4}),'Side column stays visible');
  check(!sceneryObstructsView({x:0,z:-12},{x:0,z:13},{x:0,z:4}),'Far column stays visible');
  const p={x:0,z:3,heading:0},b={x:0,z:0,heading:0};
  let hits=0,effects=0;
  const m=createArenaMotion({player:p,boss:b,onHit:()=>{hits++;return true;},onDamage:()=>{effects++;return true;}});
  const tick=(n,input={x:0,z:0})=>{for(let i=0;i<n;i++)m.step(.05,input);};
  check(m.attack(),'First input begins casting');check(m.attack()&&!m.attack(),'One buffered input only');
  for(let i=0;i<PLAYER_COMBO.length;i++){
    check(m.view().combo===i+1,'Distinct stage '+(i+1));
    if(i>0&&i<PLAYER_COMBO.length-1)check(m.attack()&&!m.attack(),'One buffered follow-up');
    let guard=0;while(m.view().combo===i+1&&guard++<30)tick(1);
    check(guard<30&&hits===i+1,'Each stage registers exactly once');
  }
  check(!m.view().swing&&!m.view().comboQueued,'Five-stage sequence ends cleanly');
  m.resetActions();
  const before={...p};tick(7,{x:1,z:0});tick(7,{x:0,z:-1});check(p.x>before.x&&p.z<before.z,'Free-direction movement travels a curve without a dodge action');
  check(Math.hypot(p.x,p.z)<=10.3,'Movement remains in arena');check(m.view().heroGaitPhase>0,'Hero gait follows movement');
  const noInput={x:0,z:0};
  const make=(difficulty='Normal',z=8)=>{
    const player={x:0,z,heading:0},boss={x:0,z:0,heading:0};let effects=0,used=0;
    const motion=createArenaMotion({player,boss,onHit:()=>true,onDamage:()=>{effects++;return true;},guardianUsed:()=>{used++;},getPacing:()=>guardianPacing(difficulty)});
    const step=(n,input=noInput)=>{for(let i=0;i<n;i++)motion.step(.05,input);};
    const until=(predicate,limit=200)=>{for(let i=0;i<limit;i++){if(predicate())return;step(1);}throw Error('State did not arrive: '+JSON.stringify(motion.view().guardianAction));};
    return {player,boss,motion,step,until,effects:()=>effects,used:()=>used};
  };
  const far=make();far.step(5);check(far.boss.z>.8&&far.motion.view().bossMoving>0,'Faster guardian locomotion');check(far.motion.view().gaitPhase>0,'Gait follows movement distance');
  far.until(()=>far.motion.view().guardianAction.kind==='orb_warning');
  check(far.motion.view().guardianAction.total===2,'Normal magical sequence has two actions');
  const firstTarget=far.motion.view().guardianAction.target;far.step(2,{x:1,z:0});check(far.motion.view().guardianAction.target.x>firstTarget.x,'Early warning follows avatar');
  far.until(()=>far.motion.view().guardianAction.locked);
  const fixed=far.motion.view().guardianAction.target;far.step(2,{x:1,z:0});check(JSON.stringify(far.motion.view().guardianAction.target)===JSON.stringify(fixed),'Locked cue stays fixed');
  far.until(()=>far.motion.view().projectiles.length>0);
  const orb=far.motion.view().projectiles[0];far.step(1);const later=far.motion.view().projectiles[0];check(Math.abs(Math.hypot(later.x-orb.x,later.z-orb.z)-.3)<.0001,'Normal orb moves at configured game speed');
  far.until(()=>far.motion.view().guardianAction.index===2&&far.motion.view().guardianAction.kind==='orb_warning');
  check(far.used()===1,'Chain consumes one guardian cooldown');
  far.until(()=>far.motion.view().guardianAction.kind==='idle');check(far.used()===1,'Sequence ends with recovery');
  far.motion.resetActions();check(!far.motion.view().projectiles.length&&!far.motion.view().swing&&far.motion.view().guardianAction.kind==='idle','Reset clears transient sequence');
  for(const [name,count] of [['Relaxed',1],['Normal',2],['Hard',3],['Legendary',4]]){
    const close=make(name,2.8);close.until(()=>close.motion.view().guardianAction.kind==='smash_warning');
    check(close.motion.view().guardianAction.total===count,name+' sequence length');
    close.until(()=>close.motion.view().guardianAction.kind==='idle');
    check(close.effects()===count,name+' single abstract pulse per cue');
    check(close.used()===1,name+' cooldown per sequence');
  }
  const slow=make('Relaxed'),fast=make('Legendary');slow.step(5);fast.step(5);check(fast.boss.z>slow.boss.z,'Difficulty changes pursuit pace');
  const stop={x:0,z:2.8,heading:0},other={x:0,z:0,heading:0};let stoppedHits=0;
  const boundary=createArenaMotion({player:stop,boss:other,onHit:()=>{stoppedHits++;return false;},onDamage:()=>true});
  boundary.attack();boundary.attack();for(let i=0;i<6;i++)boundary.step(.05,noInput);
  check(stoppedHits===1&&!boundary.view().swing&&!boundary.view().comboQueued&&boundary.view().projectiles.length===0,'Study boundary clears active effects');
  const stationary=make();stationary.step(100);check(stationary.effects()>0,'Stationary avatar can receive magical effect');
  return {checks};
}
