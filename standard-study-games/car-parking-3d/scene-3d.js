// Perspective 3D software renderer: world coordinates, elevated meshes,
// camera-space projection, near-plane clipping and depth-sorted opaque faces.
// Canvas2D draws projected 3D geometry without external engines or network.
import {blend,reducedMotion} from './visual-motion.js';
import {createGpuView,perspectiveMatrix} from './gpu-view.js';
function makeCamera(x,y,width,height,mode){
  const overhead=mode==='overhead',offset=overhead?80:420,elevation=overhead?820:560,cam={x,y:y+offset,z:elevation},length=Math.hypot(offset,elevation),cos=offset/length,sin=elevation/length;
  const focal=Math.max(390,height*(overhead?1.03:.96));
  function view(p){
    const dx=p[0]-cam.x,dy=p[1]-cam.y,dz=p[2]-cam.z;
    return [dx,-dy*sin+dz*cos,-dy*cos-dz*sin];
  }
  function project(p){return [width/2+p[0]*focal/p[2],height*.46-p[1]*focal/p[2]];}
  return {cam,view,project,matrix:perspectiveMatrix(cam,cos,sin,focal,width,height)};
}
function clipNear(points,near=30){
  const result=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],insideA=a[2]>=near,insideB=b[2]>=near;
    if(insideA)result.push(a);
    if(insideA!==insideB){
      const t=(near-a[2])/(b[2]-a[2]);
      result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near]);
    }
  }
  return result;
}
const palette={
  player:['#36a8d5','#1b668b','#237ca7','#175574','#268cba'],
  traffic:[
    ['#f6bd6e','#946036','#b68142','#84552e','#d99a51'],
    ['#d8e3ee','#677d95','#8c9eb4','#53697d','#a8bbca'],
    ['#d58d9e','#814556','#ab6174','#683c4d','#c17484'],
    ['#a9d3a2','#527a52','#72a373','#446446','#8cb98a'],
    ['#aaa6e7','#5d5b92','#7773b8','#4b4b7d','#918dce']
  ],
  glass:['#b4dbed','#2c506a','#426e8a','#243f59','#507d99'],
  rubber:['#283240','#111924','#1d2631','#10151e','#202b37'],
  light:['#fff4b4','#d9b95c','#e0c46d','#ba9b4f','#e6cb79']
};

export function createScene3D(canvas){
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('3D parking needs a browser Canvas drawing context.');
  const gpu=createGpuView(canvas);let gpuActive=false;
  let width=0,height=0,camera=null,follow=null,cachedTrack=null,cachedLanes=[];
  const faces=[];
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(window.devicePixelRatio||1,1.8,Math.sqrt(2400000/(width*height)));
    const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    ctx.setTransform(w/width,0,0,h/height,0,0);
  }
  function screenPolygon(points){
    const viewed=clipNear(points.map(camera.view));
    if(viewed.length<3)return null;
    const projected=viewed.map(camera.project);
    const xs=projected.map(p=>p[0]),ys=projected.map(p=>p[1]);
    if(Math.max(...xs)<0||Math.min(...xs)>width||Math.max(...ys)<0||Math.min(...ys)>height)return null;
    return {points:projected,depth:viewed.reduce((sum,p)=>sum+p[2],0)/viewed.length};
  }
  function fill(points,color){
    if(!points)return;
    const [first,...rest]=points;
    ctx.beginPath();ctx.moveTo(first[0],first[1]);
    for(const p of rest)ctx.lineTo(p[0],p[1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function plane(x1,y1,x2,y2,color,z=0){
    const points=[[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]];if(gpuActive){gpu.polygon(points,color);return;}
    const p=screenPolygon(points);
    if(p)fill(p.points,color);
  }
  function faceVisible(vertices){
    const [a,b,c]=vertices;
    const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const eye=[camera.cam.x-a[0],camera.cam.y-a[1],camera.cam.z-a[2]];
    return n.reduce((sum,value,i)=>sum+value*eye[i],0)>0;
  }
  function box(car,cx,cy,z,w,l,h,colors,asset=false,material=0){
    const angle=car.heading*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    if(gpuActive){gpu.box(car.x+cx*c-cy*s,car.y+cx*s+cy*c,z,w,l,h,colors,angle,asset,material);return;}
    const transform=(x,y,height)=>[car.x+x*c-y*s,car.y+x*s+y*c,height];
    const vertices=[];
    const base=[[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]];
    for(const height of [z,z+h])for(const [x,y] of base)vertices.push(transform(cx+x,cy+y,height));
    const indices=[[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    indices.forEach((ids,index)=>{
      const points=ids.map(i=>vertices[i]);
      if(!faceVisible(points))return;
      const shape=screenPolygon(points);
      if(shape)faces.push({...shape,color:colors[index]});
    });
  }
  function shadow(car,w,l){
    const angle=car.heading*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),points=[];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,x=Math.cos(a)*w*.59,y=Math.sin(a)*l*.61;
      points.push([car.x+x*c-y*s,car.y+x*s+y*c,.2]);
    }
    if(gpuActive){gpu.polygon(points.map(p=>[p[0],p[1],.75]),'rgba(7,14,20,.36)');return;}
    const shape=screenPolygon(points);if(shape)fill(shape.points,'rgba(7,14,20,.36)');
  }
  const rear=['#ef8175','#952f38','#c7464b','#7b2931','#af353d'],bright=['#fff0cb','#df5c4d','#ff9281','#ba403b','#f36d59'],rimColor=['#b9c9d1','#627a87','#91a7b2','#4b626f','#8297a3'];
  function visualSegments(){return gpuActive?gpu.quality().wheels:12;}
  function wheel(car,x,y,sx,sy,phase,steer){
    const a=car.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cx=car.x+x*c-y*s,cy=car.y+x*s+y*c,heading=a+steer,cs=Math.cos(heading),ss=Math.sin(heading),radius=9*sy;
    const point=(side,t)=>{const yy=Math.cos(t)*radius,xx=side*5*sx;return [cx+xx*cs-yy*ss,cy+xx*ss+yy*cs,10*sy+Math.sin(t)*radius];};
    const emit=(poly,color)=>{if(gpuActive){gpu.polygon(poly,color);return;}const shape=screenPolygon(poly);if(shape)faces.push({...shape,color});};
    const segments=visualSegments();for(let j=0;j<segments;j++){const t=j*Math.PI*2/segments,u=(j+1)*Math.PI*2/segments,poly=[point(-1,t),point(1,t),point(1,u),point(-1,u)];emit(poly,j%2?'#26323b':'#1a242c');for(const side of [-1,1]){const center=[cx+side*5*sx*cs,cy+side*5*sx*ss,10*sy];emit([center,point(side,t),point(side,u)],'#283240');}}
    const side=x<0?-1:1;for(let j=0;j<6;j++){const t=phase+j*Math.PI/3,u=t+.18,center=[cx+side*5.1*sx*cs,cy+side*5.1*sx*ss,10*sy],edge=angle=>{const q=point(side,angle);q[0]+=side*.2*sx*cs;q[1]+=side*.2*sx*ss;return q;};emit([center,edge(t),edge(u)],rimColor[0]);}
  }
  function model(car,colors,w=50,l=82,visual=null){
    const sx=w/50,sy=l/82;
    const part=(x,y,z,a,b,h,color,asset=false,material=0)=>box(car,x*sx,y*sy,z,a*sx,b*sy,h,color,asset,material);
    for(const x of [-19,19])for(const y of [-25,25]){if(visual)wheel(car,x*sx,y*sy,sx,sy,visual.wheelPhase||0,y<0?(visual.steer||0)*.32:0);else part(x,y,1,12,19,15,palette.rubber);}
    part(0,0,7,40,82,17,colors,'study-detail',0);
    part(0,4,24,33,38,20,palette.glass,'cabin',1);
    part(0,5,43,28,26,3,colors,'roof',0);
    for(const side of [-1,1]){part(side*19,-6,29,6,8,4,colors,'mirror',0);part(side*19,5,19,2,10,2,palette.rubber,'trim',2);}
    part(0,-40,13,21,2,6,palette.rubber,'grille',2);
    for(const x of [-13,13]){part(x,-38,23,9,4,2,palette.light);part(x,38,20,9,4,3,visual?.braking?bright:visual&&car.speed< -2?palette.light:rear);}
    part(0,-36,7,32,5,5,palette.rubber,'bumper',2);part(0,36,7,32,5,5,palette.rubber,'bumper',2);
  }
  function anchor(x,y,z){
    const p=camera.view([x,y,z]);
    if(p[2]<30)return null;
    const [sx,sy]=camera.project(p);
    if(sx<23||sx>width-23||sy<58||sy>height-25)return null;
    return {x:sx,y:sy};
  }
  function draw(track,vehicle,movingCars,parking,visual={}){
    if(!width||!height)resize();
    if(!width||!height)return [];
    const instant=visual.reset||reducedMotion()||!follow;const alpha=1-Math.exp(-12*(visual.dt||0));
    follow=instant?{x:vehicle.x,y:vehicle.y}:{x:blend(follow.x,vehicle.x,alpha),y:blend(follow.y,vehicle.y,alpha)};
    camera=makeCamera(follow.x,follow.y,width,height,visual.mode);faces.length=0;
    gpuActive=!visual.softwareOnly&&gpu.begin(camera.matrix,'#344f58');
    if(gpuActive)ctx.clearRect(0,0,width,height);else{const bg=ctx.createLinearGradient(0,0,0,height);bg.addColorStop(0,'#678a9f');bg.addColorStop(.35,'#344f58');bg.addColorStop(1,'#203a32');ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);}
    plane(-55,-50,track.width+55,track.height+50,'#344b41');
    plane(0,0,track.width,track.height,'#35424c',.1);
    plane(18,20,track.width-18,48,'#77858b',.4);
    plane(18,track.height-18,track.width-18,track.height-5,'#7d8a8d',.4);
    plane(8,10,18,track.height-10,'#dfb45e',.5);
    plane(track.width-18,10,track.width-8,track.height-10,'#dfb45e',.5);
    for(const bay of track.bays){
      plane(bay.x+3,bay.minY+3,bay.x+bay.width-3,bay.maxY-2,parking.index===bay.index?(parking.ready?'#28755e':'#536750'):'#283d4d',.4);
      plane(bay.x,bay.minY,bay.x+bay.width,bay.minY+5,'#f6d38b',.6);
      plane(bay.x,bay.minY,bay.x+5,bay.maxY,'#f6d38b',.6);
      plane(bay.x+bay.width-5,bay.minY,bay.x+bay.width,bay.maxY,'#f6d38b',.6);
      plane(bay.x+8,bay.minY+11,bay.x+bay.width-8,bay.minY+18,'#758c9a',.6);
    }
    if(cachedTrack!==track){cachedTrack=track;cachedLanes=[];for(const lane of [382,477,572,667,762])for(let x=35;x<track.width-30;x+=95)cachedLanes.push([x,lane,Math.min(x+52,track.width-30),lane+3,'#a3acaf',.35]);}
    for(const lane of cachedLanes)plane(...lane);
    plane(track.width/2-70,track.height-32,track.width/2+70,track.height-27,'#7ecbd8',.5);
    // Decorative geometry stays outside the playable track or within the existing curb margins.
    const curb=['#a7b1b3','#627178','#849195','#59686e','#78888b'],metal=['#8c9da5','#4e626c','#687e88','#43565f','#71828a'];
    for(let x=75;x<track.width-55;x+=150){if(Math.abs(x-follow.x)>1100)continue;box({x,y:35,heading:0},0,0,0,125,18,7,curb,'curb',3);}
    for(let x=95;x<track.width-55;x+=340){if(Math.abs(x-follow.x)>1100)continue;const pole={x,y:-27,heading:0};box(pole,0,0,0,15,15,100,metal,'lamp-post',2);box(pole,0,0,100,43,22,10,palette.light,'lamp-head',1);}
    const player={...vehicle};
    const npcs=movingCars.map(npc=>({...npc,heading:npc.direction>0?90:-90}));
    for(const npc of npcs)shadow(npc,42,74);
    shadow(player,50,82);
    for(const npc of npcs)model(npc,palette.traffic[npc.id%palette.traffic.length],42,74);
    model(player,palette.player,50,82,visual);
    if(gpuActive){if(!gpu.end())return draw(track,vehicle,movingCars,parking,{...visual,dt:0,softwareOnly:true});}
    else{faces.sort((a,b)=>b.depth-a.depth);for(const face of faces)fill(face.points,face.color);}
    return track.bays.map(bay=>anchor(bay.centerX,bay.minY+28,28));
  }
  return {resize,draw,dispose:()=>gpu.dispose()};
}
