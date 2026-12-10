// Temporary planar layout renderer. Phase 2 replaces it with the asset-based 3D scene.
export function createFoundationView(canvas){
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Arena display unavailable.');
 function draw(view){
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),d=Math.min(1.5,window.devicePixelRatio||1,Math.sqrt(1500000/(w*h)));
  const bw=Math.max(1,Math.round(w*d)),bh=Math.max(1,Math.round(h*d));if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}
  ctx.setTransform(bw/w,0,0,bh/h,0,0);ctx.fillStyle='#101c28';ctx.fillRect(0,0,w,h);
  const s=Math.min(w,h)*.43/view.layout.radius,cx=w/2,cy=h/2;
  function circle(x,z,r,fill,stroke){ctx.beginPath();ctx.arc(cx+x*s,cy+z*s,r*s,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
  circle(0,0,view.layout.radius,'#273945','#c3a875');circle(0,0,view.layout.waveRadius,'#302e45','#9679b7');
  circle(0,0,1.65,'#365c6c','#a9d9ea');
  const held=view.crystals.find(c=>c.owner==='player');
  function gem(x,z,letter,scale=1){
   const px=cx+x*s,py=cy+z*s,sz=Math.max(8,s*.44)*scale;ctx.beginPath();ctx.moveTo(px,py-sz);ctx.lineTo(px+sz*.7,py);ctx.lineTo(px,py+sz);ctx.lineTo(px-sz*.7,py);ctx.closePath();ctx.fillStyle='#61bce6';ctx.fill();ctx.strokeStyle='#c9f1ff';ctx.stroke();ctx.fillStyle='#122332';ctx.font='bold '+Math.max(10,Math.round(sz))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(letter,px,py);
  }
  for(const c of view.crystals)if(c.owner==='world')gem(c.x,c.z,c.letter);
  circle(view.player.x,view.player.z,.43,'#e1c48a','#fff1c8');
  if(held)gem(view.player.x,view.player.z-.68,held.letter,.85);
  ctx.fillStyle='#d0e0e8';ctx.textAlign='center';ctx.font='10px sans-serif';ctx.fillText('CORE',cx,cy);
 }
 return {draw,dispose(){canvas.width=canvas.height=1;}};
}
