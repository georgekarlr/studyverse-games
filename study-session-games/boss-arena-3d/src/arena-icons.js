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
export function arenaIcon(id){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'ba-icon'}))svg.setAttribute(key,value);
 for(const d of shapes[id]||shapes.info){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);}
 return svg;
}
export function iconButton(button,id,label){
 button.replaceChildren(arenaIcon(id));button.classList.add('ba-round-control');button.dataset.control=id;button.setAttribute('aria-label',label);button.title=label;return button;
}
