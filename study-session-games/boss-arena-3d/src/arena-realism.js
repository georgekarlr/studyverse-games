// Shared original hard-surface meshes; no extra downloads or gameplay collision changes.
import {buildProfileMesh} from './arena-assets.js';
const profiles={
 templeShaft:[[-1,.94,.94],[-.92,1,1],[-.82,.89,.89],[-.72,.76,.76],[.58,.71,.71],[.72,.79,.79],[.83,.94,.94],[.94,1,1],[1,.90,.90]],
 heroFauld:[[-1,.83,.77],[-.77,1,.92],[-.20,.91,1],[.45,.85,.87],[1,.72,.71]],
 guardianMask:[[-1,.58,.71],[-.77,.88,.89],[-.25,1,1],[.24,.92,.94],[.67,.77,.82],[1,.47,.57]],
 armorRib:[[-1,.48,.61],[-.76,.78,.84],[0,1,1],[.76,.83,.87],[1,.52,.57]]
};
export function createRealismMeshes(){return Object.fromEntries(Object.entries(profiles).map(([id,profile])=>[id,buildProfileMesh(profile)]));}
export function renderHeroArmor(root,{part,detail,m}){
 if(!detail)return;
 part(root,'heroFauld',m.plate,0,.96,.015,.30,.15,.22,0,0,0,0,.55);
 for(const side of [-1,1]){
  part(root,'armorRib',m.helm,side*.22,1.36,.19,.11,.22,.10,0,0,-side*.21,.015,.73);
  if(detail>1)part(root,'armorRib',m.trim,side*.23,1.19,.20,.08,.075,.075,0,0,side*.18,.02,.75);
 }
}
export function renderGuardianArmor(root,{part,detail,m}){
 if(!detail)return;
 part(root,'guardianMask',m.overlay,0,3.46,.28,.39,.34,.23,0,0,0,0,.46);
 for(const side of [-1,1]){
  part(root,'armorRib',m.trim,side*.48,3.40,.21,.12,.33,.14,0,0,side*.23,.015,.72);
  part(root,'armorRib',m.overlay,side*.72,2.13,.39,.22,.30,.15,0,0,-side*.26,0,.48);
  if(detail>1)part(root,'armorRib',m.trim,side*.74,2.90,.51,.14,.27,.10,0,0,side*.24,.025,.72);
 }
}
