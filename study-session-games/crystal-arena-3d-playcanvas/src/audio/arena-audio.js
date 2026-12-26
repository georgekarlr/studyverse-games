import {loadCueLibrary} from './cue-library.js';
// AudioContext starts only after an explicit interaction; missing sound never affects study.
export function createArenaAudio(signal){
 let context=null,master=null,bank=null,enabled=true,volume=.55,paused=true,closed=false,unavailable=false;const voices=new Set(),buffers=new Map();
 void loadCueLibrary(signal).then(value=>{if(!closed){bank=value;if(!bank)unavailable=true;}}).catch(()=>{unavailable=true;});
 function unlock(){if(closed||!enabled||unavailable)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio){unavailable=true;return;}if(!context){context=new Audio();master=context.createGain();master.gain.value=paused?0:volume;master.connect(context.destination);}if(context.state==='suspended'||context.state==='interrupted')void context.resume().catch(()=>{});}catch{unavailable=true;}}
 function stop(){for(const s of voices){try{s.stop();}catch{}try{s.disconnect();}catch{}}voices.clear();}
 function pause(value){paused=!!value;if(paused)stop();if(master&&context)master.gain.setValueAtTime(!paused&&enabled?volume:0,context.currentTime);}
 function set(patch){if(typeof patch.enabled==='boolean')enabled=patch.enabled;if(Number.isFinite(patch.volume))volume=Math.max(0,Math.min(1,patch.volume));if(!enabled)stop();else unlock();pause(paused);}
 function play(name,{menu=false}={}){
  if(closed||!enabled||unavailable||!bank||!context||context.state!=='running'||(!menu&&paused)||voices.size>=6)return;
  try{let buffer=buffers.get(name);if(!buffer){const e=bank.entries.find(v=>v.name===name);if(!e)return;buffer=context.createBuffer(1,e.length,bank.rate);const channel=buffer.getChannelData(0);for(let i=0;i<e.length;i++)channel[i]=bank.data.getInt16((e.offset+i)*2,true)/32768;buffers.set(name,buffer);}
   if(paused&&menu)return;const s=context.createBufferSource();s.buffer=buffer;s.connect(master);voices.add(s);s.onended=()=>{voices.delete(s);try{s.disconnect();}catch{}};s.start();
  }catch{}
 }
 return {unlock,pause,set,play,view:()=>({enabled,volume,available:!unavailable}),dispose(){closed=true;stop();buffers.clear();bank=null;if(context)void context.close().catch(()=>{});context=null;master=null;}};
}
