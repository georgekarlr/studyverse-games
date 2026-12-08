import {createControls} from '../src/controls.js';

export function runKeyboardChecks(){
  let checks=0,attacks=0,enabled=true;
  const check=(v,message)=>{if(!v)throw Error(message);checks++;};
  const near=(a,b)=>Math.abs(a-b)<.00001;
  const root=document.createElement('div'),stick=document.createElement('div'),thumb=document.createElement('div'),canvas=document.createElement('canvas'),button=document.createElement('button'),field=document.createElement('input'),select=document.createElement('select');
  canvas.tabIndex=0;stick.append(thumb);button.type='button';button.textContent='Attack';field.type='text';root.append(stick,canvas,button,field,select);document.body.append(root);
  const controls=createControls(root,stick,thumb,canvas,{attack:()=>attacks++,canPlay:()=>enabled});
  const key=(target,key,code,type='keydown',extra={})=>{const e=new KeyboardEvent(type,{key,code,bubbles:true,cancelable:true,...extra});target.dispatchEvent(e);return e.defaultPrevented;};
  const down=(target,k,c,extra)=>key(target,k,c,'keydown',extra),up=(target,k,c)=>key(target,k,c,'keyup');
  try{
    canvas.focus();
    for(const [k,c,x,z] of [['w','KeyW',0,-1],['a','KeyA',-1,0],['s','KeyS',0,1],['d','KeyD',1,0],['ArrowUp','ArrowUp',0,-1],['ArrowLeft','ArrowLeft',-1,0],['ArrowDown','ArrowDown',0,1],['ArrowRight','ArrowRight',1,0]]){
      check(down(canvas,k,c),c+' consumed in arena');const v=controls.read(0);check(near(v.x,x)&&near(v.z,z),c+' direction');up(canvas,k,c);check(near(controls.read(0).x,0)&&near(controls.read(0).z,0),c+' release');
    }
    down(canvas,'w','KeyW');down(canvas,'d','KeyD');let v=controls.read(0);check(near(Math.hypot(v.x,v.z),1)&&v.x>0&&v.z<0,'Diagonal normalized');up(canvas,'w','KeyW');up(canvas,'d','KeyD');
    down(canvas,' ','Space');up(canvas,' ','Space');down(canvas,'f','KeyF');check(attacks===2,'Space and F attack');down(canvas,'f','KeyF',{repeat:true});check(attacks===2,'Held attack does not repeat');up(canvas,'f','KeyF');
    button.focus();down(button,'w','KeyW');check(controls.read(0).z<0,'Movement after button focus');up(button,'w','KeyW');
    check(!down(button,' ','Space')&&attacks===2,'Native focused button Space preserved');up(button,' ','Space');down(button,'f','KeyF');up(button,'f','KeyF');check(attacks===3,'F works with button focus');
    down(button,'d','KeyD');field.focus();check(near(controls.read(0).x,0),'Editing clears held movement');
    check(!down(field,'w','KeyW')&&!down(field,'f','KeyF')&&!down(field,' ','Space')&&attacks===3,'Text input untouched');
    select.focus();check(!down(select,'ArrowDown','ArrowDown'),'Select arrow navigation untouched');
    canvas.focus();check(!down(canvas,'f','KeyF',{ctrlKey:true})&&!down(canvas,'f','KeyF',{isComposing:true})&&attacks===3,'Browser shortcut and composition untouched');
    down(canvas,'q','KeyQ');v=controls.read(.1);check(v.orbit>0,'Q camera rotation');up(canvas,'q','KeyQ');down(canvas,'e','KeyE');check(controls.read(.1).orbit<v.orbit,'E camera rotation');up(canvas,'e','KeyE');
    down(canvas,'w','KeyW');enabled=false;check(near(controls.read(0).z,0),'Host pause clears held movement');
    check(!down(canvas,'f','KeyF')&&attacks===3,'No attack during pause');
    enabled=true;down(canvas,'w','KeyW',{repeat:true});check(near(controls.read(0).z,0),'Held repeat after pause ignored');up(canvas,'w','KeyW');down(canvas,'w','KeyW');check(controls.read(0).z<0,'Fresh press after resume works');
    window.dispatchEvent(new Event('blur'));check(near(controls.read(0).z,0),'Blur clears keys');
    down(canvas,'w','KeyW');controls.dispose();check(near(controls.read(0).z,0),'Disposal clears keys');down(canvas,'f','KeyF');check(attacks===3,'Disposal removes handlers');
  }finally{controls.dispose();root.remove();}
  return {checks,attacks};
}
