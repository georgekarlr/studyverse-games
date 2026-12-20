import {reportGraphicsDiagnostic} from 'studyverse/sdk';
// Only allowlisted messages and numeric WebGL codes reach the player UI.
const MESSAGES=Object.freeze({
 item:'Crystal Boss Arena requires a valid supported study question.',
 count:'This question exceeds the supported arena capacity.',
 option:'This question contains an invalid or duplicate identity.',
 question_service:'StudyVerse could not provide the question. Reopen the study item.',
 arena_state:'The arena could not prepare the question layout.',
 webgl:'WebGL 2 is unavailable on this device or browser.',
 context:'WebGL 2 was interrupted while preparing the arena.',
 wasm:'The arena could not start WebAssembly. Open the complete game in an updated StudyVerse player with WebAssembly enabled.',
 asset_service:'The offline asset service is unavailable. Re-import and save the complete game.',
 asset_missing:'Required game assets are missing. Re-import and save the complete game.',
 asset_read:'StudyVerse could not deliver the offline graphics. Re-import and save the complete game.',
 mesh:'The offline 3D models are incomplete or invalid. Re-import the complete game.',
 ui:'The offline interface artwork is incomplete or invalid. Re-import the complete game.',
 material:'The offline material data is incomplete or invalid. Re-import the complete game.',
 shader_compile:'A native 3D shader could not compile on this device.',
 shader_link:'The native 3D shader program could not link on this device.',
 shadow:'The GPU could not prepare the shadow framebuffer.',
 allocation:'The GPU could not create a required graphics resource.',
 graphics_contract:'The graphics module contract is incomplete. Re-import and save the complete game.',
 palette_dimensions:'The required animation palette dimensions are unsupported or invalid. Re-import the complete game or use a compatible WebGL 2 device.',
 controls:'The arena controls could not initialize. Re-import the complete game.',
 render:'The arena could not draw the scene. Reopen the study session.',
 cancelled:'Arena preparation was cancelled.',
 startup:'The arena could not initialize. Reopen the game.'
});
const STAGES=Object.freeze({shader:'Shader setup',shadow:'Shadow texture setup',material:'Material texture setup',mesh:'Mesh upload',vertex_upload:'Vertex buffer upload',index_upload:'Index buffer upload',vertex_layout:'Vertex layout setup',instance_setup:'Instance buffer setup',palette_setup:'Animation palette allocation',palette_upload:'Animation palette upload',instance:'Instance upload',frame:'Scene rendering',setup:'Graphics setup'});
const GL_ERRORS=Object.freeze({1280:'Invalid graphics enum',1281:'Invalid graphics value',1282:'Invalid graphics operation',1285:'Graphics memory allocation failed',1286:'Invalid framebuffer operation',37442:'Graphics context lost'});
export class ArenaStartupError extends Error{
 constructor(code,detail=null){super(MESSAGES[code]||MESSAGES.startup);this.name='ArenaStartupError';this.code=code;this.detail=detail;}
}
export function fail(code){throw new ArenaStartupError(code);}
export function checkGraphics(gl,stage){
 const status=gl.getError();if(status===gl.NO_ERROR)return;
 reportGraphicsDiagnostic({code:Object.hasOwn(GL_ERRORS,status)?status:'unknown_error',stage:stage==='frame'?'render':stage==='shader'?'compile':'upload',severity:status===37442?'warn':'error',rendererKind:'webgl2'});
 throw new ArenaStartupError('gpu',{stage:STAGES[stage]||STAGES.setup,status:Number.isSafeInteger(status)?status:null});
}
// Keep raw exceptions, game paths and study data out of host diagnostics.
export function reportArenaFailure(error,stage){
 const reason=error instanceof ArenaStartupError?error.code:null;
 if(reason==='cancelled'||reason==='gpu'||reason==='webgl')return; // Already reported or intentionally cancelled.
 let code='unknown_error';
 if(reason==='asset_missing')code='asset_missing';
 else if(reason==='asset_read'||reason==='asset_service')code='managed_asset_read_failed';
 else if(['mesh','material','ui','graphics_contract'].includes(reason))code='asset_integrity';
 else if(reason==='wasm'||reason==='shader_compile'||reason==='shader_link')stage='compile';
 else if(stage==='render')code='runtime_interrupted';
 reportGraphicsDiagnostic({code,stage,severity:'error'});
}
export function safeArenaMessage(error,fallback='startup'){
 if(error instanceof ArenaStartupError){
  if(error.code==='gpu'){const d=error.detail||{},stage=Object.values(STAGES).includes(d.stage)?d.stage:STAGES.setup,status=Number.isSafeInteger(d.status)?d.status:null;return stage+': '+(GL_ERRORS[status]||'Graphics error')+(status===null?'':' ('+status+')')+'.';}
  return MESSAGES[error.code]||MESSAGES.startup;
 }
 return MESSAGES[fallback]||MESSAGES.startup;
}
