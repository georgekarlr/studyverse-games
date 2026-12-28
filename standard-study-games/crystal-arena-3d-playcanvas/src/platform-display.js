import {Application,Entity,Color,createGraphicsDevice,DEVICETYPE_WEBGPU,DEVICETYPE_WEBGL2,RESOLUTION_FIXED} from 'playcanvas';
import {createLoop,observeViewport,getPerformanceProfile,registerGraphicsEffects,reportGraphicsDiagnostic} from 'studyverse/sdk';

// The SDK gates presentation only. Encounter time and input stay on the
// existing simulation loop, and paused dialogs don't run a second engine tick.
let clock=null,ready=true,demand=false,running=false;
export const display={due(){
  if(!clock)return true;
  demand=true;
  if(!running){running=true;clock.start();ready=true;}
  if(!ready)return false;
  ready=false;return true;
}};

export async function openStage(canvas,signal,availability){
  const low=getPerformanceProfile().tier==='low';
  const device=await createGraphicsDevice(canvas,{
    deviceTypes:low?[DEVICETYPE_WEBGL2]:[DEVICETYPE_WEBGPU,DEVICETYPE_WEBGL2],
    antialias:false,alpha:false,stencil:false
  });
  if(signal.aborted||![DEVICETYPE_WEBGPU,DEVICETYPE_WEBGL2].includes(device.deviceType)){
    device.destroy();throw Error('Arena graphics unavailable.');
  }
  let app,viewport,unsubscribe,paused=false,closed=false,timeout,poll;
  let aa=null,override=null,currentShadow=-1,size,last=null;
  function lost(){
    if(paused||closed)return;
    paused=true;last=null;
    availability(false,'Restoring the arena…',true);
    poll=setInterval(restored,150);
    timeout=setTimeout(()=>{
      clearInterval(poll);
      if(!closed&&paused)availability(false,'Graphics could not recover. Reopen the arena.',false);
    },10000);
  }
  function restored(){
    if(!paused||closed||device.contextLost)return;
    clearInterval(poll);clearTimeout(timeout);
    paused=false;availability(true,'Arena ready.',false);
  }
  function dispose(){
    if(closed)return;
    closed=true;clearInterval(poll);clearTimeout(timeout);
    device.off('devicelost',lost);device.off('devicerestored',restored);
    clock?.dispose();clock=null;running=demand=false;ready=true;
    viewport?.dispose();unsubscribe?.();
    if(app)app.destroy();else device.destroy();
  }
  try{
    app=new Application(canvas,{graphicsDevice:device});
    app.autoRender=false;
    const camera=new Entity('Arena camera',app);
    camera.addComponent('camera',{reverseZ:device.deviceType===DEVICETYPE_WEBGPU,clearColor:new Color(.06,.095,.15),fov:60,nearClip:.1,farClip:512});
    app.root.addChild(camera);
    const sun=new Entity('Arena light',app);
    sun.addComponent('light',{type:'directional',color:new Color(1,.96,.89),intensity:1.12,
      shadowDistance:48,shadowBias:.12,normalOffsetBias:.035});
    sun.setLocalEulerAngles(25,0,28);
    app.root.addChild(sun);
    app.scene.ambientLight.set(.57,.62,.71);
    viewport=observeViewport(canvas,metrics=>{size=metrics;},{maxDpr:low?1:1.6,maxDimension:4096});
    unsubscribe=registerGraphicsEffects({shadows(level){override=level;},antiAliasing(level){aa=level;}});
    clock=createLoop(()=>{
      if(!demand){clock.stop();running=false;}
      demand=false;ready=true;
    },{emitTelemetry:false});
    device.on('devicelost',lost);device.on('devicerestored',restored);
    reportGraphicsDiagnostic({code:'unknown_error',stage:'init',severity:'info',rendererKind:device.deviceType,rendererSupport:'supported'});
    function prepare(config){
      if(closed||paused)return null;
      if(device.contextLost){lost();return null;}
      const resolution={off:0,low:512,medium:1024,high:1536}[override]??(low?0:config.shadow);
      if(currentShadow!==resolution){
        currentShadow=resolution;
        if(resolution)sun.light.shadowResolution=resolution;
        sun.light.castShadows=resolution>0;
      }
      const {backingWidth:w,backingHeight:h}=size;
      const scale=Math.min(config.scale*(aa==='high'?1.5:aa==='low'?1.2:1),
        Math.sqrt(config.pixels/(w*h)),4096/Math.max(w,h));
      const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
      if(width!==device.width||height!==device.height)app.setCanvasResolution(RESOLUTION_FIXED,width,height);
      return {width:device.width,height:device.height,cssWidth:size.width,cssHeight:size.height,
        contacts:override!=='off',shadow:resolution};
    }
    function render(eye,target,elapsed){
      camera.setPosition(...eye);camera.lookAt(...target);
      app.update(last===null?0:Math.min(.05,Math.max(0,elapsed-last)));
      last=elapsed;app.render();
    }
    return {app,camera:camera.camera,kind:device.deviceType,prepare,render,dispose};
  }catch(error){dispose();throw error;}
}
