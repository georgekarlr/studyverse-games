// Standard Study public item only. No answer key or local grading.
const SAMPLE={id:'crystal-arena-sample',item_type:'multiple_select',content:{question:'Which of these are planets?',options:[{id:'earth',text:'Earth'},{id:'moon',text:'Moon'},{id:'mars',text:'Mars'},{id:'sun',text:'Sun'},{id:'venus',text:'Venus'}]}};
export function crystalLetter(index){
 let label='';for(let n=index+1;n>0;n=Math.floor((n-1)/26))label=String.fromCharCode(65+(n-1)%26)+label;return label;
}
export function normalizeItem(raw){
 if(raw?.item_type!=='multiple_select'||typeof raw.id!=='string'||!raw.id.trim()||typeof raw.content?.question!=='string'||!raw.content.question.trim())throw Error('Crystal Arena requires a Multiple Select Study Item.');
 const choices=raw.content.options;
 if(!Array.isArray(choices)||choices.length<2||choices.length>100)throw Error('This question needs between 2 and 100 answer options. Use Study Standard for other questions.');
 const ids=new Set();
 const options=choices.map((o,i)=>{
  if(typeof o?.id!=='string'||!o.id.trim()||ids.has(o.id)||typeof o.text!=='string'||!o.text.trim())throw Error('The question contains an invalid answer option.');
  ids.add(o.id);return Object.freeze({id:o.id,text:o.text,letter:crystalLetter(i)});
 });
 return Object.freeze({id:raw.id,question:raw.content.question,hint:typeof raw.content.hint==='string'?raw.content.hint:'',options:Object.freeze(options)});
}
export function createStudyContract(sdk){
 let submitted=false,loaded=null;
 return {hosted:!!sdk,
 async load(){if(sdk&&typeof sdk.getItem!=='function')throw Error('StudyVerse question service is unavailable.');loaded=normalizeItem(sdk?await sdk.getItem():SAMPLE);return loaded;},
 async submit(ids){
  if(submitted||!loaded)throw Error('This round cannot be submitted again.');
  if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!loaded.options.some(o=>o.id===id)))throw Error('Select at least one valid crystal before confirming.');
  if(sdk&&typeof sdk.submitAnswer!=='function')throw Error('StudyVerse submission is unavailable.');
  submitted=true;
  if(!sdk)return {status:'sample_only'};
  const result=await sdk.submitAnswer({item_id:loaded.id,response:{kind:'multiple_select',choiceIds:ids.slice()}});
  if(result?.ok===false)throw Error('StudyVerse did not accept the answer.');return result;
 },
 async exit(){if(typeof sdk?.exitToStandard!=='function')throw Error('Use the StudyVerse host controls to exit.');await sdk.exitToStandard();}
 };
}
