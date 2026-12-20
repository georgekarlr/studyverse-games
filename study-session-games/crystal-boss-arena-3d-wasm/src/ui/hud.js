import {QUESTION_CHARGE_REQUIRED} from '../session/encounter-state.js';
function el(tag,cls,text){
  const node=document.createElement(tag);node.className=cls;
  if(text)node.textContent=text;
  return node;
}
function button(text,cls='cb-option'){
  const node=el('button',cls,text);node.type='button';return node;
}
function text(node,value){if(node.textContent!==value)node.textContent=value;}
function meter(label,style,max){
  const root=el('div','cb-meter '+style),number=el('strong',''),bar=el('progress','');
  bar.max=max;bar.value=max;bar.setAttribute('aria-label',label);
  root.append(el('span','',label),number,bar);
  return {root,set(value){
    const rounded=Math.ceil(value);if(rounded!==bar.value)bar.value=rounded;
    text(number,String(rounded));
  }};
}
export function createHud(){
  const root=el('main','cb-root'),canvas=el('canvas','cb-world'),hud=el('div','cb-hud');
  canvas.tabIndex=0;canvas.setAttribute('aria-label','Crystal Boss Arena 3D WASM. Press H for controls.');
  const top=el('div','cb-top'),hero=meter('Vitality','cb-hero',100),boss=meter('Crown Warden','cb-boss',180);
  const menu=button('Ⅱ','cb-menu');menu.setAttribute('aria-label','Pause and open guide');
  top.append(hero.root,boss.root,menu);
  const objective=el('div','cb-objective'),progress=el('span','cb-progress'),charge=el('span','cb-charge');
  objective.append(progress,charge);
  const cue=el('div','cb-cue');
  cue.setAttribute('role','status');
  const joystick=el('div','cb-stick'),thumb=el('span','cb-thumb');
  joystick.append(thumb);joystick.setAttribute('aria-label','Move');
  const buttons=el('div','cb-buttons'),actions={},timers={};
  for(const [name,label,key] of [['guard','Guard','Q'],['blink','Blink','E'],['dash','Dash','Shift'],['attack','Strike','F']]){
    const control=button('','cb-action cb-'+name),hint=el('small','',key);
    control.append(el('span','',label),hint);
    control.setAttribute('aria-label',label+' ('+key+')');
    actions[name]=control;timers[name]=hint;buttons.append(control);
  }
  const finisher=button('Perfect finish','cb-finisher');finisher.hidden=true;
  hud.append(top,objective,cue,joystick,buttons,finisher);
  const overlay=el('div','cb-overlay'),panel=el('section','ba-panel');
  overlay.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.tabIndex=-1;
  overlay.append(panel);
  const loading=el('div','cb-loading','Preparing the arena…');loading.setAttribute('role','status');
  root.append(canvas,hud,overlay,loading);
  function update(view,stats,host,cooldowns){
    hero.set(stats.health);boss.set(stats.guardian);
    text(progress,'Question '+(host.index+1)+' / '+host.total+'  ·  '+(view.rage?'Phase II':'Phase I'));
    text(charge,stats.eligible?'Crown exposed':stats.charge+' / '+QUESTION_CHARGE_REQUIRED+' hits');
    const warn=view.warning;
    const message=warn?(warn.kind==='slam'?'Slam · leave the ring':'Volley · sidestep the marks')
      :!view.inRange?'Move closer to strike':view.guard>0?'Guard active'
      :stats.eligible?'Break the crown':stats.guardian<=1?'Keep striking to study':'';
    text(cue,message);cue.hidden=!message;
    if(cue.dataset.danger!==String(!!warn))cue.dataset.danger=String(!!warn);
    if(finisher.hidden===stats.perfect)finisher.hidden=!stats.perfect;
    for(const [name,key] of [['guard','Q'],['blink','E'],['dash','Shift']]){
      const remaining=cooldowns[name];
      text(timers[name],remaining>0?Math.ceil(remaining)+'s':key);
      if(actions[name].disabled!==(remaining>0))actions[name].disabled=remaining>0;
    }
  }
  function notice(title,body,options){
    panel.className='ba-panel';panel.replaceChildren();
    panel.setAttribute('aria-label',title);
    panel.append(el('div','cb-eyebrow','CRYSTAL  /  BOSS ARENA'),el('h2','',title),el('p','',body));
    const choices=el('div','cb-options');
    for(const [label,action] of options){
      const btn=button(label);btn.addEventListener('click',action);choices.append(btn);
    }
    panel.append(choices);
  }
  return {root,canvas,hud,menu,joystick,thumb,actions,finisher,overlay,panel,loading,update,notice};
}
