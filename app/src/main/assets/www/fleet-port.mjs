import {SIDE,SHIPS,emptyFleet,validDraft,validFleet,isVertical,snappedShip,fitsShip,completeFleet} from './battleship.mjs';
import {playBoardSound} from './game-audio.mjs';

export const shipTypes=['carrier','battleship','cruiser','submarine','patrol'];
export const coordinates=cell=>String.fromCharCode(65+Math.floor(cell/SIDE))+(cell%SIDE+1);
const containsPoint=(r,x,y)=>r && x>=r.left && x<r.right && y>=r.top && y<r.bottom;

export function createPort(root,redraw) {
  let key='',layout=emptyFleet(),directions=SHIPS.map(()=>false),selected=0,notice='';
  let editable=false,drag=null,ghost=null,scrollFrame=0,suppressUntil=0;
  const previousOrientation=SHIPS.map(()=>null);
  const saves=['localStorage','sessionStorage'];

  function save() {
    const data=JSON.stringify({layout,directions,selected});
    for(const store of saves)try{globalThis[store].setItem(key,data);}catch{}
  }
  function forget(){
    if(key)for(const store of saves)try{globalThis[store].removeItem(key);}catch{}
  }
  function loadDraft(){
    previousOrientation.fill(null);
    layout=emptyFleet();directions=SHIPS.map(()=>false);selected=0;notice='';
    for(const store of saves)try{
      const data=JSON.parse(globalThis[store].getItem(key));
      const saved=Array.isArray(data)?data:data?.layout;
      if(!validDraft(saved))continue;
      layout=saved;
      directions=layout.map((ship,i)=>ship.length?isVertical(ship):data.directions?.[i]===true);
      selected=Number.isInteger(data.selected)&&data.selected>=0&&data.selected<SHIPS.length?data.selected:0;
      break;
    }catch{}
  }
  function clearPreview(){
    root.querySelectorAll('.drop-ok,.drop-no,.is-lifted,.over-dock').forEach(el=>el.classList.remove('drop-ok','drop-no','is-lifted','over-dock'));
    root.querySelector('.fleet-deploy')?.classList.remove('is-dragging');
    for(const tile of root.querySelectorAll('[data-ship]'))tile.setAttribute('aria-pressed',String(+tile.dataset.ship===selected));
    ghost?.remove();ghost=null;
    cancelAnimationFrame(scrollFrame);scrollFrame=0;
  }
  function cancel(){
    if(!drag)return;
    const captured=drag.id;
    if(drag.moved)suppressUntil=performance.now()+400;
    drag=null;clearPreview();
    if(root.hasPointerCapture?.(captured))root.releasePointerCapture(captured);
  }
  function sync(board,canEdit){
    const next='lunaria.fleet.draft.'+board.roundId+'.'+board.you;
    // The other player can confirm their fleet while a local drag is in progress.
    if(key===next && canEdit && drag?.moved){
      drag.footprint='';
      requestAnimationFrame(preview);
    }else cancel();
    if(key!==next){key=next;loadDraft();}
    editable=canEdit;
    if(board.ready[board.you])forget();
  }
  function select(index){
    selected=index;notice='';
  }
  function settle(placed){
    playBoardSound('battleship','place');
    const target=placed?'[data-hull="'+selected+'"] .fleet-piece':'[data-ship="'+selected+'"] .fleet-piece';
    requestAnimationFrame(()=>root.querySelector(target)?.classList.add('settled'));
  }
  function assign(cells,previous=null) {
    if(!fitsShip(layout,selected,cells)){notice='nvNoRoom';return false;}
    previousOrientation[selected]=previous;
    layout[selected]=cells;directions[selected]=isVertical(cells);notice='';save();settle(true);return true;
  }
  function remove(){
    previousOrientation[selected]=null;
    layout[selected]=[];notice='';save();settle(false);
  }
  function placeAt(cell){
    const occupied=layout.findIndex(ship=>ship.includes(cell));
    if(occupied!==-1){select(occupied);return;}
    assign(snappedShip(cell,SHIPS[selected],directions[selected]));
  }
  function rotate(){
    const current=layout[selected],vertical=!directions[selected],len=SHIPS[selected];
    if(!current.length){directions[selected]=vertical;notice='';save();return;}
    // The grid edge can shift the pivot. A second turn should restore the
    // exact original footprint unless another ship now occupies it.
    const previous=previousOrientation[selected];
    if(previous && fitsShip(layout,selected,previous)){assign(previous,current);return;}
    const pivot=Math.floor((len-1)/2);
    for(const grab of new Set([pivot,0,len-1])){
      const cells=snappedShip(current[grab],len,vertical,grab);
      if(fitsShip(layout,selected,cells)){assign(cells,current);return;}
    }
    notice='nvNoRoom';
  }
  function complete(){
    const filled=completeFleet(layout);
    if(!filled){notice='nvNoRoom';return;}
    layout=filled;directions=filled.map(isVertical);notice='';save();settle(true);
  }
  function click(btn) {
    if(!editable)return false;
    const k=btn.dataset.fleet;
    if(btn.hasAttribute('data-ship'))select(Number(btn.dataset.ship));
    else if(btn.hasAttribute('data-cell'))placeAt(Number(btn.dataset.cell));
    else if(k==='rotate')rotate();
    else if(k==='return')remove();
    else if(k==='random')complete();
    else return false;
    redraw();return true;
  }

  function pointerDown(e){
    suppressUntil=0;
    if(!editable||drag||!e.isPrimary||e.button!==0)return;
    const src=e.target.closest('[data-ship],[data-cell][data-vessel]');
    if(!src||src.disabled)return;
    const fromGrid=src.hasAttribute('data-vessel');
    const index=Number(fromGrid?src.dataset.vessel:src.dataset.ship);
    const length=SHIPS[index],r=src.getBoundingClientRect();
    const grab=fromGrid?layout[index].indexOf(Number(src.dataset.cell)):Math.min(length-1,Math.max(0,Math.floor(length*(e.clientX-r.left)/r.width)));
    drag={id:e.pointerId,index,grab,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,
      cells:[],valid:false,overDock:false,footprint:''};
  }
  function locate(){
    const water=root.querySelector('.fleet-water'),dock=root.querySelector('[data-berths]');
    if(!water||!dock||!ghost||!drag)return;
    const r=water.getBoundingClientRect(),dockRect=dock.closest('.fleet-dock').getBoundingClientRect();
    const {x,y,index,grab}=drag,vertical=directions[index],length=SHIPS[index],unit=r.width/SIDE;
    const inside=containsPoint(r,x,y),overDock=containsPoint(dockRect,x,y);
    const col=Math.min(9,Math.floor((x-r.left)/unit)),row=Math.min(9,Math.floor((y-r.top)/(r.height/SIDE)));
    const cells=inside?snappedShip(row*SIDE+col,length,vertical,grab):[];
    const valid=inside && fitsShip(layout,index,cells);
    drag.cells=cells;drag.valid=valid;drag.overDock=overDock;
    dock.classList.toggle('over-dock',overDock && layout[index].length>0);
    const signature=cells.join(',')+String(valid);
    if(drag.footprint!==signature){
      drag.footprint=signature;
      water.querySelectorAll('.drop-ok,.drop-no').forEach(el=>el.classList.remove('drop-ok','drop-no'));
      for(const cell of cells)water.querySelector('[data-cell="'+cell+'"]')?.classList.add(valid?'drop-ok':'drop-no');
    }
    const start=cells[0],left=inside?r.left+(start%SIDE)*unit:x-(vertical?.5:grab+.5)*unit;
    const top=inside?r.top+Math.floor(start/SIDE)*unit:y-(vertical?grab+.5:.5)*unit;
    ghost.style.width=(length*unit)+'px';ghost.style.height=unit+'px';
    ghost.style.transform='translate3d('+(left+(vertical?unit:0))+'px,'+top+'px,0) rotate('+(vertical?90:0)+'deg)';
    ghost.classList.toggle('invalid',inside&&!valid);
  }
  function autoScroll(){
    scrollFrame=0;if(!drag?.moved)return;
    const water=root.querySelector('.fleet-water')?.getBoundingClientRect(),dock=root.querySelector('[data-berths]')?.getBoundingClientRect();
    let delta=0;
    if(water && water.top<0 && drag.y<54)delta=-Math.min(11,Math.ceil((54-drag.y)/4));
    if(dock && dock.bottom>innerHeight && drag.y>innerHeight-54)delta=Math.min(11,Math.ceil((drag.y-innerHeight+54)/4));
    if(delta){window.scrollBy(0,delta);locate();scrollFrame=requestAnimationFrame(autoScroll);}
  }
  function preview(){
    if(!drag?.moved)return;
    root.querySelector('.fleet-deploy')?.classList.add('is-dragging');
    root.querySelector('[data-hull="'+drag.index+'"]')?.classList.add('is-lifted');
    for(const tile of root.querySelectorAll('[data-ship]'))tile.setAttribute('aria-pressed',String(+tile.dataset.ship===drag.index));
    locate();
  }
  function pointerMove(e){
    if(!drag||e.pointerId!==drag.id)return;
    drag.x=e.clientX;drag.y=e.clientY;
    if(!drag.moved){
      if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<6)return;
      drag.moved=true;
      try{root.setPointerCapture(e.pointerId);}catch{}
      ghost=document.createElement('span');ghost.className='fleet-piece fleet-drag ship-'+shipTypes[drag.index];
      ghost.setAttribute('aria-hidden','true');document.body.append(ghost);
      preview();
    }else locate();
    if(e.cancelable)e.preventDefault();
    if(!scrollFrame)scrollFrame=requestAnimationFrame(autoScroll);
  }
  function pointerUp(e){
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved){drag=null;return;}
    drag.x=e.clientX;drag.y=e.clientY;locate();
    const {cells,valid,overDock,index}=drag;
    cancel();select(index);
    if(valid)assign(cells);
    else if(overDock && layout[selected].length)remove();
    else if(cells.length)notice='nvNoRoom';
    redraw();
  }
  function lost(e){if(drag?.id===e.pointerId && (e.type!=='lostpointercapture'||e.target===root))cancel();}
  function guardClick(e){
    if(e.detail && performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0;}
  }
  const opts={passive:false};
  root.addEventListener('pointerdown',pointerDown);
  root.addEventListener('click',guardClick,true);
  root.addEventListener('lostpointercapture',lost);
  window.addEventListener('pointermove',pointerMove,opts);
  window.addEventListener('pointerup',pointerUp);
  window.addEventListener('pointercancel',lost);
  window.addEventListener('resize',cancel);
  return {sync,click,forget,cancel,get layout(){return layout;},get selected(){return selected;},get vertical(){return directions[selected];},
    get notice(){return notice;},get ready(){return validFleet(layout);},
    idle(){cancel();editable=false;},
    dispose(){cancel();root.removeEventListener('pointerdown',pointerDown);root.removeEventListener('click',guardClick,true);
      root.removeEventListener('lostpointercapture',lost);window.removeEventListener('pointermove',pointerMove,opts);
      window.removeEventListener('pointerup',pointerUp);window.removeEventListener('pointercancel',lost);window.removeEventListener('resize',cancel);}
  };
}
