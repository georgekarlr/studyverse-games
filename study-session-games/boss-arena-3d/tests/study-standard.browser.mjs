import {renderQuestion,renderFeedback,clearStudyPresentation} from '../src/questions.js';
export function runStudyStandardDesignChecks(){
  let checks=0;const check=(v,msg)=>{if(!v)throw Error(msg);checks++;};
  const panel=document.createElement('section');panel.className='ba-panel';const stage=document.createElement('div');stage.className='ba-root';stage.style.cssText='width:720px;height:540px;overflow:auto';stage.append(panel);document.body.append(stage);
  const answers=[];let next=0;const render=item=>renderQuestion(panel,item,(a)=>answers.push(a),{index:1,total:4});
  const byText=label=>Array.from(panel.querySelectorAll('button')).find(b=>b.textContent===label);
  try{
    render({item_type:'multiple_choice',content:{question:'Choose one',hint:'Look closely',options:[{id:'a',text:'A'},{id:'b',text:'B'}]}});
    check(panel.classList.contains('ba-study-panel'),'Scoped Holo panel');
    check(panel.querySelector('[role=progressbar]').getAttribute('aria-valuenow')==='50','Progress uses supplied public state');
    check(panel.querySelector('.sv-study-meta').textContent.includes('Multiple Choice'),'Type label');
    check(panel.querySelector('.sv-study-hint').hidden,'Hint initially hidden');byText('Reveal Hint').click();check(!panel.querySelector('.sv-study-hint').hidden,'Reveal hint');byText('Hide Hint').click();check(panel.querySelector('.sv-study-hint').hidden,'Hide hint');
    const radio=panel.querySelector('input[value=b]');radio.click();check(radio.checked,'Selectable row');
    check(getComputedStyle(radio.closest('label')).borderTopColor==='rgb(56, 189, 248)','Selected row Holo highlight');
    byText('Submit Answer').click();check(answers.at(-1)?.choiceId==='b','Selection submitted unchanged');
    panel.querySelector('.sv-study-error').textContent='Submitting answer…';
    renderFeedback(panel,{isCorrect:false,score:.5,feedback:'Partially correct'},()=>next++);
    check(panel.querySelector('.sv-study-error').textContent==='','Accepted feedback clears pending status');
    check(radio.checked&&radio.disabled,'Submitted selection retained and locked');
    check(byText('Submit Answer').hidden,'Submit hidden after acceptance');
    check(panel.querySelector('.sv-study-feedback.partial').textContent.includes('Partial Credit (50%)'),'Partial feedback styling');
    check(!panel.textContent.includes('Expected answer:')&&!panel.textContent.includes('Explanation:'),'No unavailable solution or explanation');
    byText('Continue').click();check(next===1,'Continue callback');
    renderFeedback(panel,{isCorrect:true,score:1,feedback:'Correct answer',correctAnswerDisplay:'B',explanation:'Public explanation'},()=>{});
    check(panel.querySelectorAll('.sv-study-feedback').length===1,'Single feedback card');
    check(panel.querySelector('.sv-study-feedback.correct').textContent.includes('Expected answer: B'),'Host-provided expected answer displayed');
    check(panel.querySelector('.sv-study-explanation').textContent.includes('Public explanation'),'Host-provided explanation displayed');
    render({item_type:'flashcard',content:{front:'Front',back:'Back'}});
    const face=panel.querySelector('.sv-study-flashcard');face.click();check(face.getAttribute('aria-pressed')==='true'&&face.textContent.includes('Back'),'Flip to back');face.click();check(face.getAttribute('aria-pressed')==='false','Flip to front');
    byText('Mark as Reviewed').click();check(answers.at(-1)?.reviewed===true&&face.getAttribute('aria-pressed')==='true','Standard review reveals card and submits');
    render({item_type:'fill_blank',content:{prompt:'The {{blank}} is {{blank}}.',blanks:[{},{}]}});
    const blanks=panel.querySelectorAll('.sv-study-inline input');check(blanks.length===2,'Inline blank placement');blanks[0].value='sky';blanks[1].value='blue';byText('Submit Answer').click();check(answers.at(-1)?.answers.join(' ')==='sky blue','Inline blanks submit');
    render({item_type:'matching',content:{prompt:'Match',left:[{id:'l1',label:'One'},{id:'l2',label:'Two'}],right:[{id:'r1',label:'First'},{id:'r2',label:'Second'}]}});
    const pick=(l,r)=>{panel.querySelector('[data-left-id='+l+']').click();panel.querySelector('[data-right-id='+r+']').click();};
    pick('l1','r1');pick('l2','r1');check(!panel.querySelector('[data-left-id=l1]').classList.contains('paired'),'Reassigning match removes old connection');check(panel.querySelector('[data-left-id=l2]').classList.contains('paired'),'New connection visible');
    const before=answers.length;byText('Submit Matches').click();check(answers.length===before,'Incomplete or duplicate matching blocked');pick('l1','r2');check(panel.querySelectorAll('.sv-study-lines line').length===2,'Two visual connection lines');byText('Submit Matches').click();check(JSON.stringify(answers.at(-1)?.pairs)===JSON.stringify([{left:'l1',right:'r2'},{left:'l2',right:'r1'}]),'Unique matches submitted');
    byText('Reset').click();check(!panel.querySelector('.sv-study-match.paired'),'Reset removes matching selections');
    render({item_type:'ordering',content:{prompt:'Order',choices:[{id:'x',label:'X'},{id:'y',label:'Y'},{id:'z',label:'Z'}]}});
    const labels=()=>Array.from(panel.querySelectorAll('.sv-study-order-text > span')).map(n=>n.textContent);
    const initial=labels();panel.querySelector('li button[aria-label$="down"]').click();check(labels()[0]===initial[1]&&labels()[1]===initial[0],'Reorder buttons change order');
    check(panel.querySelectorAll('li[draggable=true]').length===3,'Drag reorder available');byText('Submit Order').click();check(answers.at(-1)?.kind==='sequence_order','Order payload');
    clearStudyPresentation(panel);check(!panel.classList.contains('ba-study-panel'),'Presentation cleanup');
  }finally{clearStudyPresentation(panel);stage.remove();}
  return {checks};
}
