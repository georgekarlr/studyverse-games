// Fictional game-space movement, animations and abstract vitality effects.
// The trusted study controller continues to own answers and victory eligibility.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const bound=(a,r)=>{const d=Math.hypot(a.x,a.z);if(d>r){a.x*=r/d;a.z*=r/d;}};
const unit=n=>Math.max(0,Math.min(1,n));
const COMBO=[{duration:.55,mark:.27},{duration:.58,mark:.30},{duration:.72,mark:.40}];
export function sceneryObstructsView(point,eye,target,radius=1.25){
  const dx=target.x-eye.x,dz=target.z-eye.z,length=dx*dx+dz*dz;
  if(!length)return distance(point,eye)<radius;
  const t=unit(((point.x-eye.x)*dx+(point.z-eye.z)*dz)/length);
  return Math.hypot(point.x-eye.x-t*dx,point.z-eye.z-t*dz)<radius;
}
export function createArenaMotion({player,boss,onHit,onDamage,guardianReady=()=>true,guardianUsed=()=>{}}){
  let swing=null,combo=0,gap=0,queued=false,moving=0,bossMoving=0,projectiles=[],pattern=0;
  let guardian={kind:'idle',elapsed:0,duration:1.3,target:null};
  function idle(){guardian={kind:'idle',elapsed:0,duration:1.3,target:null};}
  function begin(index){combo=index;swing={index,elapsed:0,registered:false,...COMBO[index]};queued=false;}
  function attack(){if(swing){if(swing.elapsed>=swing.mark*.65&&swing.index<2)queued=true;return false;}begin(gap>0?(combo+1)%3:0);return true;}
  function resetActions(){swing=null;queued=false;combo=0;gap=0;projectiles=[];moving=0;bossMoving=0;idle();}
  function startGuardian(kind,duration){guardian={kind,duration,elapsed:0,target:{x:player.x,z:player.z}};boss.heading=heading(boss,player);}
  function follow(dt){
    const range=distance(player,boss);
    boss.heading=heading(boss,player);
    if(range<=2.8)return;
    const amount=Math.min(range-2.8,dt*1.65);
    boss.x+=Math.sin(boss.heading)*amount;
    boss.z+=Math.cos(boss.heading)*amount;
    bound(boss,8.8);bossMoving=amount>0?1:0;
  }
  function view(){return {moving,bossMoving,combo:swing?swing.index+1:0,
    swing:swing?{index:swing.index,progress:unit(swing.elapsed/swing.duration)}:null,
    guardianAction:{kind:guardian.kind,progress:unit(guardian.elapsed/guardian.duration),target:guardian.target?{...guardian.target}:null,locked:guardian.locked===true},
    projectiles:projectiles.map(p=>({x:p.x,z:p.z}))};}
  function step(dt,input){
    dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0));
    const dx=Number.isFinite(input.x)?input.x:0,dz=Number.isFinite(input.z)?input.z:0,n=Math.max(1,Math.hypot(dx,dz));
    moving=Math.min(1,Math.hypot(dx,dz));player.x+=dx/n*dt*4.2;player.z+=dz/n*dt*4.2;bound(player,10.3);
    if(moving>.04&&!swing)player.heading=Math.atan2(dx,dz);
    if(swing){
      player.heading=heading(player,boss);swing.elapsed+=dt;
      if(!swing.registered&&swing.elapsed>=swing.mark){swing.registered=true;if(distance(player,boss)<=3.25&&onHit()===false){resetActions();return;}}
      if(swing.elapsed>=swing.duration){if(queued&&swing.index<2)begin(swing.index+1);else{swing=null;queued=false;gap=.45;}}
    }else gap=Math.max(0,gap-dt);
    bossMoving=0;guardian.elapsed+=dt;
    if(guardian.kind==='idle'){
      follow(dt);
      const range=distance(player,boss);
      if(guardian.elapsed>=guardian.duration){const kind=range<3.65&&pattern%2===0?'smash_warning':'orb_warning';const key=kind==='smash_warning'?'smash':'orb';if(guardianReady(key)){pattern++;guardianUsed(key);startGuardian(kind,kind==='smash_warning'?.95:.85);}else if(guardianReady(key==='orb'?'smash':'orb')&&range<3.65){const other=key==='orb'?'smash':'orb';pattern++;guardianUsed(other);startGuardian(other==='smash'?'smash_warning':'orb_warning',other==='smash'?.95:.85);}}
    }else if(guardian.kind==='orb_warning'||guardian.kind==='smash_warning'){
      // Follow the player visually during the early warning, then keep the
      // marker fixed so ordinary movement can avoid the effect. No homing.
      if(!guardian.locked){
        guardian.target={x:player.x,z:player.z};boss.heading=heading(boss,guardian.target);
        if(guardian.elapsed>=guardian.duration*.6)guardian.locked=true;
      }
      if(guardian.elapsed>=guardian.duration){
        if(guardian.kind==='orb_warning'){
          const a=heading(boss,guardian.target);projectiles.push({x:boss.x+Math.sin(a)*1.45,z:boss.z+Math.cos(a)*1.45,dx:Math.sin(a),dz:Math.cos(a),age:0});
          guardian={kind:'orb_release',elapsed:0,duration:.5,target:null};
        }else{
          guardian={kind:'smash_effect',elapsed:0,duration:.52,target:null};
          if(distance(player,boss)<3.15&&onDamage(10)===false){resetActions();return;}
        }
      }
    }else if(guardian.kind==='orb_release'||guardian.kind==='smash_effect'){
      // The readable recovery pose is followed by normal pursuit.
      if(guardian.elapsed>=guardian.duration)idle();
    }
    const separation=distance(player,boss);
    if(separation<1.65){const a=separation>.0001?heading(boss,player):0;player.x=boss.x+Math.sin(a)*1.65;player.z=boss.z+Math.cos(a)*1.65;bound(player,10.3);}
    for(const p of projectiles){
      p.age+=dt;p.x+=p.dx*2.75*dt;p.z+=p.dz*2.75*dt;
      if(p.age>8||Math.hypot(p.x,p.z)>12){p.remove=true;continue;}
      if(distance(p,player)<.7){p.remove=true;if(onDamage(7)===false){resetActions();return;}}
    }
    projectiles=projectiles.filter(p=>!p.remove).slice(-6);
  }
  return {attack,step,view,resetActions};
}
