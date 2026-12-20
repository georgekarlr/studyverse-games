import {physics} from './visibility.js';
// Pure, composable world-space NPC traffic: no DOM, SDK or answer access.
export const TRAFFIC_CAR_COUNT = 5;
const ROAD_BANDS = [335,430,525,620,715];
const SIDE_MARGIN = 67;
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
const randomBetween = (rng,min,max) => min+(max-min)*clamp(Number(rng())||0,0,1);

// All five cars stay in separate driving-road bands below the parking bays (y <= 269).
export function createTraffic(track,rng=Math.random) {
  const offsets=[0.18,0.49,0.82,0.32,0.67];
  return ROAD_BANDS.map((laneY,id)=>({
    id,
    laneY,
    x:clamp(track.width*offsets.at(id)+randomBetween(rng,-28,28),SIDE_MARGIN,track.width-SIDE_MARGIN),
    y:laneY,
    targetY:laneY,
    direction:rng()<0.5?-1:1,
    speed:randomBetween(rng,48,100),
    turnIn:randomBetween(rng,1.4,3.6)
  }));
}

// Update traffic and check all five padded envelopes in one WASM call.
// Random decisions stay in car order. The five car objects persist across frames.
export function moveTraffic(cars,seconds,track,player,rng=Math.random) {
  const {data,kernel}=physics();
  const dt=clamp(Number.isFinite(seconds)?seconds:0,0,.05);
  for(let i=0;i<cars.length;i++){
    const car=cars[i],at=i*6;
    car.turnIn-=dt;
    if(dt>0&&car.turnIn<=0){
      if(rng()<.23)car.direction=-car.direction;
      car.speed=randomBetween(rng,48,105);
      car.targetY=car.laneY+randomBetween(rng,-8,8);
      car.turnIn=randomBetween(rng,1.4,3.6);
    }
    data[at]=car.x;data[at+1]=car.y;
    data[at+2]=car.direction*car.speed;
    data[at+3]=dt?clamp((car.targetY-car.y)/dt,-18,18):0;
    data[at+4]=car.direction;
  }
  const angle=player.heading*Math.PI/180,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  kernel.traffic(cars.length,dt,track.width-SIDE_MARGIN,player.x,player.y,25*c+41*s+37,25*s+41*c+21);
  let hit=false;
  for(let i=0;i<cars.length;i++){
    const car=cars[i],at=i*6;
    car.x=data[at];car.y=clamp(data[at+1],car.laneY-8,car.laneY+8);car.direction=data[at+4];
    if(data[at+5])hit=true;
  }
  return hit;
}
