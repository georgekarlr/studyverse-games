// Presentation only: no changes to encounter outcomes or trusted session state.
export function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
export function action(label,fn,cls=''){const e=node('button',cls,label);e.type='button';e.addEventListener('click',fn);return e;}
function updateText(e,v){if(e.textContent!==v)e.textContent=v;}
function meter(name,cls){
  const root=node('section','ba-ux-meter '+cls),top=node('div','ba-ux-meter-top'),label=node('strong','',name),value=node('span',''),track=node('div','ba-ux-track'),fill=node('span','ba-ux-fill'),detail=node('small','ba-ux-muted');
  top.append(label,value);track.append(fill);root.append(top,track,detail);
  track.setAttribute('role','meter');track.setAttribute('aria-label',name);track.setAttribute('aria-valuemin','0');
  let last='';
  return {root,set(n,max,caption){const number=Math.ceil(Math.max(0,Math.min(max,n))),signature=[number,max,caption].join('|');if(last===signature)return;last=signature;fill.style.width=(max?number/max*100:0)+'%';track.setAttribute('aria-valuemax',String(max));track.setAttribute('aria-valuenow',String(Math.round(number)));updateText(value,Math.ceil(number)+' / '+max);updateText(detail,caption);}};
}
export function createArenaHud(){
  const root=node('div','ba-ux-hud'),health=meter('Hero vitality','hero'),guardian=meter('Celestial guardian','guardian');
  const objective=node('section','ba-ux-objective'),top=node('div','ba-ux-objective-top'),mode=node('span','ba-ux-mode','Session'),progress=node('span','ba-ux-progress'),title=node('strong','ba-ux-objective-title','Prepare to study'),charge=node('div','ba-ux-charge'),label=node('span','ba-ux-muted','Question charge'),dots=Array.from({length:3},()=>node('span','ba-ux-dot'));
  charge.setAttribute('role','img');charge.append(label,...dots);top.append(mode,progress);const mastery=node('span','ba-ux-muted');objective.append(top,title,mastery,charge);
  const live=node('p','ba-ux-sr');live.setAttribute('role','status');live.setAttribute('aria-live','polite');
  root.append(health.root,guardian.root,objective,live);let previous='';
  return {root,update(v,s){
    const e=s?.encounter,available=Boolean(e);
    health.set(v.health,100,v.relaxed?'Relaxed mode · no vitality loss':'Power ×'+v.power.toFixed(1));
    guardian.set(v.guardian,v.maximum,v.eligible?'Study requirement complete':'Study shield active');
    updateText(mode,!available?'SESSION':e.mode==='mastery'?'MASTERY':'COMPLETION');
    mastery.hidden=!available||e.mode!=='mastery';if(!mastery.hidden)updateText(mastery,'Pass '+e.pass+' · '+e.mastered+' / '+e.gradedTotal+' mastered');
    updateText(progress,available?s.answeredCount+' / '+s.total+' studied':'Connecting…');
    const text=!available?'Preparing study session':v.phase==='question'?'Answer the study question':v.phase==='feedback'?'Review your response':v.phase==='recover'?'Recover and continue':v.phase==='victory'?'Study requirement resolved':v.eligible?'Study requirement complete':'Build question charge';
    updateText(title,text);
    charge.setAttribute('aria-label','Question charge '+v.charge+' of 3');dots.forEach((d,i)=>d.classList.toggle('filled',i<v.charge));
    charge.hidden=v.eligible;
    if(previous!==text){previous=text;updateText(live,text);}
  }};
}
export function createCameraAnchor(){
  let position=null;
  return {reset(){position=null;},update(point,dt,reduced){
    if(!position||reduced){position={x:point.x,z:point.z};}
    else{const a=1-Math.exp(-14*Math.max(0,Math.min(.1,dt||0)));position.x+=(point.x-position.x)*a;position.z+=(point.z-position.z)*a;}
    return {...position};
  }};
}
