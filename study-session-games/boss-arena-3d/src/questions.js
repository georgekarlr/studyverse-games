function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
export function renderQuestion(root,item,submit){
  root.replaceChildren();
  const c=item.content,error=el('p');error.setAttribute('role','alert');
  const heading=el('h2',c.question||c.prompt||c.front||'Study question');root.append(heading);
  if(c.hint){const hint=el('details');hint.append(el('summary','Hint'),el('p',c.hint));root.append(hint);}
  // Games run in an opaque allow-scripts iframe: never depend on form submission.
  const form=el('div');form.className='ba-form';form.setAttribute('role','group');form.setAttribute('aria-label','Answer controls');root.append(form,error);
  let read=()=>null;
  const row=(label,input)=>{const l=el('label');l.append(el('span',label),input);form.append(l);};
  switch(item.item_type){
    case 'flashcard':{
      const back=el('p',c.back);back.hidden=true;form.append(button('Flip card',()=>{back.hidden=false;done.disabled=false;}),back);
      const done=button('Mark as reviewed',submitAnswer);done.disabled=true;form.append(done);
      read=()=>({kind:'flashcard',reviewed:!back.hidden});break;
    }
    case 'multiple_choice':case 'multiple_select':{
      const many=item.item_type==='multiple_select',inputs=[];
      for(const o of c.options){const input=el('input');input.type=many?'checkbox':'radio';input.name='ba-choice';input.value=o.id;row(o.text,input);inputs.push(input);}
      read=()=>{const selected=inputs.filter(i=>i.checked).map(i=>i.value);return selected.length?(many?{kind:'multiple_select',choiceIds:selected}:{kind:'single_choice',choiceId:selected[0]}):null;};
      break;
    }
    case 'short_answer':case 'fill_blank':{
      const blanks=item.item_type==='short_answer'?[{placeholder:c.placeholder}]:c.blanks;
      const inputs=blanks.map((b,i)=>{const input=el('input');input.type='text';input.placeholder=b.placeholder||'Your answer';input.maxLength=10000;row(blanks.length===1?'Answer':'Blank '+(i+1),input);return input;});
      read=()=>inputs.every(i=>i.value.trim())?{kind:'exact_text',answers:inputs.map(i=>i.value)}:null;break;
    }
    case 'matching':{
      const selects=c.left.map(l=>{const select=el('select'),blank=el('option','Choose a match');blank.value='';select.append(blank);for(const r of c.right){const o=el('option',r.label);o.value=r.id;select.append(o);}row(l.label,select);return select;});
      read=()=>selects.every(s=>s.value)&&new Set(selects.map(s=>s.value)).size===selects.length?{kind:'matching_pairs',pairs:c.left.map((l,i)=>({left:l.id,right:selects[i].value}))}:null;break;
    }
    case 'ordering':{
      const order=[...c.choices].sort((a,b)=>String(a.id).localeCompare(String(b.id)));
      // Shuffle without using any answer key.
      for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
      const list=el('ol');form.append(list);
      function draw(){list.replaceChildren();order.forEach((entry,i)=>{const li=el('li');li.append(el('span',entry.label));const up=button('↑',()=>swap(i,i-1)),down=button('↓',()=>swap(i,i+1));up.disabled=i===0;down.disabled=i===order.length-1;up.setAttribute('aria-label','Move '+entry.label+' up');down.setAttribute('aria-label','Move '+entry.label+' down');li.append(up,down);list.append(li);});}
      function swap(i,j){if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];draw();}draw();
      read=()=>({kind:'sequence_order',order:order.map(o=>o.id)});break;
    }
    default:root.append(el('p','Unsupported study item. Use the session menu to finish or exit.'));return;
  }
  function submitAnswer(){
    const answer=read();
    if(!answer||answer.kind==='flashcard'&&!answer.reviewed){error.textContent='Complete your response before submitting.';return;}
    error.textContent='';submit(answer,form,error);
  }
  if(item.item_type!=='flashcard'){
    const send=button('Submit answer',submitAnswer);form.append(send);
    // Enter in a text answer uses the same action; never interrupt IME composition.
    form.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing&&!e.repeat&&e.target instanceof HTMLInputElement&&e.target.type==='text'&&!send.disabled){
        e.preventDefault();submitAnswer();
      }
    });
  }
}
export function renderFeedback(root,feedback,continuation,label='Continue'){
  root.replaceChildren(el('h2',feedback.isCompletionOnly?'Reviewed':feedback.isCorrect?'Correct':feedback.score>0?'Partial credit':'Incorrect'));
  root.append(el('p',feedback.feedback));
  if(!feedback.isCompletionOnly&&feedback.correctAnswerDisplay)root.append(el('p','Expected answer: '+feedback.correctAnswerDisplay));
  if(feedback.explanation)root.append(el('p','Explanation: '+feedback.explanation));
  const status=el('p');status.setAttribute('role','status');
  const action=button(label,()=>continuation(action,status));root.append(action,status);
}
