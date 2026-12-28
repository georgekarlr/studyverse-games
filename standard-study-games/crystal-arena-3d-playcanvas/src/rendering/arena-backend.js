import {reportGraphicsDiagnostic} from 'studyverse/sdk';
import {openStage} from '../platform-display.js';
import {createPoseWork} from './pose-work.js';
import {createCrystalPresentation} from './crystal-visuals.js';
import {createAssetPresentation} from './asset-scene.js';
import {createTempleScene} from './temple.js';

export async function createArenaBackend({canvas,layout,assets,signal,camera,quality,availability,labels}){
  let closed=false,failed=false,temple,poses,crystals,lastReport=-Infinity;
  function status(ok,message,recovering=false){
    if(!ok)labels.hide();
    if(!ok&&!recovering)failed=true;
    quality.resetClock();poses?.reset();
    availability(ok,message,recovering);
  }
  const stage=await openStage(canvas,signal,status);
  const presentation=createAssetPresentation(assets.meshes);
  function dispose(){
    if(closed)return;
    closed=true;signal.removeEventListener('abort',dispose);
    labels.clear();crystals?.clear();poses?.dispose();temple?.dispose();stage.dispose();
  }
  try{
    if(signal.aborted)throw Error('Cancelled');
    crystals=createCrystalPresentation(assets.meshes);
    poses=createPoseWork(assets.meshes);
    temple=createTempleScene(stage.app,assets,layout);
    signal.addEventListener('abort',dispose,{once:true});
  }catch(error){dispose();throw error;}
  function draw(view){
    if(closed||failed)return;
    try{
      const now=performance.now(),config=quality.config(),size=stage.prepare(config);
      if(!size)return;
      if(view.layout!==layout){
        layout=view.layout;temple.rebuild(layout);crystals.clear();poses.reset();
      }
      const frame=camera.frame(view,size.width,size.height);
      const visuals=crystals.frame(view,frame.reduced);
      const commands=presentation.frame(view,frame.reduced,visuals);
      const poseStart=performance.now();
      poses.prepare(commands,view.elapsed);
      temple.submit(commands,size.contacts);
      const renderStart=performance.now();
      stage.render(frame.eye,frame.target,view.elapsed);
      const end=performance.now();
      labels.update(view,visuals,stage.camera,size.cssWidth,size.cssHeight);
      const active=view.phase==='playing'&&!view.paused&&!document.hidden;
      const report={...size,tier:config.name,kind:stage.kind,cpuMs:end-renderStart,gpuMs:null,
        backlogMs:view.presentation?.backlogMs??0,discardedMs:view.presentation?.discardedMs??0};
      quality.sample(now,active,report,true);
      if(now-lastReport>=1000){
        lastReport=now;
        const stats=quality.view().stats;
        const metrics={canvasWidth:size.width,canvasHeight:size.height,cpuSubmissionMs:report.cpuMs,
          physicsMs:view.presentation?.physicsMs,effectsMs:poseStart-now,
          animationMs:renderStart-poseStart,renderMs:report.cpuMs};
        if(active&&stats?.frameMs>0){
          metrics.fps=Math.min(240,1000/stats.frameMs);
          metrics.frameIntervalP50Ms=stats.p50;metrics.frameIntervalP95Ms=stats.p95;
          metrics.worstFrameIntervalMs=stats.worst;metrics.longFrameCount=stats.longFrames;
        }
        reportGraphicsDiagnostic({code:'unknown_error',stage:'render',severity:'info',rendererKind:stage.kind,metrics});
      }
    }catch{
      status(false,'The arena could not be drawn. Reopen the game.');
      reportGraphicsDiagnostic({code:'runtime_interrupted',stage:'render',severity:'error',rendererKind:stage.kind});
    }
  }
  return {draw,dispose};
}
