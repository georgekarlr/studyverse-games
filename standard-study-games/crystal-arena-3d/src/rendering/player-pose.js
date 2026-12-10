// Rigid articulated poses: foot travel follows actual displacement, not frame count.
export function playerPose(player,reduced){
 const running=Math.min(1,Math.max(0,player.speed/5.2)),stride=reduced?0:Math.sin(player.gait)*running,body=reduced?0:Math.abs(Math.cos(player.gait))*running*.055;
 const dash=player.skill==='dash'&&!reduced;
 return {stride,body,lean:dash?.30:reduced?0:.08*running,arm:stride*.52,leg:stride*.47,footLift:reduced?0:running*.095};
}
