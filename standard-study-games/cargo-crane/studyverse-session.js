// Local HTML Module SDK Matching contract. Samples never submit grades.
const SAMPLE={id:'cargo-crane-demo',item_type:'matching',content:{left:[{id:'l1',label:'CPU'},{id:'l2',label:'RAM'},{id:'l3',label:'SSD'}],right:[{id:'r1',label:'Storage'},{id:'r2',label:'Processor'},{id:'r3',label:'Memory'}]}};
export function createSession(sdk){
  let submitted=false;
  if(sdk&&(typeof sdk.getItem!=='function'||typeof sdk.submitAnswer!=='function'))throw new Error('StudyVerse Module SDK is unavailable.');
  return {hosted:!!sdk,async load(){
    const raw=sdk?await sdk.getItem():SAMPLE;
    if(raw?.item_type!=='matching'||typeof raw.id!=='string'||!raw.content)throw new Error('Cargo Crane requires a Matching item. Use Study Standard for other items.');
    const copy=entries=>{if(!Array.isArray(entries))throw new Error('Missing matching entries.');return entries.map(e=>({id:e.id,label:e.label}));};
    return {id:raw.id,item_type:'matching',content:{left:copy(raw.content.left),right:copy(raw.content.right),hint:raw.content.hint}};
  },async submit(item,pairs){
    if(submitted)throw new Error('Shipment was already submitted.');
    submitted=true;
    if(!sdk)return {status:'sample_only'};
    const receipt=await sdk.submitAnswer({item_id:item.id,response:{pairs}});
    if(receipt?.ok===false)throw new Error('StudyVerse did not accept the shipment.');
    return receipt;
  },async exit(){if(typeof sdk?.exitToStandard==='function')await sdk.exitToStandard();}};
}
