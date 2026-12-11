// Safe, stage-specific graphics diagnostics; never expose asset paths or driver logs.
export function graphicsFailure(code,stage,message,rendererSupport){
 const error=new Error(message);
 error.graphics={code,stage,message,...(rendererSupport?{rendererSupport}:{})};
 return error;
}
export function describeGraphicsFailure(error,stage='init'){
 if(error?.graphics)return error.graphics;
 const message=stage==='decode'?'Offline graphics could not be validated. Re-import the complete game.':stage==='compile'?'Graphics shader setup failed. Retry on a compatible browser.':stage==='upload'?'Graphics resources could not be uploaded. Retry launch.':stage==='recovery'?'Graphics recovery failed. Reopen the game.':stage==='render'?'Graphics rendering failed. Retry launch.':'Graphics initialization failed. Retry on a WebGL 2 compatible browser.';
 return {code:'unknown_error',stage,message};
}
