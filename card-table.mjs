import {t,safe,read,save} from './ui.mjs';

const ranks=['✦','A','2','3','4','5','6','7','8','9','10','J','Q','K'], suits=['♣','♦','♥','♠'];

// The trail is a read-only public history. Only the normal Take button acts on it.
export function discardTrail(cards,rank,suit){
  if(!cards?.length)return '';
  const label=safe(t('clWaste'));
  const tiles=cards.map(x=>{
    const n=rank(x),s=suit(x),pip=n?suits[s]:'★';
    return '<span class="dt-card'+(!n?' wild':s===1||s===2?' red':'')+'" role="img" aria-label="'+
      (n?ranks[n]+pip:safe(t('brJoker')))+'"><b>'+ranks[n]+'</b><i>'+pip+'</i></span>';
  }).join('');
  return '<div class="dt-strip" role="group" aria-label="'+label+'">'+
    '<div class="dt-count"><span>'+label+'</span><b>'+cards.length+'</b></div>'+
    '<div class="dt-cards" dir="ltr" style="--amount:'+cards.length+'" data-top="'+cards.at(-1)+'" tabindex="0">'+tiles+'</div></div>';
}
export function preserveTrail(root){
  const before=root.querySelector('.dt-cards');
  const top=before?.dataset.top, scroll=before?.scrollTop, left=before?.scrollLeft;
  return ()=>{
    const after=root.querySelector('.dt-cards');
    if(!after)return;
    const keep=top===after.dataset.top;
    after.scrollTop=keep?scroll:after.scrollHeight;
    after.scrollLeft=keep?left:after.scrollWidth;
  };
}

export const verticalMelds=game=>read(game+'.melds')==='columns';
export function toggleMelds(game){
  save(game+'.melds',verticalMelds(game)?'rows':'columns');
}
export function layoutSwitch(game,attr){
  const column=verticalMelds(game),label=safe(t(column?'brRows':'brColumns'));
  const line='<rect x="3" y="3" width="18" height="4" rx="1.5"/><rect x="3" y="10" width="18" height="4" rx="1.5"/><rect x="3" y="17" width="18" height="4" rx="1.5"/>';
  return '<button type="button" class="br-mini" '+attr+'="layout" aria-label="'+label+'" title="'+label+'">'+
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><g transform="rotate('+
    (column?0:90)+' 12 12)">'+line+'</g></svg></button>';
}
export function meldPack(cards,face){
  return '<span dir="ltr" class="br-pack" style="--size:'+cards.length+'">'+cards.map(face).join('')+'</span>';
}

// Reveal only inside the scrolling rack. Scrolling the document would move the action bar.
export function revealInRack(target,selector){
  const rack=target?.closest(selector);
  if(!rack)return;
  const r=rack.getBoundingClientRect(),card=target.getBoundingClientRect();
  if(card.top<r.top+3)rack.scrollTop-=r.top+3-card.top;
  else if(card.bottom>r.bottom-3)rack.scrollTop+=card.bottom-r.bottom+3;
}

// Only a public count ever enters this fan. Large hands use a compact
// packet with the exact count printed on the top card.
export function closedHand(count){
  const n=Math.max(0,Number(count)|0), visible=Math.min(13,n);
  const backs=Array.from({length:Math.max(0,visible-1)},(_,i)=>
    '<i style="--step:'+i+'"></i>').join('');
  return '<b dir="ltr" class="dt-hand'+(n?'':' empty')+'" style="--backs:'+Math.max(0,visible-1)+'">'+
    backs+'<strong>'+n+'</strong></b>';
}
