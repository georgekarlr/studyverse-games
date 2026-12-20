import {DECOR} from '../../scenery-data.js';
import {createHeroPlayback} from './animation-playback.js';

const white=[1,1,1],amber=[1.6,.76,.22],ice=[.38,1.1,1.6],danger=[1.9,.34,.23];
const colors=[ice,[1,.5,1.4],ice,[1,.5,1.4],amber];
function object(mesh,x,y,z,angle=0,sx=1,sy=1,sz=1,extra){
  return {mesh,x,y,z,angle,sx,sy,sz,color:white,glow:0,...extra};
}
export function createTemple(layout){
  const arena=[object('platform11',0,0,0),object('goldRing',0,0,0,0,9.75,1,9.75)];
  for(const [mesh,dx,dz,offset,angle] of DECOR){
    const r=layout.radius+offset;
    arena.push(object(mesh==='floorSeal'?'floorSealLow':mesh,dx*r,0,dz*r,angle));
  }
  return arena;
}
export function createAssetPresentation(){
  const hero=createHeroPlayback(),commands=[];
  function add(...args){commands.push(object(...args));}
  return {frame(v,reduced){
    commands.length=0;
    const p=v.player,b=v.boss,t=v.elapsed,w=v.warning;
    const tint=w?danger:v.rage?amber:ice;
    add('shadow',p.x,.008,p.z,0,.52,1,.34);
    add('heroLow',p.x,0,p.z,p.heading,1,1,1,{hero:hero.frame(v,reduced)});
    if(v.phase!=='victory'){
      const size=1.92;
      add('shadow',b.x,.01,b.z,0,1.25,1,1.08);
      add('golemLow',b.x,0,b.z,b.heading,size,size,size,{
        golem:{gait:b.gait,reduced,flash:v.flash},color:tint,glow:w?.22:0});
      // Orbiting crystal diadem remains a phase cue with motion disabled.
      for(let i=0;i<3;i++){
        const a=i*Math.PI*2/3+(reduced?0:t*.9);
        add('sessionCollectible',b.x+.52*Math.sin(a),2.86,b.z+.52*Math.cos(a),
          a,.44,.58,.44,{color:tint,glow:.55});
      }
      if(v.inRange)add('target',b.x,.02,b.z,0,1.55,1,1.55);
    }
    if(w){
      if(w.kind==='slam'){
        const r=w.radius;
        add('waveBoundary',b.x,.03,b.z,0,r,1,r,{color:danger,glow:.46});
        const inner=reduced?r*.7:r*(1-w.left/w.duration);
        if(inner>.02)add('waveBoundary',b.x,.03,b.z,0,inner,1,inner,{color:amber,glow:.35});
      }else{
        const n=v.rage?2:1;
        for(let i=-n;i<=n;i++){
          const a=w.angle+i*.33;
          for(let j=2;j<=6;j+=2)add('goldRing',b.x+j*Math.sin(a),.025,b.z+j*Math.cos(a),
            0,.18,1,.18,{color:danger,glow:.48});
        }
      }
    }
    for(const orb of v.bolts)add('fireballReducedLow',orb.x,0,orb.z,orb.angle,1,1,1,{color:danger});
    if(v.impact)add('hazardImpact',v.impact.x,0,v.impact.z,0,2,1,2,
      {clip:reduced?'reduced':'base',time:1-v.impact.left/.36});
    for(const e of p.effects)add(e.kind+'Effect'+(reduced?'Reduced':''),e.x,0,e.z,0,1,1,1,{time:1-e.remaining/e.life});
    if(!reduced&&p.skill==='dash')add('dashTrail',p.x,0,p.z,p.heading);
    if(p.protected||v.guard>0||v.recovery>0)add('protection',p.x,0,p.z);
    const pulse=v.pulse;
    if(pulse){
      const f=reduced?1:pulse.progress,color=colors[pulse.combo];
      add('pulseLow',pulse.from.x+(pulse.to.x-pulse.from.x)*f,0,pulse.from.z+(pulse.to.z-pulse.from.z)*f,0,1,1,1,{color});
      add('pulseImpact',pulse.to.x,0,pulse.to.z,0,1,1,1,{time:f,color});
    }
    return commands;
  }};
}
