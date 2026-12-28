export function enableGridZoom(area) {
  const viewport=area.querySelector('.sdk-window'), board=area.querySelector('.sdk-grid');
  const buttons=area.querySelector('.sdk-tools div');
  let scale=1, pinch=null;
  function set(next,x=viewport.clientWidth/2,y=viewport.clientHeight/2,anchor=null) {
    const ax=anchor?.x ?? (viewport.scrollLeft+x)/scale;
    const ay=anchor?.y ?? (viewport.scrollTop+y)/scale;
    scale=Math.max(1,Math.min(3,next)); board.style.width=(100*scale)+'%';
    viewport.scrollLeft=ax*scale-x; viewport.scrollTop=ay*scale-y;
    buttons.querySelector('[data-zoom="reset"]').textContent=Math.round(100*scale)+'%';
    buttons.querySelector('[data-zoom="in"]').disabled=scale>=3;
    buttons.querySelector('[data-zoom="out"]').disabled=scale<=1;
  }
  buttons.onclick=e=>{const action=e.target.closest('button')?.dataset.zoom;
    if(action)set(action==='reset'?1:action==='in'?scale+.25:scale-.25);};
  function pair(e){
    const [a,b]=e.touches, r=viewport.getBoundingClientRect();
    return {x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2-r.top,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
  }
  function start(e){
    if(e.touches.length!==2)return;
    e.preventDefault();const p=pair(e);
    pinch={d:p.d,scale,x:(p.x+viewport.scrollLeft)/scale,y:(p.y+viewport.scrollTop)/scale};
  }
  function move(e){if(!pinch||e.touches.length!==2)return;
    e.preventDefault();const p=pair(e);set(pinch.scale*p.d/pinch.d,p.x,p.y,pinch);}
  function end(e){if(e.touches.length<2)pinch=null;}
  viewport.addEventListener('touchstart',start,{passive:false});
  viewport.addEventListener('touchmove',move,{passive:false});
  viewport.addEventListener('touchend',end);viewport.addEventListener('touchcancel',end);set(1);
  return ()=>{viewport.removeEventListener('touchstart',start);viewport.removeEventListener('touchmove',move);
    viewport.removeEventListener('touchend',end);viewport.removeEventListener('touchcancel',end);};
}
