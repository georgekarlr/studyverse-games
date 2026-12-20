import {physics} from '../../visibility.js';
import {createPlayerMobility} from './player-mobility.js';
import {CAST_COMBO,CAST_BUFFER,CAST_RESET} from './attack-combo.js';

const reach=6.4;
const safeRadius=3.15;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createDuel(encounter,sound){
  const layout={radius:11,start:{x:0,z:3.5}};
  const hero=createPlayerMobility(layout.start,9.6),player=hero.player;
  const boss={x:0,z:-1.5,heading:0,gait:0};
  const bolts=[];
  let elapsed=0,recovery=0,flash=0,turn=0,next=2.6,warning=null,impact=null;
  let cast=null,queued=false,lastCast=-10,combo=0,guard=0,guardWait=0;
  const rage=()=>encounter.guardianRatio()<=.5;
  const inRange=()=>distance(player,boss)<=reach;

  function strike(){
    if(encounter.phase()!=='arena')return;
    if(cast){
      if(cast.duration-cast.age<=CAST_BUFFER)queued=true;
      return;
    }
    if(!inRange())return;
    if(elapsed-lastCast>CAST_RESET)combo=0;
    if(!player.skill)player.heading=Math.atan2(boss.x-player.x,boss.z-player.z);
    cast={from:{x:player.x,z:player.z},to:{x:boss.x,z:boss.z},age:0,
      combo,duration:CAST_COMBO[combo].duration};
    lastCast=elapsed;
    combo=(combo+1)%CAST_COMBO.length;
    sound('pickup');
  }
  function skill(kind){
    if(kind==='guard'){
      if(guardWait>0)return;
      guard=1.25;guardWait=6;sound('deposit');
    }else if(hero.use(kind))sound(kind);
  }
  function damage(amount){
    if(guard>0||player.protected||recovery>0)return;
    recovery=1;
    encounter.drain(0,amount);
    sound('impact');
  }
  function windUp(){
    const slam=turn++%2===0;
    const duration=rage()?.94:1.25;
    warning={kind:slam?'slam':'volley',left:duration,duration,
      angle:Math.atan2(player.x-boss.x,player.z-boss.z),radius:safeRadius};
    sound(slam?'wave':'orb');
  }
  function unleash(){
    const w=warning;
    warning=null;
    if(w.kind==='slam'){
      impact={x:boss.x,z:boss.z,left:.36};
      if(distance(player,boss)<=w.radius)damage(18);
    }else{
      const spread=rage()?2:1,speed=rage()?6.5:5.4;
      for(let i=-spread;i<=spread;i++){
        const angle=w.angle+i*.33;
        bolts.push({age:0,x:boss.x,z:boss.z,dx:Math.sin(angle)*speed,dz:Math.cos(angle)*speed,angle});
      }
    }
    next=rage()?1.65:2.3;
  }
  function step(dt,capture){
    capture(player,boss);
    elapsed+=dt;hero.step(dt);
    guard=Math.max(0,guard-dt);guardWait=Math.max(0,guardWait-dt);
    recovery=Math.max(0,recovery-dt);flash=Math.max(0,flash-dt);
    if(impact&&(impact.left-=dt)<=0)impact=null;
    if(cast){
      cast.age+=dt;
      if(cast.age>=cast.duration){
        const heavy=cast.combo===4;
        cast=null;flash=.14;sound('impact');
        encounter.hit(heavy?1.65:1);
        const repeat=queued;queued=false;
        if(encounter.phase()!=='arena')return;
        if(repeat)strike();
      }
    }
    if(warning){
      warning.left-=dt;
      if(warning.left<=0)unleash();
    }else{
      boss.heading=Math.atan2(player.x-boss.x,player.z-boss.z);
      const d=distance(player,boss);
      const speed=(rage()?2.25:1.55)*dt;
      if(d>1.85){
        boss.x+=Math.sin(boss.heading)*speed;
        boss.z+=Math.cos(boss.heading)*speed;
        boss.gait+=speed*3;
      }
      if((next-=dt)<=0)windUp();
    }
    // Resolve overlap by nudging the guardian inward, never trapping the hero at the rim.
    const gap=distance(player,boss);
    if(gap<1.45&&!warning&&!player.skill){
      const a=gap>.001?Math.atan2(player.x-boss.x,player.z-boss.z):boss.heading;
      boss.x=player.x-Math.sin(a)*1.45;boss.z=player.z-Math.cos(a)*1.45;
    }
    const r=Math.hypot(boss.x,boss.z);
    if(r>8.1){boss.x*=8.1/r;boss.z*=8.1/r;}
    if(bolts.length)stepBolts(dt);
  }
  function stepBolts(dt){
    // Six doubles per orb. The scalar and SIMD builds share this layout.
    const {kernel,data}=physics();
    for(let i=0;i<bolts.length;i++){
      const b=bolts[i],at=i*6;
      data[at]=b.x;data[at+1]=b.z;data[at+2]=b.dx;data[at+3]=b.dz;data[at+4]=b.age;
    }
    kernel.orbs(bolts.length,dt,player.x,player.z);
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i],at=i*6;
      b.x=data[at];b.z=data[at+1];b.age=data[at+4];
      if(data[at+5]===2)damage(12);
      if(data[at+5]||Math.hypot(b.x,b.z)>11)bolts.splice(i,1);
    }
  }
  function resumeRound(){
    bolts.length=0;warning=null;next=2.1;recovery=.85;queued=false;
  }
  function view(){
    return {layout,elapsed,player:hero.view(),boss,bolts,warning,impact,recovery,guard,
      flash:flash>0,rage:rage(),inRange:inRange(),phase:encounter.phase(),
      pulse:cast?{...cast,progress:cast.age/cast.duration}:null};
  }
  return {layout,view,step,strike,skill,resumeRound,move:hero.setMovement,
    halt(){hero.halt();queued=false;},cooldowns:()=>({...hero.cooldowns(),guard:guardWait})};
}
