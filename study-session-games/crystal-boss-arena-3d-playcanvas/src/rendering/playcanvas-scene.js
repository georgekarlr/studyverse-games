import {Application,createGraphicsDevice,DEVICETYPE_WEBGPU,DEVICETYPE_WEBGL2} from 'playcanvas';
import {getPerformanceProfile,reportGraphicsDiagnostic} from 'studyverse/sdk';
import {ArenaStartupError,fail} from '../arena-errors.js';
import {createArenaCamera} from './camera.js';
import {createDisplay} from './display.js';
import {createTempleScene} from './temple.js';
import {createAssetPresentation} from './asset-scene.js';
import {createPoseScheduler} from './pose-scheduler.js';

// A fresh canvas per attempt lets WebGL take over after a WebGPU setup
// failure. The focusable input surface and the session stay mounted.
async function openDevice(low,signal){
  async function request(types){
    const element=document.createElement('canvas');
    const device=await createGraphicsDevice(element,{deviceTypes:types,antialias:false,alpha:false,stencil:false});
    if(signal.aborted){device.destroy();fail('cancelled');}
    if(device.deviceType!==DEVICETYPE_WEBGL2&&device.deviceType!==DEVICETYPE_WEBGPU){
      device.destroy();fail('device');
    }
    return device;
  }
  if(!low&&navigator.gpu){
    let timer,expired=false;
    const attempt=request([DEVICETYPE_WEBGPU,DEVICETYPE_WEBGL2]).then(device=>{
      if(expired){device.destroy();return null;}
      return device;
    });
    try{
      const timeout=new Promise(resolve=>{timer=setTimeout(()=>{expired=true;resolve(null);},5000);});
      const device=await Promise.race([attempt,timeout]);
      if(device)return device;
    }catch{ /* Try a new WebGL canvas below. */ }
    finally{clearTimeout(timer);}
  }
  if(signal.aborted)fail('cancelled');
  return request([DEVICETYPE_WEBGL2]);
}

export async function createPlayCanvasScene({assets,canvas,layout,signal,onAvailability,onFailure}){
  const device=await openDevice(getPerformanceProfile().tier==='low',signal);
  const element=device.canvas;
  let app,camera,display,temple,poses,closed=false,paused=false,failed=false;
  let recoveryTimer=0,poll=0,lastReport=-Infinity;
  const presentation=createAssetPresentation();
  const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function resetClock(){camera?.resetClock();poses?.reset();}
  function dispose(){
    if(closed)return;
    closed=true;clearTimeout(recoveryTimer);clearInterval(poll);
    signal.removeEventListener('abort',dispose);
    device.off('devicelost',lost);device.off('devicerestored',restored);
    display?.dispose();poses?.dispose();temple?.dispose();
    if(app)app.destroy();else device.destroy();
    element.remove();
  }
  function lost(){
    if(paused||closed||failed)return;
    paused=true;resetClock();onAvailability(false,'Restoring the arena…');
    // WebGPU can restore without a WebGL restoration event.
    poll=setInterval(restored,150);
    recoveryTimer=setTimeout(()=>{
      if(closed||!paused)return;
      failed=true;clearInterval(poll);onFailure(new ArenaStartupError('context'),'render');
    },10000);
  }
  function restored(){
    if(!paused||closed||failed||device.contextLost)return;
    clearTimeout(recoveryTimer);clearInterval(poll);
    display.resize();paused=false;onAvailability(true,'');
  }
  try{
    if(signal.aborted)fail('cancelled');
    canvas.append(element);
    app=new Application(element,{graphicsDevice:device});
    // One host-paced clock. Starting PlayCanvas's automatic tick as well
    // would keep animating behind questions and draw a second frame.
    app.autoRender=false;
    camera=createArenaCamera(app);
    display=createDisplay(app,canvas);
    poses=createPoseScheduler(assets.meshes);
    temple=createTempleScene(app,assets,layout);
    device.on('devicelost',lost);device.on('devicerestored',restored);
    signal.addEventListener('abort',dispose,{once:true});
  }catch(error){dispose();throw error;}

  function draw(view,mark){
    if(closed||failed||paused)return;
    if(device.contextLost){
      lost();
      return;
    }
    try{
      const dt=camera.frame(view,device.width,device.height);
      const commands=presentation.frame(view,reduced,getPerformanceProfile().particleScale??1);
      mark?.('effects');
      poses.prepare(commands,view.elapsed);
      temple.submit(commands,display.contacts);
      mark?.('animation');
      app.update(dt);
      app.render();
      mark?.('render');
      const now=performance.now();
      if(now-lastReport>=1000){
        lastReport=now;
        reportGraphicsDiagnostic({code:'unknown_error',stage:'render',severity:'info',
          rendererKind:device.deviceType,metrics:{canvasWidth:device.width,canvasHeight:device.height}});
      }
    }catch(error){
      if(device.contextLost){lost();return;}
      failed=true;onFailure(error,'render');
    }
  }
  return {draw,hitsWarden:camera.hitsWarden,resetClock,dispose};
}
