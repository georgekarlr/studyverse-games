// Local vector icons: no fonts, external assets or runtime dependencies.
const shapes={
 dash:['M3 6l6 6-6 6','M11 6l6 6-6 6','M19 8l4 4-4 4'],
 blink:['M13 2 5 13h6l-1 9 9-12h-6z'],
 barrier:['M12 2 3.5 5.5v6.2c0 4.8 3.8 8 8.5 10.3 4.7-2.3 8.5-5.5 8.5-10.3V5.5z','M8 12l3 3 5-6'],
 heal:['M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
 awakening:['M12 2v3M12 19v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2','M12 7l1.8 3.2L17 12l-3.2 1.8L12 17l-1.8-3.2L7 12l3.2-1.8z'],
 attack:['M12 2 15 9l7 3-7 3-3 7-3-7-7-3 7-3z','M12 8v8M8 12h8'],
 camera:['M4 7h4l2-3h4l2 3h4v13H4z','M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z'],
 menu:['M4 6h16M4 12h16M4 18h16'],
 info:['M12 10v7m0-10v.1','M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z'],
 study:['M12 6C9 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2v15','M5 8h4m6 0h4M5 12h4m6 0h4'],
 finish:['M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z','M9 12l2 2 4-4']
};
// Layered, hand-authored fantasy emblems. Small utility icons retain clean line art.
const emblems={
 dash:{color:'#86d7ff',dark:'#21547b',paths:['M2 5 11 12 2 19 6 12Z','M10 3 22 12 10 21 15 12Z'],lines:['M3 5 11 12 3 19','M11 3 22 12 11 21']},
 blink:{color:'#c4b9ff',dark:'#443888',paths:['M12 1 15 8 23 12 15 15 12 23 9 15 1 12 9 8Z','M12 5 14 10 19 12 14 14 12 19 10 14 5 12 10 10Z'],lines:['M12 5v14M5 12h14']},
 barrier:{color:'#a1edff',dark:'#235f86',paths:['M12 1.7 21 5v6.8c0 5.5-4 9.1-9 11-5-1.9-9-5.5-9-11V5Z','M12 5 18 7.1v4.5c0 3.9-2.5 6.7-6 8.4-3.5-1.7-6-4.5-6-8.4V7.1Z'],lines:['M12 7 15 12 12 17 9 12Z','M12 7v10']},
 heal:{color:'#b4f5c6',dark:'#216b51',paths:['M12 1 14.6 8 22 9 16.3 13.6 17.5 21 12 17.7 6.5 21 7.7 13.6 2 9 9.4 8Z','M10 7h4v3h3v4h-3v3h-4v-3H7v-4h3Z'],lines:['M10 7h4v3h3v4h-3v3h-4v-3H7v-4h3Z']},
 awakening:{color:'#ffe1a0',dark:'#926129',paths:['M12 0 14.8 6.8 21 3 17.2 9.2 24 12 17.2 14.8 21 21 14.8 17.2 12 24 9.2 17.2 3 21 6.8 14.8 0 12 6.8 9.2 3 3 9.2 6.8Z','M12 5 16 12 12 19 8 12Z'],lines:['M12 5v14M8 12h8']},
 attack:{color:'#d3f5ff',dark:'#28678f',paths:['M12 1 15.4 8.6 23 12 15.4 15.4 12 23 8.6 15.4 1 12 8.6 8.6Z','M12 5 15 12 12 19 9 12Z'],lines:['M12 1v7M12 16v7M1 12h7m8 0h7','M12 5 15 12 12 19 9 12Z']}
};
let emblemSerial=0;
function gemEmblem(svg,id,ns){
 const e=emblems[id],uid='ba-gem-'+(++emblemSerial),make=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
 const defs=make('defs',{}),grad=make('linearGradient',{id:uid,x1:'0%',y1:'0%',x2:'75%',y2:'100%'});
 for(const [offset,fill] of [['0%','#ffffff'],['26%',e.color],['72%',e.dark],['100%',e.color]])grad.append(make('stop',{offset,'stop-color':fill}));
 defs.append(grad);svg.append(defs);svg.classList.add('ba-gem-icon');
 e.paths.forEach((d,i)=>svg.append(make('path',{d,fill:i?'#101c2b':'url(#'+uid+')',stroke:i?e.color:'#141f30','stroke-width':i?'.6':'.8','stroke-linejoin':'round'})));
 for(const d of e.lines)svg.append(make('path',{d,fill:'none',stroke:e.color,'stroke-width':'.85','stroke-linecap':'round','stroke-linejoin':'round'}));
}
export function arenaIcon(id){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'ba-icon'}))svg.setAttribute(key,value);
 if(Object.hasOwn(emblems,id)){gemEmblem(svg,id,ns);return svg;}
 for(const d of shapes[id]||shapes.info){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);}
 return svg;
}
export function iconButton(button,id,label){
 button.replaceChildren(arenaIcon(id));button.classList.add('ba-round-control');button.dataset.control=id;button.setAttribute('aria-label',label);button.title=label;return button;
}
