// Original synthesized tones; no network, files, microphone or autoplay.
// Audio failures must never prevent a study session from running.
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const CUES={open:[440,660],correct:[523.25,659.25,783.99],reviewed:[440,587.33],partial:[392,523.25],retry:[329.63,293.66],ready:[392,587.33,783.99],skill:[493.88,659.25],pulse:[587.33,783.99],phase:[392,493.88,587.33],aegis:[392,523.25],ascension:[523.25,659.25,783.99],complete:[392,523.25,659.25,783.99]};
export function createArenaAudio({createContext=()=>{const C=globalThis.AudioContext||globalThis.webkitAudioContext;return C?new C():null;}}={}){
 let context=null,master=null,bed=null,muted=false,volume=.30,ambience=true,active=false,disposed=false,unavailable=false;
 const voices=new Set();
 function stopVoice(v){try{v.osc.stop();}catch{}try{v.osc.disconnect();v.gain.disconnect();}catch{}voices.delete(v);}
 function stopBed(){if(bed){for(const v of bed)stopVoice(v);bed=null;}}
 function sync(){
   if(!context||disposed)return;
   try{
     master.gain.setTargetAtTime(muted?0:volume,context.currentTime,.035);
     if(!active||muted||!ambience||context.state!=='running'){stopBed();return;}
     if(!bed){bed=[130.81,196].map(f=>{const osc=context.createOscillator(),gain=context.createGain();osc.type='sine';osc.frequency.value=f;gain.gain.value=.025;osc.connect(gain);gain.connect(master);const v={osc,gain};voices.add(v);osc.start();return v;});}
   }catch{unavailable=true;stopBed();}
 }
 async function unlock(){
   if(disposed||unavailable)return false;
   try{
     if(!context){context=createContext();if(!context){unavailable=true;return false;}master=context.createGain();master.gain.value=0;master.connect(context.destination);}
     if(context.state==='suspended')await context.resume();
     if(disposed)return false;sync();return context.state==='running';
   }catch{return false;}
 }
 function cue(id){
   if(disposed||muted||globalThis.document?.hidden||!context||context.state!=='running'||!CUES[id])return;
   try{
     // Bounded, soft, short notes rather than loud repetitive playback.
     if(voices.size+CUES[id].length>12)return;
     const now=context.currentTime;
     CUES[id].forEach((f,i)=>{
       const osc=context.createOscillator(),gain=context.createGain(),start=now+i*.075;
       osc.type='sine';osc.frequency.value=f;
       gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.095,start+.018);gain.gain.exponentialRampToValueAtTime(.0001,start+.19);
       osc.connect(gain);gain.connect(master);const v={osc,gain};voices.add(v);
       osc.onended=()=>{try{osc.disconnect();gain.disconnect();}catch{}voices.delete(v);};
       osc.start(start);osc.stop(start+.2);
     });
   }catch{/* Optional sound only. */}
 }
 return {unlock,cue,silence(){stopBed();for(const voice of [...voices])stopVoice(voice);},setActive(v){v=!!v;if(active!==v){active=v;sync();}},setMuted(v){muted=!!v;if(muted)for(const voice of [...voices])stopVoice(voice);sync();},setVolume(v){volume=clamp(v);sync();},setAmbience(v){ambience=!!v;sync();},view:()=>({volume,muted,ambience,unavailable,unlocked:context?.state==='running',active}),dispose(){if(disposed)return;disposed=true;stopBed();for(const v of [...voices])stopVoice(v);try{master?.disconnect();context?.close()?.catch(()=>{});}catch{}context=null;}};
}
