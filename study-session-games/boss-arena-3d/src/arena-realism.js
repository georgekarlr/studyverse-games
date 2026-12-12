// Placement only; geometry is packaged offline.
export function renderHeroArmor(root,{part,detail,m}){
 if(!detail)return;
 part.fixed(root,'heroFauld',m.plate,68,0,.55);
 for(const side of [-1,1]){
  part.fixed(root,'armorRib',m.helm,(side===-1?69:70),.015,.73);
  if(detail>1)part.fixed(root,'armorRib',m.trim,(side===-1?71:72),.02,.75);
 }
}
export function renderGuardianArmor(root,{part,detail,m}){
 if(!detail)return;
 part.fixed(root,'guardianMask',m.overlay,73,0,.46);
 for(const side of [-1,1]){
  part.fixed(root,'armorRib',m.trim,(side===-1?74:75),.015,.72);
  part.fixed(root,'armorRib',m.overlay,(side===-1?76:77),0,.48);
  if(detail>1)part.fixed(root,'armorRib',m.trim,(side===-1?78:79),.025,.72);
 }
}
