import {mountTableDock} from './table-dock.mjs';
import {root,t,safe} from './ui.mjs';

import {honeycomb,bubbleAt} from './honeycomb.mjs';

import {bubbleTitles,pickers} from './game-titles.mjs';

const titles = Object.entries(bubbleTitles);
const cells = honeycomb(titles.length);
function layout(wide){
  const games=titles.map(([id,name],i)=>{
    const {x,y}=cells[i];
    return {id,name,x:wide?y:x,y:wide?x:y};
  });
  const xs=games.map(g=>g.x),ys=games.map(g=>g.y);
  const limits={left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
  return {games,limits};
}
const minZoom=.72, maxZoom=1.8;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
let lastView={x:0,y:0,zoom:1,wide:false};

export function homeScreen(launch,resume=launch) {
  let wide=lastView.wide;
  let {games,limits}=layout(wide);
  root.innerHTML='<section class="atlas-home" aria-labelledby="atlas-title">'+
    '<div class="atlas-sky" aria-hidden="true"></div><div class="atlas-veil" aria-hidden="true"></div>'+
    '<div class="atlas-title"><h1 id="atlas-title">'+safe(t('home'))+'</h1><p id="atlas-gesture">'+safe(t('explore'))+'</p></div>'+
    '<div class="atlas-stage" dir="ltr" role="group" aria-label="'+safe(t('selectGame'))+'" aria-describedby="atlas-gesture">'+
    games.map(g=>'<button type="button" class="atlas-orb atlas-'+g.id+'" data-game="'+g.id+'" aria-label="'+safe(t(g.name))+'" '+(!pickers.includes(g.id)?'':'aria-haspopup="dialog" aria-controls="sheet"')+'>'+
      '<span class="atlas-face" aria-hidden="true"></span><span class="atlas-label" dir="auto">'+safe(t(g.name))+'</span></button>').join('')+'</div></section>';

  const unwatch=mountTableDock(root.querySelector('.atlas-home'),resume);
  const stage=root.querySelector('.atlas-stage'), sky=root.querySelector('.atlas-sky');
  const buttons=[...stage.querySelectorAll('[data-game]')];

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const contacts=new Map();
  let spread=1,step=1,x=lastView.x,y=lastView.y,zoom=lastView.zoom,originX=0,originY=0;
  let last=null,dragged=false,glide=0,velX=0,velY=0,lastMove=0;

  function draw() {
    // Bounds allow every game to reach the lens, even on the narrowest screen.
    const spacing=step*zoom;
    x=clamp(x,-spacing*limits.right,-spacing*limits.left);
    y=clamp(y,-spacing*limits.bottom,-spacing*limits.top);
    stage.style.setProperty('--pitch',(spacing*spread).toFixed(2)+'px');
    games.forEach((g,i)=>{
      const lens=bubbleAt(g.x*spacing+x,g.y*spacing+y,spacing);
      const b=buttons[i];
      // Preserve movement along the lattice, with a little more room for names
      // at the centre and a larger silhouette for the outermost artwork.
      const size=lens.size*(1.12-.19*Math.sqrt(lens.focus));
      b.style.setProperty('--diameter',Math.round(size)+'px');
      b.style.setProperty('--dx',(lens.x*spread).toFixed(2)+'px');
      b.style.setProperty('--dy',lens.y.toFixed(2)+'px');
      b.style.setProperty('--label-alpha',clamp((lens.size-15)/12,0,1).toFixed(2));
      b.style.zIndex=String(1+Math.round(30*lens.focus));
    });
    sky.style.setProperty('--sky-x',(x/step*6).toFixed(1)+'px');
    sky.style.setProperty('--sky-y',(y/step*4).toFixed(1)+'px');

  }
  function resize() {
    const r=stage.getBoundingClientRect();
    if(!r.width||!r.height)return;
    // Transpose the lattice when the phone turns, keeping the focused game.
    const landscape=r.width>r.height*1.25;
    if(landscape!==wide){
      wide=landscape;
      ({games,limits}=layout(wide));
      [x,y]=[y,x];
      stopGlide();
    }
    const available=Math.max(1,r.height-18);
    // Fit the outer labels of the initial honeycomb on short phone screens.
    const verticalSpan=Math.max(...games.map(g=>{
      const lens=bubbleAt(g.x,g.y,1);
      return 2*Math.abs(lens.y)+lens.size;
    }));
    // The transposed layout can be width-limited on a nearly square foldable.
    // Include a full label in the span of the two outermost columns.
    const horizontalSpan=Math.max(...games.map(g=>2*Math.abs(bubbleAt(g.x,g.y,1).x)+1));
    const newStep=Math.min(r.width/horizontalSpan,available*(wide ? .35 : .272),
      Math.max(70,(r.height-46)/verticalSpan),188);
    x=x/step*newStep;y=y/step*newStep;step=newStep;
    // Keep room for names when height, rather than width, limits the grid.
    spread=wide?1:clamp(r.width/(step*3.1),1,1.26);
    originX=r.left+r.width/2;originY=r.top+r.height/2;
    draw();
  }
  function changeZoom(value,atX=0,atY=0) {
    const next=clamp(value,minZoom,maxZoom),ratio=next/zoom;
    x=atX/spread-(atX/spread-x)*ratio;y=atY-(atY-y)*ratio;zoom=next;
  }
  function stopGlide(){cancelAnimationFrame(glide);glide=0;}
  function reset(){stopGlide();zoom=1;x=0;y=0;draw();}
  function centerGame(index){stopGlide();x=-games[index].x*step*zoom;y=-games[index].y*step*zoom;draw();}
  function drift() {
    if(reduced.matches||performance.now()-lastMove>75||Math.hypot(velX,velY)<.14)return;
    let prev=performance.now();
    function tick(now){
      const dt=Math.min(32,now-prev);prev=now;
      const decay=Math.exp(-dt/68);
      x+=velX*68*(1-decay);y+=velY*68*(1-decay);velX*=decay;velY*=decay;draw();
      if(Math.hypot(velX,velY)>.03)glide=requestAnimationFrame(tick);
    }
    glide=requestAnimationFrame(tick);
  }
  function gesture(){
    const [a,b]=contacts.values();
    if(!a)return null;
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,dist:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{x:a.x,y:a.y,dist:0};
  }
  stage.onpointerdown=e=>{
    if(e.button!==0||contacts.size>=2)return;
    stopGlide();velX=velY=0;
    if(!contacts.size)dragged=false;
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const target=e.target.closest('[data-game]')||stage;
    try{target.setPointerCapture(e.pointerId);}catch{}
    if(contacts.size===2)dragged=true;
    last=gesture();lastMove=performance.now();
  };
  stage.onpointermove=e=>{
    if(!contacts.has(e.pointerId)||!last)return;
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const next=gesture(),dx=next.x-last.x,dy=next.y-last.y;
    if(!dragged&&Math.hypot(dx,dy)<6)return;
    dragged=true;stage.classList.add('is-moving');
    if(next.dist&&last.dist)changeZoom(zoom*next.dist/last.dist,last.x-originX,last.y-originY);
    x+=dx/spread;y+=dy;
    const now=performance.now(),dt=Math.max(8,now-lastMove);
    velX=next.dist?0:clamp(dx/(dt*spread),-.75,.75);
    velY=next.dist?0:clamp(dy/dt,-.75,.75);
    last=next;lastMove=now;draw();
  };
  function release(e,cancelled=false){
    if(!contacts.delete(e.pointerId))return;
    if(cancelled){dragged=true;velX=velY=0;}
    last=gesture();
    if(last){velX=velY=0;lastMove=performance.now();return;}
    stage.classList.remove('is-moving');
    if(dragged&&!cancelled)drift();
  }
  stage.onpointerup=e=>release(e);
  stage.onpointercancel=stage.onlostpointercapture=e=>release(e,true);
  stage.onclick=e=>{
    const b=e.target.closest('[data-game]');
    if(b&&(e.detail===0||!dragged)){stopGlide();launch(b.dataset.game);}
  };
  stage.addEventListener('wheel',e=>{
    e.preventDefault();stopGlide();
    const unit=e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1;
    if(!e.ctrlKey&&(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))){
      x-=(e.deltaX||e.deltaY)*unit;y-=e.deltaX?e.deltaY*unit:0;
    }else changeZoom(zoom*Math.exp(-e.deltaY*unit*.002),e.clientX-originX,e.clientY-originY);
    draw();
  },{passive:false});
  stage.onfocusin=e=>{
    const i=buttons.indexOf(e.target);
    if(i>=0&&e.target.matches(':focus-visible'))centerGame(i);
  };
  stage.onkeydown=e=>{
    const i=buttons.indexOf(e.target);
    if(i<0||e.altKey||e.ctrlKey||e.metaKey)return;
    const axis={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
    if(axis){
      e.preventDefault();
      const from=games[i];
      const candidates=games.map((g,j)=>{
        const dx=g.x-from.x,dy=g.y-from.y,along=dx*axis[0]+dy*axis[1];
        return {j,value:along>.01?along/Math.hypot(dx,dy)**2:-1};
      }).filter(g=>g.value>0).sort((a,b)=>b.value-a.value);
      if(candidates.length){const j=candidates[0].j;buttons[j].focus({preventScroll:true});centerGame(j);}
    }else if(['+','=','-','0','Home'].includes(e.key)){
      e.preventDefault();
      if(e.key==='0'||e.key==='Home')reset();
      else{stopGlide();changeZoom(zoom*(e.key==='-'?1/1.2:1.2));draw();}
    }
  };



  const observer=new ResizeObserver(resize);observer.observe(stage);window.addEventListener('resize',resize);resize();
  return ()=>{unwatch();stopGlide();observer.disconnect();window.removeEventListener('resize',resize);contacts.clear();lastView={x:x/step,y:y/step,zoom,wide};};
}
