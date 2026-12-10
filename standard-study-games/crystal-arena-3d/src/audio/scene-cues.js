// Observe state edges once; presentation never creates or modifies gameplay events.
export function createSceneCues(audio){
 let prior=null;
 return {frame(view){const state={wave:view.hazards.wave?.warning===true,orb:!!view.hazards.orbWarning,wraith:view.wraith.active};
 if(prior){if(state.wave&&!prior.wave)audio.play('wave');if(state.orb&&!prior.orb)audio.play('orb');if(state.wraith&&!prior.wraith)audio.play('wraith');}
 prior=state;},event(e){if(e.kind==='wraith-stolen')audio.play('wraith');else if(e.kind==='wraith-relocated')audio.play('relocate');else if(e.kind==='wave'||e.kind==='orb'||e.kind==='wraith')audio.play('impact');}};
}
