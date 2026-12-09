import {renderQuestion} from '../src/questions.js';
import {createStudyFlow} from '../src/study-flow.js';
import {createEncounter} from '../src/encounter-state.js';
import {renderSession} from '../src/main.js';

/** Manual browser regression, using public synthetic items and a disposable mock
 * host. Run inside an opaque allow-scripts iframe; never use study library data. */
export async function runStudyFlowBrowserTests(){
  let checks=0;
  const check=(value,message)=>{if(!value)throw Error(message);checks++;};
  const equal=(actual,expected,message)=>check(JSON.stringify(actual)===JSON.stringify(expected),message+' ('+JSON.stringify(actual)+')');
  const button=(root,label)=>Array.from(root.querySelectorAll('button')).find(b=>b.textContent===label)||Array.from(root.querySelectorAll('button')).find(b=>label==='Flip card'?b.classList.contains('sv-study-flashcard'):label==='Mark as reviewed'?b.textContent==='Mark as Reviewed':label==='Submit answer'?['Submit Answer','Submit Selection','Submit Matches','Submit Order'].includes(b.textContent):false);
  const root=document.createElement('div');document.body.append(root);
  const items=[
    {item_type:'flashcard',content:{front:'Front',back:'Back'}},
    {item_type:'multiple_choice',content:{question:'Select one',options:[{id:'a',text:'A'},{id:'b',text:'B'}]}},
    {item_type:'multiple_select',content:{question:'Select both',options:[{id:'a',text:'A'},{id:'b',text:'B'}]}},
    {item_type:'fill_blank',content:{prompt:'Fill both',blanks:[{placeholder:'First'},{placeholder:'Second'}]}},
    {item_type:'short_answer',content:{question:'Write a response'}},
    {item_type:'matching',content:{prompt:'Match',left:[{id:'l1',label:'Left 1'},{id:'l2',label:'Left 2'}],right:[{id:'r1',label:'Right 1'},{id:'r2',label:'Right 2'}]}},
    {item_type:'ordering',content:{prompt:'Order',choices:[{id:'a',label:'A'},{id:'b',label:'B'}]}},
  ];
  const fill=(panel,item)=>{
    const inputs=Array.from(panel.querySelectorAll('input'));
    switch(item.item_type){
      case 'flashcard':button(panel,'Flip card').click();return {kind:'flashcard',reviewed:true};
      case 'multiple_choice':inputs[0].checked=true;return {kind:'single_choice',choiceId:'a'};
      case 'multiple_select':inputs.forEach(i=>i.checked=true);return {kind:'multiple_select',choiceIds:['a','b']};
      case 'fill_blank':inputs.forEach((i,n)=>i.value='text'+n);return {kind:'exact_text',answers:['text0','text1']};
      case 'short_answer':inputs[0].value='text';return {kind:'exact_text',answers:['text']};
      case 'matching':for(let i=1;i<=2;i++){panel.querySelector('[data-left-id=l'+i+']').click();panel.querySelector('[data-right-id=r'+i+']').click();}return {kind:'matching_pairs',pairs:[{left:'l1',right:'r1'},{left:'l2',right:'r2'}]};
      case 'ordering':return {kind:'sequence_order',order:Array.from(panel.querySelectorAll('li .sv-study-order-text > span')).map(n=>n.textContent.toLowerCase())};
    }
  };
  for(const item of items){
    const answers=[];renderQuestion(root,item,a=>answers.push(a));
    check(!root.querySelector('form'),item.item_type+' does not rely on native forms');
    check(Array.from(root.querySelectorAll('button')).every(b=>b.type==='button'),item.item_type+' uses direct buttons');
    const submit=button(root,item.item_type==='flashcard'?'Mark as reviewed':'Submit answer');
    if(item.item_type==='flashcard'){check(root.querySelector('.sv-study-flashcard').getAttribute('aria-pressed')==='false','Card starts on front');}
    if(item.item_type==='multiple_choice'){submit.click();check(answers.length===0&&root.querySelector('[role=alert]').textContent.includes('Complete'),'Incomplete choice blocked');}
    const expected=fill(root,item);
    if(item.item_type==='short_answer'){
      const input=root.querySelector('input');
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,isComposing:true}));
      check(answers.length===0,'IME composition does not submit');
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    }else submit.click();
    equal(answers,[expected],item.item_type+' payload');
  }
  const feedback={isCorrect:true,isCompletionOnly:false,score:1,feedback:'Accepted'};
  for(const mode of ['completion','mastery']){
    let state={revision:0,checkMode:'after_answering',item:items[1],answer:null,feedback:null,encounter:{mode,paused:false,eligible:false,canAdvance:false}};
    let answerCalls=[],nextCalls=[],open=false,clock=0;
    const timers=new Map();
    const g=createEncounter();
    const flow=createStudyFlow({
      ctx:{submit:(a,r)=>{answerCalls.push([a,r]);return true;},next:r=>{nextCalls.push(r);return true;}},
      encounter:g,panel:root,getState:()=>state,open:()=>{open=true;},close:()=>{open=false;root.replaceChildren();},
      notice:()=>{throw Error('Unexpected review limit');},exit:()=>{},
      schedule:fn=>{const id=++clock;timers.set(id,fn);return id;},cancel:id=>timers.delete(id),
    });
    function publish(patch){state={...state,...patch};g.configure(state.encounter);flow.onState(state);}
    const encounterPatch=p=>({...state.encounter,...p});
    function openQuestion(){g.hit();g.hit();g.hit();flow.question();check(open&&g.view().phase==='question',mode+' question opens');}
    openQuestion();
    const firstInput=root.querySelector('input');firstInput.checked=true;
    publish({remainingSeconds:12});check(root.querySelector('input')===firstInput&&firstInput.checked,'Timer does not reset draft');
    const send=button(root,'Submit answer');send.click();send.click();equal(answerCalls.length,1,'Duplicate submission blocked');
    const expired=Array.from(timers.values())[0];expired();
    check(!send.disabled&&firstInput.checked,'Retry restores controls and answer');
    send.click();equal(answerCalls.length,2,'Retry uses same revision');expired();check(send.disabled,'Old timeout cannot unlock new request');
    publish({revision:1,answer:answerCalls[1][0],feedback,encounter:encounterPatch({paused:true,canAdvance:true})});
    check(g.view().phase==='question','Acknowledgement while paused is deferred');
    publish({encounter:encounterPatch({paused:false})});
    check(g.view().phase==='feedback'&&button(root,'Continue'),'Accepted answer shows feedback after resume');
    const power=g.view().power;publish({remainingSeconds:11});check(g.view().power===power,'Duplicate snapshot does not apply feedback twice');
    const next=button(root,'Continue');next.click();next.click();equal(nextCalls,[1],'Duplicate next blocked');
    Array.from(timers.values()).at(-1)();check(!next.disabled,'Continue retry enabled after timeout');
    publish({revision:2,answer:null,feedback:null,encounter:encounterPatch({paused:true,canAdvance:false})});
    publish({encounter:encounterPatch({paused:false})});
    check(g.view().phase==='arena'&&!open,'Delayed next acknowledgement while paused returns to arena');
    openQuestion();check(root.querySelector('input')!==firstInput&&!root.querySelector('input').checked,'Fresh question after repeat or next');
    fill(root,state.item);button(root,'Submit answer').click();equal(answerCalls.at(-1)[1],2,'New revision submitted');
    publish({revision:3,answer:answerCalls.at(-1)[0],feedback,encounter:encounterPatch({eligible:true,canAdvance:false})});
    button(root,'Return to arena').click();check(!open&&g.view().phase==='arena','Eligible feedback returns to arena without next');equal(nextCalls,[1],'No extra next after eligibility');
    flow.dispose();check(timers.size===0,'Pending request timers disposed');
  }
  root.remove();
  // Smoke the actual game entry, real WebGL renderer, and the same public
  // ctx API with a synthetic host; this is not an authenticated platform run.
  for(const mode of ['completion','mastery']){
    let state={revision:0,index:0,total:2,answeredCount:0,remainingSeconds:null,checkMode:'after_answering',item:items[1],answer:null,feedback:null,encounter:{mode,pass:1,mastered:0,gradedTotal:2,pending:0,eligible:false,perfect:false,canAdvance:false,paused:false,limitReached:false}};
    const listeners=new Set(),container=document.createElement('div');container.style.cssText='width:760px;height:520px';document.body.append(container);
    let submits=0,advances=0,finishes=0;
    const publish=patch=>{state={...state,...patch};for(const listener of listeners)listener(structuredClone(state));};
    const ctx={container,getState:()=>structuredClone(state),subscribe:fn=>{listeners.add(fn);fn(structuredClone(state));return()=>listeners.delete(fn);},
      submit:(answer,rev)=>{if(rev!==state.revision||state.answer)return false;submits++;const eligible=submits===2;publish({revision:rev+1,answer,feedback,answeredCount:submits,encounter:{...state.encounter,eligible,mastered:submits,canAdvance:!eligible}});return true;},
      next:rev=>{if(rev!==state.revision||!state.encounter.canAdvance)return false;advances++;publish({revision:rev+1,index:1,item:items[0],answer:null,feedback:null,encounter:{...state.encounter,canAdvance:false}});return true;},
      requestExit:()=>true,requestFinish:rev=>{if(rev!==state.revision||!state.encounter.eligible)return false;finishes++;return true;}};
    let dispose;
    try{
      dispose=renderSession(ctx);
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      check(Boolean(container.querySelector('canvas')?.getContext('webgl2')),mode+' WebGL2 context');
      check(!container.textContent.includes('Choose continuous encounter')&&!container.textContent.includes('Arena unavailable'),mode+' compatible game mounts');
      check(container.querySelector('.ba-ux-mode').textContent===mode.toUpperCase(),mode+' HUD mode');check(container.querySelectorAll('[role=meter]').length===2,mode+' readable meters');
      const canvas=container.querySelector('canvas'),overlay=container.querySelector('.ba-overlay');canvas.focus();canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'p',bubbles:true,cancelable:true}));check(!overlay.hidden&&container.textContent.includes('Game paused'),mode+' keyboard menu');
      const relaxedControl=Array.from(container.querySelectorAll('label')).find(l=>l.textContent==='Relaxed mode').querySelector('input');relaxedControl.click();const difficulty=container.querySelector('select[aria-label="Difficulty"]');check(difficulty.value==='Relaxed',mode+' relaxed control synchronizes difficulty');difficulty.value='Hard';difficulty.dispatchEvent(new Event('change',{bubbles:true}));check(!relaxedControl.checked,mode+' Hard restores standard vitality rules');relaxedControl.click();relaxedControl.click();check(difficulty.value==='Hard'&&!relaxedControl.checked,mode+' relaxed toggle restores previous difficulty');relaxedControl.click();check(difficulty.value==='Relaxed',mode+' relaxed study assist available');
      const sound=container.querySelector('input[aria-label="Sound volume"]');check(!!sound,mode+' sound volume control');sound.value='45';sound.dispatchEvent(new Event('input',{bubbles:true}));
      const reduced=Array.from(container.querySelectorAll('label')).find(l=>l.textContent==='Reduced motion').querySelector('input');if(!reduced.checked)reduced.click();check(container.querySelector('.ba-root').classList.contains('ba-reduced-motion'),mode+' reduced motion setting');
      const quality=container.querySelector('select[aria-label="Graphics quality"]');quality.value='Low';quality.dispatchEvent(new Event('change',{bubbles:true}));
      check(!Array.from(container.querySelectorAll('button')).some(b=>/reset camera|camera reset/i.test(b.textContent)),mode+' camera reset removed');button(container,'Resume').click();check(overlay.hidden&&document.activeElement===canvas,mode+' resume focuses arena');
      button(container,'Camera').click();const cameraPanel=container.querySelector('.ba-camera-panel');check(!cameraPanel.hidden,mode+' camera panel opens');const distance=cameraPanel.querySelector('[aria-label="Camera distance"]');distance.value='150';distance.dispatchEvent(new Event('input',{bubbles:true}));const view=cameraPanel.querySelector('[aria-label="Camera mode"]');view.value='frame';view.dispatchEvent(new Event('change',{bubbles:true}));check(container.querySelector('[aria-label="Attack combo"]').disabled,mode+' simulation controls blocked during camera adjustment');button(cameraPanel,'Done').click();check(cameraPanel.hidden&&!container.querySelector('[aria-label="Attack combo"]').disabled,mode+' camera closes and resumes');
      check(container.querySelectorAll('.ba-skill').length===5,mode+' ability bar');const aegis=container.querySelector('[data-skill=barrier]'),ascension=container.querySelector('[data-skill=awakening]');check(aegis.title.includes('3 seconds')&&ascension.disabled,mode+' ability descriptions and study lock');aegis.click();check(aegis.classList.contains('active')&&aegis.querySelector('small').textContent.includes('Active 3s'),mode+' active Aegis indicator');const dash=container.querySelector('[data-skill=dash]');check(!dash.disabled,mode+' skill available immediately after resume');dash.click();check(dash.disabled&&dash.querySelector('small').textContent.endsWith('s'),mode+' dash cooldown');button(container,'Menu').click();check(container.querySelector('select[aria-label="Graphics quality"]').value==='Low',mode+' quality retained');check(container.querySelector('input[aria-label="Sound volume"]').value==='45',mode+' volume retained');button(container,'Resume').click();
      const arena=container.querySelector('.ba-root'),within=(r,p)=>r.left>=p.left-1&&r.right<=p.right+1&&r.top>=p.top-1&&r.bottom<=p.bottom+1;
      for(const [w,h] of [[320,568],[390,844],[640,360],[844,390],[760,520]]){
        container.style.width=w+'px';container.style.height=h+'px';await new Promise(r=>requestAnimationFrame(r));
        const bounds=arena.getBoundingClientRect(),hud=container.querySelector('.ba-ux-hud').getBoundingClientRect(),controls=container.querySelector('.ba-controls').getBoundingClientRect();
        check(within(hud,bounds)&&within(controls,bounds),mode+' HUD and controls fit '+w+'x'+h);
        check(hud.bottom<=controls.top+1,mode+' clear arena between HUD and controls '+w+'x'+h);
        const keys=Array.from(container.querySelectorAll('.ba-controls button')).filter(b=>!b.hidden);
        check(keys.every(b=>{const r=b.getBoundingClientRect();return within(r,bounds)&&r.width>=43&&r.height>=43;}),mode+' touch targets fit '+w+'x'+h);
      }
      button(container,'Menu').click();check(container.querySelector('.ba-arena-details summary').textContent==='Arena details',mode+' optional details in menu');button(container,'Resume').click();
      const assist=()=>{for(let i=0;i<3;i++)button(container,'Study assist').click();};
      assist();const panel=container.querySelector('.ba-panel');const pausedCooldown=dash.querySelector('small').textContent;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));check(dash.disabled&&dash.querySelector('small').textContent===pausedCooldown,mode+' study freezes ability cooldown');fill(panel,items[1]);button(panel,'Submit answer').click();check(submits===1&&Boolean(button(panel,'Continue')),mode+' actual entry submits');
      button(panel,'Continue').click();check(advances===1&&container.querySelector('.ba-overlay').hidden,mode+' actual entry continues');
      assist();fill(panel,items[0]);button(panel,'Mark as reviewed').click();check(submits===2&&Boolean(button(panel,'Return to arena')),mode+' actual entry flashcard accepted');
      button(panel,'Return to arena').click();check(container.querySelector('.ba-overlay').hidden,mode+' actual entry returns to arena');button(container,'Camera').click();check(!cameraPanel.hidden&&distance.value==='150'&&view.value==='frame',mode+' camera preserved across study transitions');button(cameraPanel,'Done').click();
      publish({encounter:{...state.encounter,perfect:true}});button(container,'Perfect finish').click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      check(!overlay.hidden&&panel.querySelector('.ba-completion'),mode+' actual completion summary');
      check(panel.textContent.includes('2 / 2')&&!panel.textContent.includes('Saved'),mode+' public completion progress');
      button(panel,'Finish & Review').click();button(panel,'Finish & Review').click();check(finishes===1,mode+' finish request delegated once');
      publish({encounter:{...state.encounter,paused:true}});publish({encounter:{...state.encounter,paused:false}});button(panel,'Finish & Review').click();check(finishes===2,mode+' canceled host confirmation permits retry');
    }finally{dispose?.();check(listeners.size===0&&!container.querySelector('.ba-root'),mode+' entry cleanup');container.remove();}
  }
  return {checks,itemTypes:items.length,modes:['completion','mastery'],actualEntry:true,host:'synthetic'};
}
