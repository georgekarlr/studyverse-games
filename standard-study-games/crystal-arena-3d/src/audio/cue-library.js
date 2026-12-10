// Original offline PCM cue bank. Nonessential audio is optional; graphics remain mandatory.
const RATE=16000,ENTRIES=[{"name":"pickup","offset":0,"length":2560},{"name":"deposit","offset":2560,"length":4000},{"name":"drop","offset":6560,"length":2720},{"name":"dash","offset":9280,"length":2720},{"name":"blink","offset":12000,"length":4320},{"name":"wave","offset":16320,"length":4800},{"name":"orb","offset":21120,"length":3040},{"name":"wraith","offset":24160,"length":4160},{"name":"impact","offset":28320,"length":2240},{"name":"relocate","offset":30560,"length":3520},{"name":"confirm","offset":34080,"length":4160}],SIZE=76480;
export async function loadCueLibrary(signal){
 const path='assets/arena-cues.bin',api=window.StudyVerseAssets;let data;
 if(api){if(!api.has?.(path)||typeof api.readArrayBuffer!=='function')return null;const meta=api.getMetadata?.(path);if(meta&&meta.byteLength!==SIZE)return null;data=await api.readArrayBuffer(path,{signal});}
 else if(!window.GameSDK?.module){const response=await fetch('./'+path,{signal,credentials:'same-origin'});if(!response.ok)return null;data=await response.arrayBuffer();}
 if(signal.aborted||!(data instanceof ArrayBuffer)||data.byteLength!==SIZE)return null;
 const d=new DataView(data);return {rate:RATE,entries:ENTRIES,data:d};
}
