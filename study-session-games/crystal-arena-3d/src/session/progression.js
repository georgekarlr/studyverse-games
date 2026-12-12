// Host state is authoritative; only acknowledged changes advance the encounter.
export function encounterKey(s){return JSON.stringify([s.index,s.item?.id??s.item?.item_id??null,s.encounter?.pass??0]);}
export function accepted(s){return !!s.answer&&!s.editing;}
export function canFinish(s){return accepted(s)&&(s.encounter?!!s.encounter.eligible:s.index===s.total-1);}
export function canAdvance(s){return accepted(s)&&(s.encounter?!!s.encounter.canAdvance:s.index<s.total-1);}
export function createSessionRequests(ctx,{onPending,onFailure,onState,timeout=2500}){
 let pending=null,disposed=false,timer=0,last=null;
 function clear(){if(timer)clearTimeout(timer);timer=0;pending=null;onPending(null);}
 function receive(s){if(disposed||!s||last&&s.revision<last.revision)return;const before=last;last=s;const req=pending;
  const acknowledged=!!req&&s.revision>req.revision&&(req.kind==='submit'?accepted(s)&&encounterKey(s)===req.key:req.kind==='next'?(encounterKey(s)!==req.key||!accepted(s)):true);
  if(acknowledged)clear();onState(s,before,acknowledged?req.kind:null);
 }
 function issue(kind,answer){const s=ctx.getState();if(disposed||pending||!s||s.encounter?.paused||s.remainingSeconds===0)return false;
  if(kind==='submit'&&accepted(s)||kind==='next'&&!canAdvance(s)||kind==='finish'&&!canFinish(s))return false;
  const req={kind,revision:s.revision,key:encounterKey(s)};pending=req;onPending(kind);
  let ok=false;try{ok=(kind==='submit'?ctx.submit(answer,s.revision):kind==='next'?ctx.next(s.revision):kind==='finish'?ctx.requestFinish(s.revision):ctx.requestExit(s.revision))===true;}catch{}
  if(!ok&&pending===req){clear();onFailure(kind);return false;}
  if(pending===req)timer=setTimeout(()=>{if(pending!==req||disposed)return;receive(ctx.getState());if(pending===req){clear();onFailure(kind);}},timeout);return ok;
 }
 return {receive,issue,pending:()=>pending?.kind||null,dispose(){disposed=true;if(timer)clearTimeout(timer);pending=null;}};
}
