// Character presentation only. Simulation, host acknowledgment and renderer ownership remain elsewhere.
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
  function hero(actor,t,animation){
    const budget=getBudget();
    const gaitOptions={reducedMotion:animation.reducedMotion,gaitPhase:animation.heroGaitPhase};
    const pose=locomotionPose(t,animation.moving,-1,gaitOptions),sway=pose.arm,bob=pose.bob+pose.breath*.2;
    const swing=animation.swing,cast=animation.castPose||playerCastPose(swing?.index,swing?.progress,gaitOptions),action=cast.energy;
    const ascended=animation.awaken>0,m=heroMaterials(ascended),color=ascended?'gold':PLAYER_COMBO[swing?.index]?.color||'cyan';
    const mobility=heroMobilityPose(animation);
    const root=transform(actor.x,bob+cast.lift+mobility.lift,actor.z,1,1,1,actor.heading+cast.yaw+pose.twist,cast.lean+mobility.lean,cast.roll);
    // Stable contact shadow stays on the floor when the character animates.
    draw('floor',transform(actor.x,.015,actor.z,.53,1,.42,actor.heading),'dark');
    // Layered silhouette, articulated legs and arms with armor plates.
    part(root,'ball',m.soft,0,1.03,0,.29,.55,.20);
    part(root,'chest',m.plate,0,1.36,.015,.37,.36,.25,0,0,0,ascended?.22:0,.62);
    part(root,'ball','gold',0,1.34,.22,.25,.22,.08,0,0,0,.03,.75);
    part(root,'facet',ascended?'gold':'cyan',0,1.42,.30,.085,.12,.045,0,0,0,ascended?1.4:.9,.5);
    renderHeroDetails(root,{part,detail:budget.detail,ascended,t,reducedMotion:animation.reducedMotion,cast});renderHeroArmor(root,{part,detail:budget.detail,m});
    part(root,'ball','gold',0,.93,0,.29,.075,.22,0,0,0,0,.7);
    renderHeroMantle(root,{part,detail:budget.detail,cast,sway,ascended,reducedMotion:animation.reducedMotion});
    if(budget.detail){part(root,'facet','silver',0,1.16,.21,.22,.12,.07,0,0,0,0,.7);part(root,'ring','gold',0,1.53,0,.26,.15,.26,0,0,0,.04,.7);}
    if(budget.detail>1){part(root,'engravedSeal',m.trim,0,1.42,.346,.14,.16,.14,0,0,0,.04,.7);part(root,'facet','gold',0,.91,.25,.09,.11,.05,0,0,0,.1,.8);part(root,'facet','cyan',0,1.94,.21,.045,.055,.04,0,0,0,.55);}
    for(const side of [-1,1]){
      const gait=side===-1?pose:locomotionPose(t,animation.moving,side,gaitOptions);
      const casting=side===1&&(swing||action>.02);
      const shoulder=childJoint(root,{x:side*.37,y:1.49,ry:casting?cast.armYaw:0,rx:gait.arm*(1-action*.75)+(casting?cast.armPitch:cast.offArm)+mobility.arm,rz:side*.20+(casting?cast.armRoll:cast.roll*.5)});
      const elbow=childJoint(shoulder,{y:-.34,rx:gait.elbow*(1-action*.5)+(casting?cast.elbow:0)});
      part(shoulder,'shoulder',m.helm,0,0,0,.21,.19,.24,0,0,0,0,.74);
      if(budget.detail)part(shoulder,'shoulder',ascended?'gold':'blue',side*.06,.035,.015,.145,.12,.17,0,0,side*.12,.04,.65);
      part(shoulder,'ball',m.plate,0,-.27,0,.12,.24,.12,0,0,0,0,.5);
      part(elbow,'greave',m.trim,0,-.13,0,.14,.18,.13,0,0,0,0,.75);
      part(elbow,'ball',m.core,0,-.25,.035,.09,.09,.09,0,0,0,action>0?.9:.15);
      const hand=childJoint(elbow,{y:-.31,rx:-cast.elbow*.22});part(hand,'facet',m.helm,0,-.04,.01,.10,.105,.09,0,0,0,.02,.65);
      if(budget.detail)part(hand,'facet',m.trim,-side*.085,-.015,.035,.045,.065,.044,0,0,side*.22,.02,.65);
      if(swing&&casting)renderCastFocus(elbow,swing,cast,color,{part,detail:budget.detail,reducedMotion:animation.reducedMotion});
      const hip=childJoint(root,{x:side*.15,y:.82,rx:gait.hip*(1-action*.6)+side*cast.hip});
      const knee=childJoint(hip,{y:-.39,rx:gait.knee*(1-action*.5)+cast.knee+mobility.knee});
      part(hip,'greave',m.soft,0,-.18,0,.135,.245,.14,0,0,0,0,.12);
      part(knee,'ball','silver',0,0,.035,.155,.15,.14,0,0,0,0,.65);
      part(knee,'greave',m.plate,0,-.18,0,.12,.24,.12,0,0,0,0,.5);
      const foot=childJoint(knee,{y:-.34,z:.06,rx:gait.ankle});part(foot,'greave',m.trim,0,0,.02,.135,.12,.20,0,0,0,0,.72);
      if(budget.detail){part(shoulder,'facet','gold',side*.12,.08,.08,.10,.12,.14,0,0,0,.04,.75);part(knee,'facet','silver',0,-.17,.10,.09,.17,.05,0,0,0,0,.7);}
    }
  }
  function guardian(actor,t,protectedState,animation){
    const budget=getBudget();
    const scale=animation.victory?Math.max(.05,1-animation.victory):1,m=guardianMaterials(animation.phase||1);
    const action=animation.guardianPose||{arm:0,lean:0,knee:0,lift:0,stride:1,elbow:1};
    const gaitAmount=animation.bossMoving*action.stride,gaitOptions={guardian:true,reducedMotion:animation.reducedMotion,gaitPhase:animation.gaitPhase};
    const pose=locomotionPose(t,gaitAmount,-1,gaitOptions);
    const root=transform(actor.x,pose.bob+pose.breath+action.lift,actor.z,scale,scale,scale,actor.heading,action.lean);
    const pulse=animation.reducedMotion?.65:.6+.25*Math.sin(t*2.2);
    draw('floor',transform(actor.x,.012,actor.z,1.65*scale,1,1.2*scale,actor.heading),'dark');
    part(root,'ball','slate',0,2.04,0,.84,1.22,.63);
    part(root,'guardianPlate',m.plate,0,2.60,.03,.98,.79,.72,0,0,0,0,.35);
    if(budget.detail)part(root,'guardianPlate',m.overlay,0,2.66,.18,.83,.61,.60,0,0,0,.015,.48);
    part(root,'facet','gold',0,2.62,.60,.62,.52,.19,0,0,0,0,.7);
    part(root,'crystal',m.core,0,2.64,.78,.38,.42,.24,animation.reducedMotion?0:t*.45,0,0,pulse,.6);
    part(root,'guardianCrown',m.plate,0,3.56,0,.53,.53,.47,0,0,0,0,.45);
    if(budget.detail)part(root,'guardianCrown','gold',0,3.91,-.025,.40,.15,.35,0,0,0,.05,.65);
    renderGuardianArmor(root,{part,detail:budget.detail,m});
    part(root,'ball','dark',0,3.55,.50,.38,.14,.10);
    if(budget.detail){part(root,'ring','gold',0,2.12,0,.69,.22,.69,0,0,0,.08,.7);part(root,'facet','silver',0,3.82,.37,.18,.14,.09,0,0,0,.02,.55);}
    for(const side of [-1,1]){
      part(root,'facet',m.core,side*.17,3.57,.59,.09,.065,.06,0,0,0,1.0);
      part(root,'spike','gold',side*.35,3.98,0,.16,.39,.15,0,0,-side*.35,0,.65);
      const gait=side===-1?pose:locomotionPose(t,gaitAmount,side,gaitOptions);
      const arm=childJoint(root,{x:side*1.08,y:2.82,rx:action.arm+gait.arm,rz:side*.20});
      const elbow=childJoint(arm,{y:-.64,rx:gait.elbow*action.elbow});
      part(arm,'shoulder',m.plate,0,0,0,.52,.5,.49,0,0,0,0,.35);
      part(arm,'facet',m.core,side*.25,.32,0,.20,.42,.24,0,0,side*.25,.45);
      part(arm,'ball','slate',0,-.56,0,.28,.53,.28);
      part(elbow,'ring','gold',0,0,0,.34,.28,.34,0,0,0,.15,.6);
      part(elbow,'facet',m.plate,0,-.39,.04,.41,.48,.38);
      part(elbow,'facet',m.core,0,-.51,.37,.18,.21,.12,0,0,0,.6);
      const leg=childJoint(root,{x:side*.48,y:1.6,rx:gait.hip});
      const knee=childJoint(leg,{y:-.69,rx:gait.knee+action.knee});
      part(leg,'facet',m.plate,0,-.39,0,.41,.48,.44,0,0,0,0,.35);
      part(knee,'facet','slate',0,-.49,.06,.39,.48,.44);
      part(knee,'plinth',m.plate,0,-.70,.21,.46,.20,.60,0,0,0,0,.45);
      if(budget.detail){part(arm,'facet','gold',side*.30,.08,.30,.17,.23,.10,0,0,0,.08,.65);part(leg,'facet','purple',0,-.64,.42,.12,.24,.08,0,0,0,.45);}
      if(budget.detail>1)part(root,'facet','gold',side*.68,2.29,.56,.13,.25,.09,0,0,side*.32,.06,.7);
    }
    if(budget.detail>1){part(root,'engravedSeal',m.trim,0,2.64,.91,.50,.54,.30,0,0,0,.07,.68);for(const side of [-1,1])part(root,'templeFiligree',m.trim,side*.60,2.45,.70,.16,.24,.16,0,0,side*.20,.04,.65);}
    renderGuardianPhase(root,{phase:animation.phase||1,part,t,detail:budget.detail,reducedMotion:animation.reducedMotion,phaseTransition:animation.phaseTransition});
    if(protectedState){for(const side of [-1,1])part(root,'crystal','ice',side*1.23,3.6,-.12,.10,.29,.10,animation.reducedMotion?0:t*.35,0,side*.20,.55);}
  }
  return {hero,guardian};
}
