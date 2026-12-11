// Placement only; geometry is packaged offline.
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
