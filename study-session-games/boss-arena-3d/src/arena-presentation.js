// Presentation-only announcements and completion summary from public state.
export function createArenaAnnouncements(){
 let phase=0,remaining=0,text='';
 return {update(next,dt){if(next!==phase){phase=next;text=next===1?'Celestial Sanctum':next===2?'Phase II · Awakened Guardian':'Phase III · Celestial Ascension';remaining=2.8;}else remaining=Math.max(0,remaining-dt);return {text,visible:remaining>0};}};
}
export function renderCompletionSummary(panel,state,finish,exit){
 const e=state?.encounter,section=document.createElement('section');section.className='ba-completion';
 const heading=document.createElement('h2');heading.textContent='Study requirement satisfied';
 const intro=document.createElement('p');intro.textContent='Your accepted responses are ready for the official StudyVerse review.';
 const facts=document.createElement('dl');facts.className='ba-completion-facts';
 const fact=(label,value)=>{const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;row.append(dt,dd);facts.append(row);};
 fact('Session mode',e?.mode==='mastery'?'Mastery':'Completion');
 if(Number.isFinite(state?.answeredCount)&&Number.isFinite(state?.total))fact('Studied',state.answeredCount+' / '+state.total);
 if(e?.mode==='mastery'&&Number.isFinite(e.mastered)&&Number.isFinite(e.gradedTotal))fact('Mastered',e.mastered+' / '+e.gradedTotal);
 const status=document.createElement('p');status.setAttribute('role','status');status.className='ba-ux-muted';
 const actions=document.createElement('div');actions.className='ba-ux-menu-footer';
 const leave=document.createElement('button');leave.type='button';leave.textContent='Exit session';leave.onclick=exit;
 const done=document.createElement('button');done.type='button';done.textContent='Finish & Review';done.className='ba-ux-primary';
 done.onclick=()=>{if(finish()){status.textContent='Finish requested. Complete the StudyVerse confirmation.';}else status.textContent='Finish was not accepted or is already pending. Follow the host confirmation or try again.';};
 actions.append(leave,done);section.append(heading,intro,facts,status,actions);panel.replaceChildren(section);
}
