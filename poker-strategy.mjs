import {secureUnit,randomIndex} from './deck.mjs';
// Scores use the same base-15 order for betting simulations and showdown.
function straightHigh(mask){
  if(mask&(1<<14))mask|=1<<1;
  const runs=mask&(mask<<1)&(mask<<2)&(mask<<3)&(mask<<4);
  return runs ? 31-Math.clz32(runs) : 0;
}
function highest(mask,n){
  const out=[];
  for(let r=14;r>=2 && out.length<n;r--)if(mask&(1<<r))out.push(r);
  return out;
}
function score(kind,ranks){
  let value=kind;
  for(let i=0;i<5;i++)value=value*15+(ranks[i]||0);
  return value;
}
export function scoreHand(cards){
  const counts=new Uint8Array(15), suits=[0,0,0,0], suited=[0,0,0,0];
  let mask=0;
  for(const card of cards){
    const rank=card%13===0?14:card%13+1, suit=Math.floor(card/13);
    counts[rank]++;suits[suit]++;suited[suit]|=1<<rank;mask|=1<<rank;
  }
  const flush=suits.findIndex(n=>n>=5);
  if(flush>=0 && straightHigh(suited[flush]))return score(8,[straightHigh(suited[flush])]);
  const pairs=[],trips=[];
  for(let r=14;r>=2;r--){
    if(counts[r]===4)return score(7,[r,...highest(mask&~(1<<r),1)]);
    if(counts[r]>=2)pairs.push(r);
    if(counts[r]===3)trips.push(r);
  }
  if(trips.length && pairs.length>=2)return score(6,[trips[0],pairs.find(r=>r!==trips[0])]);
  if(flush>=0)return score(5,highest(suited[flush],5));
  const run=straightHigh(mask);
  if(run)return score(4,[run]);
  if(trips.length)return score(3,[trips[0],...highest(mask&~(1<<trips[0]),2)]);
  if(pairs.length>=2)return score(2,[pairs[0],pairs[1],...highest(mask&~(1<<pairs[0])&~(1<<pairs[1]),1)]);
  if(pairs.length)return score(1,[pairs[0],...highest(mask&~(1<<pairs[0]),3)]);
  return score(0,highest(mask,5));
}

function estimate(hole,board,opponents,rng,level){
  const known=new Set([...hole,...board]);
  const deck=Array.from({length:52},(_,i)=>i).filter(c=>!known.has(c));
  let share=0;
  if(board.length===5&&opponents===1){
    const hero=scoreHand([...hole,...board]);
    let trials=0,unbeaten=true;
    for(let i=0;i<deck.length-1;i++)for(let j=i+1;j<deck.length;j++){
      const other=scoreHand([...board,deck[i],deck[j]]);
      share+=hero===other ? .5 : Number(hero>other);
      if(other>hero)unbeaten=false;
      trials++;
    }
    return {equity:share/trials,unbeaten};
  }
  // Draw only from unseen cards, independently of the actual deal.
  // Production simulations use fresh integer draws. Preserve deterministic
  // trials only in the explicit replay/test interface.
  let sample=randomIndex;
  if(rng!==secureUnit){
    let seed=(Math.floor(rng()*0x100000000)^0x6d2b79f5)>>>0;
    sample=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)};
  }
  const missing=5-board.length,draws=missing+2*opponents;
  const samples=[42,140,320][level];
  for(let t=0;t<samples;t++){
    for(let i=0;i<draws;i++){
      const j=i+sample(deck.length-i);
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    const table=[...board,...deck.slice(0,missing)],hero=scoreHand([...hole,...table]);
    let tied=1;
    for(let i=0;i<opponents;i++){
      const first=missing+2*i, other=scoreHand([...table,deck[first],deck[first+1]]);
      if(other>hero){tied=0;break}
      if(other===hero)tied++;
    }
    if(tied)share+=1/tied;
  }
  return {equity:share/samples,unbeaten:false};
}
export function pokerBot(view,rng=secureUnit,level=2){
  const a=view.actions,me=view.players.find(p=>p.id===view.turn);
  if(!a||!me||me.hole.length!==2||me.hole.some(c=>!Number.isInteger(c)))throw Error('bot turn');
  const villains=view.players.filter(p=>p.id!==me.id&&p.inHand&&!p.folded);
  if(!villains.length)throw Error('bot turn');
  const {equity,unbeaten}=estimate(me.hole,view.board,villains.length,rng,level);
  const aggressor=villains.find(p=>p.id===view.aggressor)||villains.reduce((top,p)=>p.bet>top.bet?p:top);
  const reads=level===2?aggressor.reads||{}:{};
  const overbetRate=(1+(reads.overbets||0))/(12+(reads.decisions||0));
  const foldRate=(2+(reads.folds||0))/(6+(reads.faced||0));
  // Cap contributions at the portion of the pot this stack can win.
  const cap=me.total+a.call,pot=Math.max(view.big,view.players.reduce((sum,p)=>sum+Math.min(p.total,cap),0));
  const odds=a.call/(pot+a.call||1),before=Math.max(view.big,pot-Math.min(a.call,aggressor.bet));
  const pressure=Math.min(1,a.call/before);
  const threshold=odds+pressure*(.105-.24*Math.min(.85,overbetRate))+(villains.length>1 ? .025 : 0);
  if(level===0){
    // Play straightforward value hands and use simple pot odds. Never
    // fold a free check or an unbeatable hand, even in learner mode.
    if(a.raise&&equity>.77&&rng()<.5)return {type:'raise',to:Math.min(a.maxTo,a.minTo)};
    if(a.check)return {type:'check'};
    return {type:unbeaten||equity>=odds+.075?'call':'fold'};
  }
  const texture=view.board.length>=3 ? Math.floor(scoreHand([...me.hole,...view.board])/15**5) : 0;
  const drawing=view.board.length>=3 && view.board.length<5 && texture<=1 && equity>.28;
  const position=view.players[view.button]?.id===me.id;
  const bluff=(level===1 ? .55 : 1)*(drawing ? .20 : .105)*(position ? 1.15 : 1)*(1+foldRate-.36)/villains.length;
  const value=equity>Math.max(.57,threshold+.22);
  const bluffOpportunity=!a.call || (pressure<.40 && view.price<me.bet+me.stack*.22);
  const roll=rng();
  if(a.raise && ((value&&roll<.69)||(bluffOpportunity&&roll<bluff))){
    const fraction=(view.board.length===0 ? .7 : .48)+rng()*.4;
    const target=view.price+Math.max(view.big,Math.round((pot+a.call)*fraction));
    return {type:'raise',to:Math.min(a.maxTo,Math.max(a.minTo,target))};
  }
  if(a.check)return {type:'check'};
  return {type:unbeaten||equity>=threshold ? 'call':'fold'};
}
