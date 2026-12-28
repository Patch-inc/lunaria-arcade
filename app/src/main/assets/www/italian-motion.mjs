import {playCard} from './card-audio.mjs';
import {stopGameSounds} from './game-audio.mjs';

const ease='cubic-bezier(.22,.72,.24,1)';
const middle=rect=>({x:rect.left+rect.width/2,y:rect.top+rect.height/2});
function rectangle(root,selector){return root.querySelector(selector)?.getBoundingClientRect();}

export function italianMotion(root,card) {
  let timer=0, layer=null;
  function clear(){
    clearTimeout(timer);
    layer?.remove();layer=null;
  }
  function frame() {
    const faces=new Map();
    for(const node of root.querySelectorAll('[data-pile] [data-face]')){
      faces.set(node.closest('[data-pile]').dataset.pile+':'+node.dataset.face,node.getBoundingClientRect());
    }
    const seats=new Map();
    for(const node of root.querySelectorAll('[data-it-seat]')){
      seats.set(Number(node.dataset.itSeat),node.getBoundingClientRect());
    }
    return {faces,seats,hand:rectangle(root,'.it-hand'),seat:rectangle(root,'.it-seat'),stock:rectangle(root,'.it-stock')};
  }
  function present(before,old,next,deal) {
    clear();
    if(!next?.board || document.hidden)return;
    const b=next.board, prev=old?.board;
    if(!deal && (!prev || next.rev===old.rev || b.number!==prev.number))return;
    if(!deal && (next.rev!==old.rev+1 || prev.result))return;
    const scopa=b.kind==='scopa'||b.kind==='scopone', isSeven=b.kind==='sette';
    const capture=scopa && !deal && b.last?.take.length && JSON.stringify(b.last)!==JSON.stringify(prev.last);
    const newCard=isSeven && prev && b.stockCount<prev.stockCount;
    const origin=before.seats.get(b.players.indexOf(prev?.turn))||before.seat;
    playCard(deal?'shuffle':newCard?'deal':'slide','napoletane');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate)return;
    const mat=root.querySelector('.it-felt');
    if(!mat)return;
    let added=0;
    for(const node of mat.querySelectorAll('[data-pile] [data-face]')){
      const pile=node.closest('[data-pile]').dataset.pile, face=node.dataset.face;
      const rect=node.getBoundingClientRect();
      let source=!deal && before.faces.get(pile+':'+face);
      const retained=!!source;
      if(!source){
        source=(pile==='table' && (before.faces.get('hand:'+face)||origin)) || before.stock;
      }
      const target=middle(rect),from=source?middle(source):{x:target.x+8,y:target.y-20};
      const dx=from.x-target.x,dy=from.y-target.y;
      if(retained && Math.hypot(dx,dy)<2)continue;
      const delay=retained?0:Math.min(added++*52,260);
      node.animate([{transform:'translate('+dx+'px,'+dy+'px) rotate('+(retained?0:-5)+'deg) scale('+(retained?1:.82)+')',opacity:retained?1:.25},
        {transform:'none',opacity:1}],{duration:retained?370:530,delay,easing:ease,fill:'backwards'});
    }
    if(!capture)return;
    const seat=b.players.length===4?'[data-it-seat="'+b.last.player+'"]':'.it-seat';
    const table=rectangle(mat,'.du-table-cards'),endRect=rectangle(mat,b.last.player===b.you?'.it-handname':seat);
    if(!table||!endRect)return;
    const board=mat.getBoundingClientRect(),center=middle(table),end=middle(endRect);
    layer=document.createElement('div');layer.className='it-motion';layer.setAttribute('aria-hidden','true');mat.append(layer);
    const cards=[b.last.card,...b.last.take];
    for(const [i,id] of cards.entries()){
      const source=before.faces.get((i?'table:':'hand:')+id) || origin || table;
      const from=middle(source);
      const width=Math.max(40,Math.min(73,table.width*.18)),height=width*208/128;
      const ghost=document.createElement('div');ghost.innerHTML=card(id);
      const tile=ghost.firstElementChild;
      Object.assign(tile.style,{width:width+'px',height:height+'px',left:(center.x-board.left-width/2)+'px',top:(center.y-board.top-height/2)+'px'});
      layer.append(tile);
      const offset=(i-Math.min(cards.length-1,4)/2)*Math.min(16,table.width/24);
      const start='translate('+(from.x-center.x)+'px,'+(from.y-center.y)+'px) scale('+Math.min(1,source.width/width)+')';
      const gather='translate('+offset+'px,0) rotate('+Math.min(7,i*1.7)+'deg)';
      const animation=tile.animate([{transform:start,opacity:1,offset:0},{transform:i?start:gather,opacity:1,offset:.29},
        {transform:gather,opacity:1,offset:.56},{transform:gather,opacity:1,offset:.72},
        {transform:'translate('+(end.x-center.x)+'px,'+(end.y-center.y)+'px) scale(.43)',opacity:0,offset:1}],
        {duration:1050+Math.min(i,4)*32,easing:ease,fill:'both'});
      animation.onfinish=()=>tile.remove();
    }
    timer=setTimeout(()=>{if(!document.hidden)playCard('deal','napoletane');},550);
  }
  return {frame,present,dispose(){clear();stopGameSounds('napoletane');}};
}
