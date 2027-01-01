import {t,safe,icon,read,save,openSheet,dialog} from './ui.mjs';
import {tileFace} from './mahjong-art.mjs';
import {positions,face,createSolo,restoreSolo,analyse,hint,removePair,shuffleRemaining,undo} from './mahjong-solitaire.mjs';

const key=name=>'mahjong.solitaire.1.'+name;
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const mini=id=>'<span class="mjs-mini">'+tileFace(face(id))+'</span>';
function action(name,title,glyph,label=false){
  return '<button type="button" data-ma="'+name+'" title="'+safe(title)+'" aria-label="'+safe(title)+'">'+
    icon(glyph,20)+(label?'<span>'+safe(title)+'</span>':'')+'</button>';
}

export function mountSolo(container,{back,guide,sound,text,tileName}){
  const events=new AbortController(),{signal}=events;
  const on=(el,event,handler,opts={})=>el.addEventListener(event,handler,{...opts,signal});
  const first=read(key('layout'))==='compact'?'compact':'turtle';
  let board,cells,info,buttons,cols,rows,scale=1,pinch=null,selected=-1,advice=[],warning=0;
  let boardW,boardH,observer;
  const state=new Map();
  container.innerHTML='<div class="mjs">'+
    '<div class="mjs-bar">'+action('back',t('back'),'back')+
      '<div class="mjs-form">'+['turtle','compact'].map(name=>
        '<button type="button" data-ma="'+name+'">'+safe(text(name))+'</button>').join('')+'</div>'+
      action('restart',t('prRestart'),'restart')+'</div>'+
    '<section class="mjs-table">'+
      '<div class="mjs-hud"><div class="mjs-stats"></div>'+
        '<div class="mjs-zoom" dir="ltr">'+action('minus',t('zoomOut'),'minus')+
          '<button type="button" data-ma="fit" aria-label="100%">100%</button>'+action('plus',t('zoomIn'),'plus')+'</div></div>'+
      '<div class="mjs-meter"><div></div></div>'+
      '<div class="mjs-port" dir="ltr"><div class="mjs-stage"><div class="mjs-grid"></div></div></div>'+
      '<div class="mjs-note" role="status" aria-live="polite"></div>'+
    '</section>'+
    '<div class="mjs-action">'+action('undo',t('clUndo'),'restart',true)+action('hint',t('brHint'),'stars',true)+action('shuffle',text('shuffle'),'shuffle',true)+'</div></div>';
  const root=container.querySelector('.mjs'),find=q=>root.querySelector(q),btn=k=>find('[data-ma="'+k+'"]');
  const port=find('.mjs-port'),stage=find('.mjs-stage'),grid=find('.mjs-grid'),note=find('.mjs-note');
  const stat=find('.mjs-stats'),meter=find('.mjs-meter div');
  function persist(){
    state.set(board.layout,board);
    save(key(board.layout),JSON.stringify(board));
  }
  function change(layout,fresh=false){
    board=fresh?null:(state.get(layout)||restoreSolo(layout,read(key(layout))));
    if(!board){board=createSolo(layout);persist();}
    save(key('layout'),layout);
    root.dataset.shape=layout;btn('turtle').setAttribute('aria-pressed',String(layout==='turtle'));
    btn('compact').setAttribute('aria-pressed',String(layout==='compact'));
    cells=positions(layout);
    cols=layout==='compact'?6:15;rows=layout==='compact'?6:8;
    // Layer offset projects the upper tiles slightly toward the light.
    grid.innerHTML=cells.map(({x,y,z},i)=>{
      const left=(x+.27-.103*z)*100/(cols+.55),top=(y+.40-.127*z)*100/(rows+.63);
      return '<button type="button" class="mjs-tile" data-level="'+z+'" data-tile="'+i+'" style="left:'+left+'%;top:'+top+
        '%;width:'+100/(cols+.55)+'%;height:'+100/(rows+.63)+'%;z-index:'+(z*200+Math.round(y*18)+Math.round(x))+'"></button>';
    }).join('');
    buttons=[...grid.children];
    measure(true);
    draw();
    if(fresh)sound('shuffle');
  }
  function paintZoom(next,x=port.clientWidth/2,y=port.clientHeight/2,anchor){
    const c=anchor??{a:(port.scrollLeft+x)/scale,b:(port.scrollTop+y)/scale};
    scale=clamp(next,1,3);
    stage.style.width=boardW*scale+'px';stage.style.height=boardH*scale+'px';
    port.scrollLeft=c.a*scale-x;port.scrollTop=c.b*scale-y;
    btn('fit').textContent=Math.round(100*scale)+'%';
    btn('minus').disabled=scale<=1;btn('plus').disabled=scale>=3;
  }
  function measure(reset=false){
    const aspect=(cols+.55)/((rows+.63)*1.32);
    const top=port.getBoundingClientRect().top+window.scrollY;
    const tail=find('.mjs-note').offsetHeight+find('.mjs-action').offsetHeight+34;
    const available=Math.max(cols===6?278:227,window.innerHeight-top-tail);
    const maxW=Math.max(1,port.parentElement.clientWidth-10);
    const w=Math.min(maxW,available*aspect,cols===6?490:1050);
    const h=w/aspect;
    let cx=(port.scrollLeft+port.clientWidth/2)/(boardW*scale),cy=(port.scrollTop+port.clientHeight/2)/(boardH*scale);
    if(!reset&&w===boardW&&h===boardH)return;
    boardW=w;boardH=h;
    port.style.width=w+'px';port.style.height=h+'px';
    paintZoom(reset?1:scale,port.clientWidth/2,port.clientHeight/2,reset?{a:w/2,b:h/2}:{a:cx*w,b:cy*h});
  }
  function pinchPoint(e){
    const [a,b]=e.touches,r=port.getBoundingClientRect();
    return {x:(a.clientX+b.clientX)/2-r.left,y:(a.clientY+b.clientY)/2-r.top,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
  }
  on(port,'touchstart',e=>{
    if(e.touches.length!==2)return;
    e.preventDefault();const p=pinchPoint(e);
    pinch={scale,d:p.d,a:(p.x+port.scrollLeft)/scale,b:(p.y+port.scrollTop)/scale};
  },{passive:false});
  on(port,'touchmove',e=>{
    if(!pinch||e.touches.length!==2)return;
    e.preventDefault();const p=pinchPoint(e);
    paintZoom(pinch.scale*p.d/pinch.d,p.x,p.y,pinch);
  },{passive:false});
  for(const name of ['touchend','touchcancel'])on(port,name,e=>{if(e.touches.length<2)pinch=null;});
  on(port,'wheel',e=>{
    if(!e.ctrlKey)return;
    e.preventDefault();const r=port.getBoundingClientRect();
    paintZoom(scale*Math.exp(-e.deltaY*.004),e.clientX-r.left,e.clientY-r.top);
  },{passive:false});
  function message(){
    clearTimeout(warning);
    if(!info.count){
      note.innerHTML=icon('stars')+'<b>'+safe(t('clWon'))+'</b><button type="button" data-ma="restart">'+safe(t('prAgain'))+'</button>';
    }else if(!info.pairs.length){
      note.innerHTML='<b>'+safe(text('noPairs'))+'</b>';
    }else if(selected!==-1){
      const id=board.tiles[selected];
      note.innerHTML=mini(id)+'<b>'+safe(tileName(face(id)))+'</b>';
    }else if(advice.length){
      note.innerHTML=mini(board.tiles[advice[0]])+icon('stars',19)+mini(board.tiles[advice[1]]);
    }else{
      note.innerHTML='<span>'+safe(text('freeTiles'))+' <b>'+info.free.length+'</b></span>'+
        '<i aria-hidden="true"></i><span>'+safe(t('prMoves'))+' <b>'+info.pairs.length+'</b></span>';
    }
  }
  function highlight(){
    buttons.forEach((b,i)=>{
      b.classList.toggle('mjs-picked',selected===i);
      b.classList.toggle('mjs-clue',advice.includes(i));
      b.setAttribute('aria-pressed',String(selected===i));
    });
    message();
  }
  function draw(){
    const wasHidden=port.hidden;
    selected=-1;advice=[];info=analyse(board);
    const count=(cells.length-info.count)/2, total=cells.length/2;
    stat.innerHTML='<span>'+safe(text('pairs'))+'</span><b dir="ltr">'+count+' / '+total+'</b>';
    meter.style.width=100*count/total+'%';
    root.classList.toggle('mjs-done',!info.count);
    root.classList.toggle('mjs-stuck',!!info.count&&!info.pairs.length);
    port.hidden=!info.count;
    buttons.forEach((b,i)=>{
      const id=board.tiles[i],free=info.free.includes(i);
      b.hidden=id===-1;
      if(id===-1)return;
      if(b.dataset.id!==String(id)){
        b.dataset.id=String(id);b.innerHTML=tileFace(face(id));
        b.setAttribute('aria-label',tileName(face(id)));
      }
      b.tabIndex=free?0:-1;
      b.classList.toggle('mjs-free',free);
      b.setAttribute('aria-disabled',String(!free));
    });
    btn('hint').disabled=!info.pairs.length;btn('undo').disabled=!board.past.length;
    btn('shuffle').disabled=info.free.length<2;
    highlight();
    if(wasHidden&&info.count)measure(true);
  }
  function warn(){
    clearTimeout(warning);sound('reject');note.textContent=text('blocked');
    warning=setTimeout(message,2000);
  }
  function indicate(){
    advice=hint(board,selected)??[];selected=-1;
    if(scale>1&&advice.length){
      const box=port.getBoundingClientRect();
      if(advice.some(i=>{
        const r=buttons[i].getBoundingClientRect();
        return r.left<box.left||r.right>box.right||r.top<box.top||r.bottom>box.bottom;
      }))paintZoom(1);
    }
    sound('pick');highlight();
  }
  function choose(i){
    if(!info.free.includes(i)){warn();return;}
    if(selected===i){selected=-1;advice=[];highlight();return;}
    const next=removePair(board,selected,i);
    if(next){
      const keyboard=document.activeElement===buttons[i]&&buttons[i].matches(':focus-visible');
      const fading=[buttons[selected],buttons[i]];
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        for(const target of fading){
          const sprite=target.cloneNode(true);
          sprite.setAttribute('aria-hidden','true');sprite.removeAttribute('data-tile');sprite.tabIndex=-1;
          sprite.classList.add('mjs-fade');grid.append(sprite);
          const effect=sprite.animate?.([{opacity:1,transform:'translateY(-3%)'},{opacity:0,transform:'translateY(-24%) scale(.82)'}],{duration:225,easing:'ease-out'});
          if(effect)effect.onfinish=()=>sprite.remove();else sprite.remove();
        }
      }
      board=next;persist();draw();sound(info.count?'place':'win');
      if(keyboard){
        const nextIndex=info.free.find(j=>j>i)??info.free[0];
        (buttons[nextIndex]??btn('restart')).focus();
      }
      return;
    }
    selected=i;if(!advice.includes(i))advice=[];
    sound('pick');highlight();
  }
  function restart(){
    if(!info.count)return change(board.layout,true);
    const panel=openSheet(t('prRestartAsk'),'<div class="mjs-confirm"><button type="button" data-mj-no>'+safe(t('cancel'))+'</button>'+
      '<button type="button" data-mj-yes>'+safe(t('prRestart'))+'</button></div>');
    panel.querySelector('[data-mj-no]').onclick=()=>dialog.close();
    on(panel.querySelector('[data-mj-yes]'),'click',()=>{dialog.close();change(board.layout,true);},{once:true});
  }
  on(root,'click',e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled||button.hidden)return;
    if(button.hasAttribute('data-tile')){choose(Number(button.dataset.tile));return;}
    const k=button.dataset.ma;
    if(k==='back'){back();return;}
    if(k==='restart'){restart();return;}
    if(k==='compact'||k==='turtle'){
      if(board.layout!==k){sound('pick');change(k);}
      return;
    }
    if(['minus','plus','fit'].includes(k)){paintZoom(k==='fit'?1:scale+(k==='minus'?-.5:.5));return;}
    if(k==='hint'){indicate();return;}
    if(k==='undo'||k==='shuffle'){
      const next=k==='undo'?undo(board):shuffleRemaining(board);
      if(next){board=next;persist();draw();sound(k==='undo'?'pick':'shuffle');}
    }
  });
  on(root,'keydown',e=>{if(e.key==='Escape'){selected=-1;advice=[];highlight();}});
  change(first);
  if(typeof ResizeObserver==='function'){
    observer=new ResizeObserver(()=>measure());
    observer.observe(root);
  }
  on(window,'resize',()=>measure());
  return ()=>{events.abort();observer?.disconnect();clearTimeout(warning);};
}
