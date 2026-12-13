// Cache CSS layout size; read DPR without forcing layout. Fallback remains
// correct in browsers without ResizeObserver.
export function createCrystalViewport(canvas,{Observer=globalThis.ResizeObserver,win=globalThis.window}={}){
 let width=1,height=1,dirty=true,observer=null,closed=false;
 function invalidate(){dirty=true;}
 if(typeof Observer==='function'){observer=new Observer(invalidate);observer.observe(canvas);}
 win?.addEventListener('resize',invalidate);
 const size={width,height,dpr:1};
 return {read(){if(dirty||!observer){width=Math.max(1,canvas.clientWidth);height=Math.max(1,canvas.clientHeight);dirty=false;}size.width=width;size.height=height;size.dpr=win?.devicePixelRatio||1;return size;},dispose(){if(closed)return;closed=true;observer?.disconnect();win?.removeEventListener('resize',invalidate);}};
}
