import {skeletonJoint,skeletonTransform,jointName} from './arena-skeleton.js';
import {bakedJoint,gaitPhaseFor} from './arena-baked-joints.js';
// Character presentation only. Simulation, host acknowledgment and renderer ownership remain elsewhere.
import {motionScalar} from './arena-motion-assets.js';
import {transform} from './math3d.js';
import {locomotionPose,childJoint} from './arena-rig.js';
import {PLAYER_COMBO,playerCastPose} from './arena-combo.js';
import {renderCastFocus,renderHeroMantle} from './arena-celestial-visuals.js';
import {heroMaterials,renderHeroDetails,guardianMaterials,renderGuardianPhase} from './arena-character-style.js';
import {renderHeroArmor,renderGuardianArmor} from './arena-realism.js';
import {heroMobilityPose} from './arena-mobility-visuals.js';

// Keep original transforms, material parameters, draw order and quality branches.
// The drawing adapter can later use consolidated meshes or instancing without changing poses.
export function createCharacterRenderer({draw,part,getBudget}){
  const scratch=new Float32Array(1);
  function hero(actor,t,animation){
    const budget=getBudget();
    const gaitOptions={reducedMotion:animation.reducedMotion,gaitPhase:animation.heroGaitPhase,motion:animation.heroMotion};
    const pose=locomotionPose(t,animation.moving,-1,gaitOptions),sway=pose.arm,bob=pose.bob+pose.breath*.2;
    const swing=animation.swing,cast=animation.castPose||playerCastPose(swing?.index,swing?.progress,gaitOptions),action=cast.energy;
    const ascended=animation.awaken>0,m=heroMaterials(ascended),color=ascended?'gold':PLAYER_COMBO[swing?.index]?.color||'cyan';
    const mobility=heroMobilityPose(animation);
    const actionClip=animation.moving===0&&swing&&Number.isInteger(swing.index)&&swing.index>=0&&swing.index<5&&!mobility.arm&&!mobility.knee&&!mobility.lean&&!mobility.lift?{key:'cast'+swing.index+(animation.reducedMotion?'_reduced':''),progress:swing.progress}:null;
    const root=skeletonTransform(animation.heroMotion,actor.x,bob+cast.lift+mobility.lift,actor.z,1,1,1,actor.heading+cast.yaw+pose.twist,cast.lean+mobility.lean,cast.roll);
    // Stable contact shadow stays on the floor when the character animates.
    draw('floor',transform(actor.x,.015,actor.z,.53,1,.42,actor.heading),'dark');
    // Layered silhouette, articulated legs and arms with armor plates.
    part.fixed(root,'ball',m.soft,0);
    part.fixed(root,'chest',m.plate,1,ascended?.22:0,.62);
    part.fixed(root,'ball','gold',2,.03,.75);
    part.fixed(root,'facet',ascended?'gold':'cyan',3,ascended?1.4:.9,.5);
    renderHeroDetails(root,{part,detail:budget.detail,ascended,t,reducedMotion:animation.reducedMotion,cast,motion:animation.heroMotion,actionClip});renderHeroArmor(root,{part,detail:budget.detail,m});
    part.fixed(root,'ball','gold',4,0,.7);
    renderHeroMantle(root,{part,detail:budget.detail,cast,sway,ascended,reducedMotion:animation.reducedMotion,motion:animation.heroMotion,actionClip});
    if(budget.detail){part.fixed(root,'facet','silver',5,0,.7);part.fixed(root,'ring','gold',6,.04,.7);}
    if(budget.detail>1){part.fixed(root,'engravedSeal',m.trim,7,.04,.7);part.fixed(root,'facet','gold',8,.1,.8);part.fixed(root,'facet','cyan',9,.55);}
    for(const side of [-1,1]){
      const gait=side===-1?pose:locomotionPose(t,animation.moving,side,gaitOptions);
      const casting=side===1&&(swing||action>.02);
      const shoulder=skeletonJoint(root,animation.heroMotion,jointName('shoulder',side),{x:side*.37,y:1.49,ry:casting?cast.armYaw:0,rx:gait.arm*(1-action*.75)+(casting?cast.armPitch:cast.offArm)+mobility.arm,rz:side*.20+(casting?cast.armRoll:cast.roll*.5)},actionClip);
      const elbow=skeletonJoint(shoulder,animation.heroMotion,jointName('elbow',side),{y:-.34,rx:gait.elbow*(1-action*.5)+(casting?cast.elbow:0)},actionClip);
      part.fixed(shoulder,'shoulder',m.helm,10,0,.74);
      if(budget.detail)part.fixed(shoulder,'shoulder',ascended?'gold':'blue',(side===-1?11:12),.04,.65);
      part.fixed(shoulder,'ball',m.plate,13,0,.5);
      part.fixed(elbow,'greave',m.trim,14,0,.75);
      part.fixed(elbow,'ball',m.core,15,action>0?.9:.15);
      const hand=skeletonJoint(elbow,animation.heroMotion,jointName('hand',side),{y:-.31,rx:-cast.elbow*.22},actionClip);part.fixed(hand,'facet',m.helm,16,.02,.65);
      if(budget.detail)part.fixed(hand,'facet',m.trim,(side===-1?17:18),.02,.65);
      if(swing&&casting){const options={part:part.effect||part,detail:budget.detail,reducedMotion:animation.reducedMotion};if(part.castFocus)part.castFocus(elbow,swing,cast,color,options);else renderCastFocus(elbow,swing,cast,color,options);}
      const phase=animation.moving===1&&action===0?gaitPhaseFor(t,gaitOptions,side):NaN;
      const hip=bakedJoint(root,animation.heroMotion,'hip',side,!cast.hip?phase:NaN,{x:side*.15,y:.82,rx:gait.hip*(1-action*.6)+side*cast.hip},actionClip);
      const knee=bakedJoint(hip,animation.heroMotion,'knee',side,!cast.knee&&!mobility.knee?phase:NaN,{y:-.39,rx:gait.knee*(1-action*.5)+cast.knee+mobility.knee},actionClip);
      part.fixed(hip,'greave',m.soft,19,0,.12);
      part.fixed(knee,'ball','silver',20,0,.65);
      part.fixed(knee,'greave',m.plate,21,0,.5);
      const foot=bakedJoint(knee,animation.heroMotion,'foot',side,animation.moving===1?gaitPhaseFor(t,gaitOptions,side):NaN,{y:-.34,z:.06,rx:gait.ankle});part.fixed(foot,'greave',m.trim,22,0,.72);
      if(budget.detail){part.fixed(shoulder,'facet','gold',(side===-1?23:24),.04,.75);part.fixed(knee,'facet','silver',25,0,.7);}
    }
  }
  function guardian(actor,t,protectedState,animation){
    const budget=getBudget();
    const scale=animation.victory?Math.max(.05,1-animation.victory):1,m=guardianMaterials(animation.phase||1);
    const action=animation.guardianPose||{arm:0,lean:0,knee:0,lift:0,stride:1,elbow:1};
    const gaitAmount=animation.bossMoving*action.stride,gaitOptions={guardian:true,reducedMotion:animation.reducedMotion,gaitPhase:animation.gaitPhase,motion:animation.guardianMotion};
    const pose=locomotionPose(t,gaitAmount,-1,gaitOptions);
    const ga=animation.guardianAction,key=ga?.kind||'idle',actionClip=gaitAmount===0?{key:key+(animation.reducedMotion&&(key==='dash_travel'||key==='blink_travel')?'_reduced':''),progress:ga?.progress}:null;
    const root=skeletonTransform(animation.guardianMotion,actor.x,pose.bob+pose.breath+action.lift,actor.z,scale,scale,scale,actor.heading,action.lean);
    const pulse=animation.reducedMotion?.65:(animation.guardianMotion?.tracks.pulse?motionScalar(animation.guardianMotion.tracks.pulse,t*2.2/(2*Math.PI),scratch):.6+.25*Math.sin(t*2.2));
    draw('floor',transform(actor.x,.012,actor.z,1.65*scale,1,1.2*scale,actor.heading),'dark');
    part.fixed(root,'ball','slate',26);
    part.fixed(root,'guardianPlate',m.plate,27,0,.35);
    if(budget.detail)part.fixed(root,'guardianPlate',m.overlay,28,.015,.48);
    part.fixed(root,'facet','gold',29,0,.7);
    part(root,'crystal',m.core,0,2.64,.78,.38,.42,.24,animation.reducedMotion?0:(animation.authorClock?.core??t)*.45,0,0,pulse,.6);
    part.fixed(root,'guardianCrown',m.plate,30,0,.45);
    if(budget.detail)part.fixed(root,'guardianCrown','gold',31,.05,.65);
    renderGuardianArmor(root,{part,detail:budget.detail,m});
    part.fixed(root,'ball','dark',32);
    if(budget.detail){part.fixed(root,'ring','gold',33,.08,.7);part.fixed(root,'facet','silver',34,.02,.55);}
    part.fixed(root,'guardianEyes',m.core,35,1.0);
    part.fixed(root,'guardianHorns','gold',36,0,.65);
    for(const side of [-1,1]){
      const gait=side===-1?pose:locomotionPose(t,gaitAmount,side,gaitOptions);
      const phase=gaitAmount===1?gaitPhaseFor(t,gaitOptions,side):NaN;
      const arm=bakedJoint(root,animation.guardianMotion,'arm',side,!action.arm?phase:NaN,{x:side*1.08,y:2.82,rx:action.arm+gait.arm,rz:side*.20},actionClip);
      const elbow=skeletonJoint(arm,animation.guardianMotion,jointName('elbow',side),{y:-.64,rx:gait.elbow*action.elbow});
      part.fixed(arm,'shoulder',m.plate,37,0,.35);
      part.fixed(arm,'facet',m.core,(side===-1?38:39),.45);
      part.fixed(arm,'ball','slate',40);
      part.fixed(elbow,'ring','gold',41,.15,.6);
      part.fixed(elbow,'facet',m.plate,42);
      part.fixed(elbow,'facet',m.core,43,.6);
      const leg=bakedJoint(root,animation.guardianMotion,'hip',side,phase,{x:side*.48,y:1.6,rx:gait.hip});
      const knee=bakedJoint(leg,animation.guardianMotion,'knee',side,!action.knee?phase:NaN,{y:-.69,rx:gait.knee+action.knee},actionClip);
      part.fixed(leg,'facet',m.plate,44,0,.35);
      part.fixed(knee,'facet','slate',45);
      part.fixed(knee,'plinth',m.plate,46,0,.45);
      if(budget.detail){part.fixed(arm,'facet','gold',(side===-1?47:48),.08,.65);part.fixed(leg,'facet','purple',49,.45);}
    }
    if(budget.detail>1){part.fixed(root,'facet','gold',116,.06,.7);part.fixed(root,'facet','gold',117,.06,.7);}
    if(budget.detail>1){part.fixed(root,'engravedSeal',m.trim,51,.07,.68);for(const side of [-1,1])part.fixed(root,'templeFiligree',m.trim,(side===-1?52:53),.04,.65);}
    renderGuardianPhase(root,{phase:animation.phase||1,part,t:animation.authorClock?.phase??t,detail:budget.detail,reducedMotion:animation.reducedMotion,phaseTransition:animation.phaseTransition,motion:animation.guardianMotion});
    if(protectedState){const effect=part.effect||part;for(const side of [-1,1])effect(root,'crystal','ice',side*1.23,3.6,-.12,.10,.29,.10,animation.reducedMotion?0:t*.35,0,side*.20,.55);}
  }
  return {hero,guardian};
}
