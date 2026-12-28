// Two decks use the usual Lunaria faces twice, followed by four distinct jokers.
// The state stays on the host. Players and the CPU use only burracoView().
import {randomIndex,shuffledDeck} from './deck.mjs';

export const rank = card => card>=104 ? 0 : card%13+1;
export const suit = card => card>=104 ? -1 : Math.floor(card%52/13);
export const isWild = card => rank(card)===0 || rank(card)===2;
export function cardPoints(card) {
  const r=rank(card);
  return r===0?30:r===2?20:r===1?15:r<8?5:10;
}
const boardCard = card => Number.isInteger(card) && card>=0 && card<108;
const face = card => card>=104?52:card%52;
const value = cards => cards.reduce((total,c)=>total+cardPoints(c),0);
const teamOf = seat => seat%2;
const validVariant = v => v==='classic' || v==='international';

function meld(kind,cards,wild,variant,start) {
  let bonus=0;
  if(cards.length>=7) {
    if(wild===null)bonus=200;
    else {
      const index=cards.indexOf(wild);
      const natural=kind==='set' ? cards.length-1 : Math.max(index,cards.length-index-1);
      bonus=variant==='classic' && natural>=7 ? 150 : 100;
    }
  }
  return {kind,cards,wild,bonus,...(kind==='run'?{start}:{})};
}

// A free wild goes at the low end unless the ace occupies it. A wild between
// two cards can move only when the natural card fills that gap. It never
// returns to a hand. A run can have thirteen naturals and one extra wild.
function buildRun(cards,wild,variant,base) {
  const values=Array(15).fill(null);
  let low=15,high=0,ace=null;
  for(const card of cards){
    if(card===wild)continue;
    const r=rank(card);
    if(r===1){
      if(ace!==null)return null;
      ace=card;
    }else{
      if(values[r]!==null)return null;
      values[r]=card;
      low=Math.min(low,r);high=Math.max(high,r);
    }
  }
  if(ace!==null){
    const wasHigh=base && base.start+base.cards.indexOf(ace)===14;
    const r=wasHigh || high>cards.length ? 14 : 1;
    values[r]=ace;
    low=Math.min(low,r);high=Math.max(high,r);
  }
  const span=high-low+1;
  if(span>cards.length || span<cards.length-1)return null;
  let start=low;
  if(span<cards.length && low>1)start--;
  if(start+cards.length-1>14)return null;
  // A full wrap with two natural aces was rejected above.
  const sorted=values.slice(start,start+cards.length);
  const gap=sorted.indexOf(null);
  if(gap!==-1){
    if(wild===null)return null;
    sorted[gap]=wild;
  }
  if(base && base.wild!=null){
    const pinned=base.cards.indexOf(base.wild);
    if(pinned>0 && pinned<base.cards.length-1){
      // A printed deuce already bridging an interior gap may become natural
      // only if the matching rank is played, not by swapping in another wild.
      const occupant=sorted[base.start+pinned-start];
      if(occupant!==base.wild && (occupant===wild || occupant==null))return null;
    }
  }
  return meld('run',sorted,wild,variant,start);
}

// When base is present, cards contains only the newly selected cards.
export function makeMeld(cards,variant='classic',base=null) {
  if(!Array.isArray(cards) || !cards.length || !validVariant(variant))return null;
  const all=base ? [...base.cards,...cards] : cards;
  if(all.length<3 || all.length>14 || !all.every(boardCard) || new Set(all).size!==all.length)return null;
  const plain=[],wilds=[];
  for(const card of all)(isWild(card)?wilds:plain).push(card);
  if(!plain.length || wilds.length>2)return null;
  const r=rank(plain[0]),s=suit(plain[0]);
  if(base?.kind!=='run' && wilds.length<=1 && plain.every(c=>rank(c)===r)){
    if(all.length>9 || (variant==='international' && r!==1 && r!==3))return null;
    return meld('set',plain.sort((a,b)=>a-b).concat(wilds),wilds[0]??null,variant);
  }
  if(base?.kind==='set' || !plain.every(c=>suit(c)===s))return null;
  if(!wilds.length)return buildRun(all,null,variant,base);
  // A same-suit deuce is worth 20 points even when it occupies its printed
  // rank. Prefer that interpretation, which leaves room for a different wild.
  const natural=wilds.find(c=>suit(c)===s && c!==base?.wild) ?? wilds.find(c=>suit(c)===s);
  if(natural!==undefined){
    const clean=buildRun(all,wilds.find(c=>c!==natural)??null,variant,base);
    if(clean)return clean;
  }
  return wilds.length===1 ? buildRun(all,wilds[0],variant,base) : null;
}

export function startBurraco(ids,variant='classic',previous=null) {
  if(!Array.isArray(ids) || ![2,4].includes(ids.length) || new Set(ids).size!==ids.length)throw Error('minSeats');
  if(!validVariant(variant))throw Error('variant');
  const next=previous && !previous.matchDone;
  if(next && (previous.variant!==variant || previous.players.length!==ids.length ||
    ids.some((id,i)=>previous.players[i]!==id) || !previous.result))throw Error('round');
  const stock=shuffledDeck(2,54),hands=ids.map(()=>[]);
  const dealer=next?(previous.dealer+1)%ids.length:randomIndex(ids.length);
  const turn=(dealer+1)%ids.length;
  for(let i=0;i<11*ids.length;i++)hands[(turn+i)%ids.length].push(stock.pop());
  const reserves=[stock.splice(0,11),stock.splice(0,11)];
  const pile=[stock.pop()];
  return {variant,players:ids.slice(),dealer,turn,number:next?previous.number+1:1,
    totals:next?previous.totals.slice():[0,0],phase:'draw',hands,stock,reserves,pile,
    melds:[[],[]],pots:[false,false],required:false,blocked:null,stall:0,
    last:null,matchDone:false,result:null};
}

export function burracoView(s,id) {
  const you=s.players.indexOf(id);
  if(you<0)throw Error('wrong-seat');
  const last=s.last?{...s.last}:null;
  if(last?.type==='draw' && last.player!==id)delete last.card;
  if(last?.cards)last.cards=last.cards.slice();
  return {kind:'burraco',variant:s.variant,players:s.players.slice(),turn:s.result?null:s.players[s.turn],
    you,team:teamOf(you),number:s.number,totals:s.totals.slice(),phase:s.phase,
    hand:s.hands[you].slice(),counts:s.hands.map(cards=>cards.length),stockCount:s.stock.length,
    pile:s.pile.slice(),melds:s.melds.map(team=>team.map(m=>({...m,cards:m.cards.slice()}))),
    pots:s.pots.slice(),required:s.required,blocked:you===s.turn?s.blocked:null,stall:s.stall,
    last,matchDone:s.matchDone,result:s.result?JSON.parse(JSON.stringify(s.result)):null};
}

export function takeView(v) {
  const single=v.pile.length===1?v.pile[0]:null;
  const blocked=single!==null && !v.hand.some(c=>face(c)===face(single)) ? single : null;
  return {...v,phase:'play',hand:v.hand.concat(v.pile),pile:[],blocked,required:v.variant==='international'};
}

function discardError(v,card,games) {
  if(card===v.blocked)return 'blocked';
  if(!v.pots[v.team])return null;
  if(isWild(card))return 'wildEnd';
  if(v.variant==='international')return games.some(m=>m.bonus===200)?null:'needClean';
  return games.some(m=>m.bonus>0)?null:'needBurraco';
}

function meldError(v,action) {
  const {cards,type,target}=action;
  const games=v.melds[v.team];
  if(!Array.isArray(cards) || !cards.length || cards.length>14 ||
     cards.some(c=>!v.hand.includes(c)) || new Set(cards).size!==cards.length)return 'cards';
  if(type==='extend' && (!Number.isInteger(target) || !games[target]))return 'invalidMeld';
  const base=type==='extend'?games[target]:null;
  const next=makeMeld(cards,v.variant,base);
  if(!next){
    if(!base && v.variant==='international' && makeMeld(cards,'classic')?.kind==='set')return 'onlyA3';
    return 'invalidMeld';
  }
  if(!base && next.kind==='set' && games.some(m=>m.kind==='set' && rank(m.cards[0])===rank(next.cards[0])))return 'duplicateSet';
  // Reject irrecoverable moves now, before they can leave a player with no
  // legal discard. Re-evaluate the bonus because the new meld may itself qualify.
  const left=v.hand.length-cards.length;
  if(!left && v.pots[v.team])return 'keepDiscard';
  if(left===1){
    const card=v.hand.find(c=>!cards.includes(c));
    const updated=games.slice();
    updated[base?target:games.length]=next;
    const error=discardError(v,card,updated);
    if(error==='blocked' && !v.pots[v.team] && updated.some(m=>makeMeld([card],v.variant,m)))return null;
    return error;
  }
  return null;
}

export function moveError(v,action) {
  if(!v || v.result || v.turn!==v.players[v.you])return 'turn';
  if(!action || typeof action!=='object')return 'phase';
  if(v.phase==='draw'){
    if(action.type==='draw' && v.stockCount>2)return null;
    if(action.type==='take' && v.pile.length){
      if(v.variant==='international' && !firstPlay(takeView(v)))return 'needPlay';
      return null;
    }
    return 'phase';
  }
  if(v.phase!=='play')return 'phase';
  if(action.type==='meld' || action.type==='extend')return meldError(v,action);
  if(action.type!=='discard')return 'phase';
  if(!v.hand.includes(action.card))return 'cards';
  if(v.required)return 'needPlay';
  if(action.card===v.blocked)return 'blocked';
  return v.hand.length===1 ? discardError(v,action.card,v.melds[v.team]) : null;
}
export const canPlay=(view,action)=>moveError(view,action)===null;

// Find a legal opening or attachment with no privileged knowledge. A larger
// opening always has a legal triple inside it, except when the whole hand is
// needed to reach the reserve or leave a legal final discard.
export function firstPlay(v) {
  if(v.phase!=='play' || v.turn!==v.players[v.you] || v.result)return null;
  const hand=v.hand, games=v.melds[v.team];
  for(let target=0;target<games.length;target++){
    for(const card of hand){
      const action={type:'extend',target,cards:[card]};
      if(canPlay(v,action))return action;
    }
    if(hand.length===2){
      const all={type:'extend',target,cards:hand.slice()};
      if(canPlay(v,all))return all;
    }
  }
  if(hand.length<3)return null;
  if(hand.length===4 && canPlay(v,{type:'meld',cards:hand}))return {type:'meld',cards:hand.slice()};
  for(let a=0;a<hand.length-2;a++)for(let b=a+1;b<hand.length-1;b++){
    if(!isWild(hand[a]) && !isWild(hand[b]) && suit(hand[a])!==suit(hand[b]) && rank(hand[a])!==rank(hand[b]))continue;
    for(let c=b+1;c<hand.length;c++){
      const action={type:'meld',cards:[hand[a],hand[b],hand[c]]};
      if(canPlay(v,action))return action;
    }
  }
  return null;
}

// F.I.Bur. match-point thresholds for a three-deal tournament round.
export function victoryPoints(totals) {
  const delta=totals[0]-totals[1];
  const diff=Math.abs(delta);
  const gap=[50,150,250,350,500,650,800,1000,1250,1500].filter(n=>diff>n).length;
  return delta>=0?[10+gap,10-gap]:[10-gap,10+gap];
}

function finish(s,reason) {
  const closed=reason==='close';
  const details=s.melds.map((games,team)=>({
    cards:games.reduce((n,m)=>n+value(m.cards),0),
    bonus:games.reduce((n,m)=>n+m.bonus,0),
    close:closed && teamOf(s.turn)===team?100:0,
    hand:s.hands.reduce((n,hand,seat)=>teamOf(seat)===team?n+value(hand):n,0),
    // Both unclaimed reserves cancel out under the Italian tournament code.
    pot:!s.pots[team] && s.pots[1-team]?100:0
  }));
  const points=details.map(d=>d.cards+d.bonus+d.close-d.hand-d.pot);
  const winner=points[0]===points[1]?null:points[0]>points[1]?0:1;
  s.totals=s.totals.map((n,i)=>n+points[i]);
  s.phase='finished';
  s.matchDone=s.variant==='international'?s.number>=3:
    Math.max(...s.totals)>=2005 && s.totals[0]!==s.totals[1];
  const vp=s.variant==='international' && s.matchDone?victoryPoints(s.totals):null;
  s.result={reason,points,winner,closedBy:closed?s.players[s.turn]:null,details,vp};
}

function givePot(s) {
  s.hands[s.turn]=s.reserves.shift();
  s.pots[teamOf(s.turn)]=true;
  s.last.pot=true;
  s.blocked=null;
}

export function burracoMove(state,id,action) {
  const v=burracoView(state,id);
  const error=moveError(v,action);
  if(error)throw Error(error);
  const {type,card,cards,target}=action;
  // Copy on write. Do not retain untrusted fields from network commands.
  const s={...state,hands:state.hands.slice(),last:{player:id,type}};
  if(type==='draw'){
    s.stock=s.stock.slice();
    s.last.card=s.stock.pop();
    s.hands[s.turn]=v.hand.concat(s.last.card);
    s.phase='play';s.stall=0;
    return s;
  }
  if(type==='take'){
    const taken=takeView(v);
    s.last.cards=v.pile;s.pile=[];
    s.hands[s.turn]=taken.hand;
    s.phase='play';s.required=taken.required;s.blocked=taken.blocked;
    return s;
  }
  s.pots=s.pots.slice();s.reserves=s.reserves.slice();
  if(type==='meld' || type==='extend'){
    const games=v.melds[v.team];
    const index=type==='extend'?target:games.length;
    games[index]=makeMeld(cards,s.variant,games[index]??null);
    s.melds=v.melds;s.last.cards=cards.slice();s.last.target=index;
    s.hands[s.turn]=v.hand.filter(c=>!cards.includes(c));
    s.required=false;s.stall=0;
    if(!s.hands[s.turn].length)givePot(s);
    return s;
  }
  s.last.card=card;
  s.pile=s.pile.concat(card);
  s.hands[s.turn]=v.hand.filter(c=>c!==card);
  s.blocked=null;
  if(!s.hands[s.turn].length){
    if(s.pots[v.team]){
      finish(s,'close');
      return s;
    }
    givePot(s);
  }
  // With no referee, allow one complete round of exchanges as a warning,
  // then score the hand if the next full round is also only take-and-discard.
  s.stall=state.last?.type==='take'?s.stall+1:0;
  if(s.stock.length<=2)finish(s,'stock');
  else if(s.stall>=2*s.players.length)finish(s,'stall');
  else {s.phase='draw';s.turn=(s.turn+1)%s.players.length;}
  return s;
}
