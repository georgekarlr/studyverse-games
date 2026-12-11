// Local orthographic 3D mesh renderer. Canvas draws projected x/y/z geometry.
// World north remains screen up so existing directional movement is unchanged.
export function projectPoint(x,y,z,cx,cy,w,h,scale){
  // Orthographic 3D camera looking north at a downward angle.
  return [w/2+(x-cx)*scale,h/2+((y-cy)*.76-z*.65)*scale];
}

export function createSoftwareWorldView(canvas){
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('This game needs a Canvas drawing context.');
  let width=0,height=0,scale=48,cx=0,cy=0;
  const queue=[];
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return false;
    width=w;height=h;
    const ratio=Math.min(window.devicePixelRatio||1,1.8,Math.sqrt(2000000/(w*h))),bw=Math.max(1,Math.round(w*ratio)),bh=Math.max(1,Math.round(h*ratio));
    if(canvas.width!==bw)canvas.width=bw;if(canvas.height!==bh)canvas.height=bh;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    return true;
  }
  const project=(x,y,z)=>projectPoint(x,y,z,cx,cy,width,height,scale);
  function polygon(points,color,stroke){
    const pixels=points.map(p=>project(...p));
    ctx.beginPath();ctx.moveTo(pixels[0][0],pixels[0][1]);
    for(const p of pixels.slice(1))ctx.lineTo(p[0],p[1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
  }
  function ground(x,y,w,d,color,stroke,z=0){
    const rect=(ww,dd,height,fill)=>polygon([[x-ww/2,y-dd/2,height],[x+ww/2,y-dd/2,height],[x+ww/2,y+dd/2,height],[x-ww/2,y+dd/2,height]],fill);
    if(stroke){rect(w,d,z,stroke);rect(Math.max(.001,w-.018),Math.max(.001,d-.018),z+.002,color);}else rect(w,d,z,color);
  }
  function box(x,y,z,w,d,h,colors){
    const x1=x-w/2,x2=x+w/2,y1=y-d/2,y2=y+d/2,t=z+h;
    // Visible top and south face; front face provides true height/occlusion.
    queue.push({depth:y2+z*.18,order:0,draw(){
      polygon([[x1,y1,t],[x2,y1,t],[x2,y2,t],[x1,y2,t]],colors[0],colors[2]||colors[1]);
      polygon([[x1,y2,z],[x2,y2,z],[x2,y2,t],[x1,y2,t]],colors[1],colors[2]||colors[1]);
    }});
  }
  function shadow(x,y,w,d){
    const [sx,sy]=project(x,y,0);ctx.beginPath();ctx.ellipse(sx,sy,w*scale/2,d*scale*.38,0,0,Math.PI*2);
    ctx.fillStyle='rgba(0,0,0,.32)';ctx.fill();
  }
  function label(x,y,z,text,accent='#eaf9ff'){
    if(!text)return;
    queue.push({depth:y+.7+z*.18,order:1,draw(){
      const [sx,sy]=project(x,y,z);const size=Math.max(11,Math.min(14,scale*.21));
      ctx.font='bold '+size+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const w=ctx.measureText(text).width+12,h=size+7;
      ctx.fillStyle='#0b1b2de8';ctx.fillRect(sx-w/2,sy-h/2,w,h);
      ctx.fillStyle=accent;ctx.fillText(text,sx,sy);
    }});
  }
  function begin({x,y,cell,background='#0b1b26'}){
    if(!resize())return false;
    cx=x;cy=y;scale=Math.max(1,cell);queue.length=0;
    ctx.fillStyle=background;ctx.fillRect(0,0,width,height);return true;
  }
  function end(){queue.sort((a,b)=>a.depth-b.depth||a.order-b.order);for(const entry of queue)entry.draw();}
  function visible(x,y,margin=2){
    return Math.abs(x-cx)<=width/(2*scale)+margin&&Math.abs(y-cy)<=height/(1.52*scale)+margin;
  }
  return {begin,end,ground,box,shadow,label,visible};
}
