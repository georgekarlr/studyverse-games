import {Color,Entity,RESOLUTION_FIXED} from 'playcanvas';
import {getPerformanceProfile,observeViewport,registerGraphicsEffects} from 'studyverse/sdk';

export function createDisplay(app,field){
  const device=app.graphicsDevice;
  const light=new Entity('Temple sunlight',app);
  light.addComponent('light',{type:'directional',color:new Color(1,.96,.89),intensity:1.12,
    shadowDistance:42,shadowBias:.12,normalOffsetBias:.035});
  light.setLocalEulerAngles(25,0,28);
  app.root.addChild(light);
  app.scene.ambientLight.set(.57,.62,.71);
  const low=getPerformanceProfile().tier==='low';
  let aa=null,contacts=true,size=null;
  function shadows(level){
    contacts=level!=='off';
    const resolution={low:512,medium:1024,high:1536}[level]||0;
    if(resolution)light.light.shadowResolution=resolution;
    light.light.castShadows=resolution>0;
  }
  // StudyVerse supplies the scaled pixel dimensions. Cap the final pixel
  // budget even when supersampling to avoid large allocations on phones.
  function resize(){
    if(!size||device.contextLost)return;
    const {backingWidth:w,backingHeight:h}=size;
    const scale=Math.min(aa==='high'?1.5:aa==='low'?1.2:1,
      Math.sqrt((low?786432:2073600)/(w*h)),4096/Math.max(w,h));
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    if(width!==device.width||height!==device.height)app.setCanvasResolution(RESOLUTION_FIXED,width,height);
  }
  shadows(null);
  const unregister=registerGraphicsEffects({shadows,antiAliasing(level){aa=level;resize();}});
  const viewport=observeViewport(field,metrics=>{size=metrics;resize();},{maxDpr:low?1:1.6,maxDimension:4096});
  return {get contacts(){return contacts;},resize,dispose(){unregister();viewport.dispose();}};
}
