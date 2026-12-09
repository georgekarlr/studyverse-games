// Original synthesized tones; no network, files, microphone or autoplay.
// Audio failures must never prevent a study session from running.
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const CUES={open:[440,660],correct:[523.25,659.25,783.99],reviewed:[440,587.33],partial:[392,523.25],retry:[329.63,293.66],ready:[392,587.33,783.99],skill:[493.88,659.25],pulse:[587.33,783.99],blink:[659.25,880],dash:[392,587.33],heal:[440,554.37,659.25],phase:[392,493.88,587.33],aegis:[392,523.25],shieldRecharge:[440,329.63],shieldReady:[392,587.33],studyReady:[523.25,783.99],ascension:[523.25,659.25,783.99],complete:[392,523.25,659.25,783.99]};
export function createArenaAudio({createContext=()=>{const C=globalThis.AudioContext||globalThis.webkitAudioContext;return C?new C():null;}}={}){
 let context=null,master=null,bed=null,muted=false,volume=.30,ambience=true,active=false,disposed=false,unavailable=false,lastChord=-1;
 const chords=[[130.81,196,261.63],[110,164.81,261.63],[146.83,220,293.66],[130.81,174.61,261.63]];
 const voices=new Set();
 function stopVoice(v){try{v.osc.stop();}catch{}try{v.osc.disconnect();v.gain.disconnect();}catch{}voices.delete(v);}
 function stopBed(){if(bed){for(const v of bed)stopVoice(v);bed=null;}lastChord=-1;}
 function sync(){
   if(!context||disposed)return;
   try{
     master.gain.setTargetAtTime(muted?0:volume,context.currentTime,.035);
     if(!active||muted||!ambience||context.state!=='running'){stopBed();return;}
     if(!bed){bed=chords[0].map((f,i)=>{const osc=context.createOscillator(),gain=context.createGain();osc.type=i===2?'triangle':'sine';osc.frequency.value=f;gain.gain.value=i===2?.009:.018;osc.connect(gain);gain.connect(master);const v={osc,gain};voices.add(v);osc.start();return v;});}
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
 function tick(time,phase){if(!bed||!active||muted)return;const step=Math.floor(time/6)+(phase-1)*2;if(step===lastChord)return;lastChord=step;try{const chord=chords[step%chords.length];bed.forEach((v,i)=>v.osc.frequency.setTargetAtTime(chord[i],context.currentTime,.35));}catch{/* Audio remains optional. */}}
 return {unlock,cue,tick,silence(){stopBed();for(const voice of [...voices])stopVoice(voice);},setActive(v){v=!!v;if(active!==v){active=v;sync();}},setMuted(v){muted=!!v;if(muted)for(const voice of [...voices])stopVoice(voice);sync();},setVolume(v){volume=clamp(v);sync();},setAmbience(v){ambience=!!v;sync();},view:()=>({volume,muted,ambience,unavailable,unlocked:context?.state==='running',active}),dispose(){if(disposed)return;disposed=true;stopBed();for(const v of [...voices])stopVoice(v);try{master?.disconnect();context?.close()?.catch(()=>{});}catch{}context=null;}};
}
