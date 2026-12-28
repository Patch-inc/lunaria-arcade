import {shuffledDeck} from './deck.mjs';

// Denari, coppe, spade and bastoni, each from ace to king.
export const suitItalian=card=>Math.floor(card/10);
export const rankItalian=card=>card%10+1;
const brStrength=[0,10,1,9,2,3,4,5,6,7,8];
const trStrength=[0,8,9,10,1,2,3,4,5,6,7];
const brPoints=[0,11,0,10,0,0,0,0,2,3,4];
const trThirds=[0,3,1,1,0,0,0,0,1,1,1];
const primiera=[0,16,12,13,14,15,18,21,10,10,10];
const scopaCategories=['cards','coins','seven','prime'];

// Seat numbers increase counterclockwise, beginning to the dealer's
// right. Opposite seats always collect their cards in the same team pile.
const fishing=kind=>kind==='scopa'||kind==='scopone';
function deal(s,n) {
  const size=s.hands.length;
  for(let i=0;i<n;i++)for(let d=1;d<=size;d++)s.hands[(s.dealer+d)%size].push(s.stock.pop());
}
export function startItalian(kind,dealer,size=kind==='scopone'?4:2) {
  if(![2,4].includes(size)||kind==='scopone'&&size!==4||!Number.isInteger(dealer)||dealer<0||dealer>=size)
    throw Error('minSeats');
  const s={kind,dealer,turn:(dealer+1)%size,stock:shuffledDeck(1,40),hands:Array.from({length:size},()=>[]),
    table:[],taken:[[],[]],sweeps:[0,0],lastTaker:null,trump:null,last:null,result:null,stood:false};
  if(kind==='scopa'){
    while(s.stock.slice(-4).filter(c=>rankItalian(c)===10).length>=3)s.stock=shuffledDeck(1,40);
    s.table=s.stock.splice(-4);
  }
  deal(s,kind==='sette'?1:kind==='tressette'||kind==='scopone'?10:3);
  if(kind==='briscola')s.trump=s.stock[0];
  if(kind==='tressette'&&size===4)s.voids=[0,0,0,0];
  if(kind==='sette'&&size===4)s.stands=[false,false,false,false];
  return s;
}
export function scopaCaptures(table,card) {
  const value=rankItalian(card), singles=table.filter(c=>rankItalian(c)===value);
  if(singles.length)return singles.map(c=>[c]);
  const options=[];
  function gather(i,remaining,cards){
    if(remaining===0){options.push(cards);return;}
    for(;i<table.length;i++)if(rankItalian(table[i])<=remaining)
      gather(i+1,remaining-rankItalian(table[i]),[...cards,table[i]]);
  }
  gather(0,value,[]);
  return options;
}
export function scopaScores(taken,sweeps) {
  const totals=sweeps.slice(), stats=taken.map(cards=>{
    const best=[0,0,0,0];
    for(const c of cards)best[suitItalian(c)]=Math.max(best[suitItalian(c)],primiera[rankItalian(c)]);
    return {cards:cards.length,coins:cards.filter(c=>suitItalian(c)===0).length,
      seven:cards.includes(6)?1:0,prime:best.reduce((a,b)=>a+b,0),complete:best.every(Boolean)};
  });
  // A complete primiera beats a higher incomplete total. If both teams
  // lack a suit, compare the best available cards on each side.
  if(stats[0].complete!==stats[1].complete)stats.find(row=>!row.complete).prime=0;
  for(const key of scopaCategories){
    const a=stats[0][key], b=stats[1][key];
    if(a!==b)totals[a>b?0:1]++;
  }
  return {points:totals,stats};
}
function playScopa(s,p,card,take) {
  if(!Array.isArray(take))return false;
  const options=scopaCaptures(s.table,card);
  const choice=options.find(set=>set.length===take.length && set.every(c=>take.includes(c)));
  if(options.length?!choice:take.length)return false;
  s.hands[p].splice(s.hands[p].indexOf(card),1);
  const last=!s.stock.length && s.hands.every(h=>!h.length);
  if(choice){
    s.table=s.table.filter(c=>!choice.includes(c));
    s.taken[p%2].push(card,...choice);s.lastTaker=p;
    if(!s.table.length && !last)s.sweeps[p%2]++;
  }else s.table.push(card);
  s.last={player:p,card,take:choice||[],sweep:!!choice&&!s.table.length&&!last};
  s.turn=(p+1)%s.hands.length;
  if(last){
    if(s.table.length)s.taken[(s.lastTaker??s.dealer)%2].push(...s.table.splice(0));
    s.result=scopaScores(s.taken,s.sweeps);
  }else if(s.hands.every(h=>!h.length))deal(s,3);
  return true;
}
export function trickChoices(kind,hand,lead) {
  if(kind!=='tressette' || lead==null)return hand;
  const matching=hand.filter(c=>suitItalian(c)===suitItalian(lead));
  return matching.length?matching:hand;
}
function beats(kind,lead,reply,trump) {
  const order=kind==='briscola'?brStrength:trStrength;
  if(suitItalian(lead)===suitItalian(reply))return order[rankItalian(reply)]>order[rankItalian(lead)];
  return kind==='briscola' && suitItalian(reply)===suitItalian(trump);
}
function winningIndex(kind,played,trump){
  let top=0;
  for(let i=1;i<played.length;i++)if(beats(kind,played[top],played[i],trump))top=i;
  return top;
}
function playTrick(s,p,card) {
  const hand=s.hands[p],lead=s.table[0],size=s.hands.length;
  if(!trickChoices(s.kind,hand,lead).includes(card))return false;
  if(s.voids&&lead!=null&&suitItalian(card)!==suitItalian(lead))s.voids[p]|=1<<suitItalian(lead);
  hand.splice(hand.indexOf(card),1);
  s.table.push(card);
  s.turn=(p+1)%size;
  if(s.table.length<size)return true;
  const first=s.turn,winner=(first+winningIndex(s.kind,s.table,s.trump))%size;
  s.taken[winner%2].push(...s.table);
  s.last={player:winner,cards:s.table,lead:first,drawn:[]};
  s.table=[];s.turn=winner;
  if(s.stock.length){
    for(let i=0;i<size;i++){
      const seat=(winner+i)%size;
      const drawn=s.stock.pop();s.hands[seat].push(drawn);
      if(s.kind==='tressette')s.last.drawn[seat]=drawn;
      if(s.kind==='briscola'&&!s.stock.length)s.trumpOwner=seat;
    }
  }else if(s.hands.every(h=>!h.length)){
    const points=s.taken.map((cards,i)=>{
      if(s.kind==='briscola')return cards.reduce((n,c)=>n+brPoints[rankItalian(c)],0);
      const thirds=cards.reduce((n,c)=>n+trThirds[rankItalian(c)],i===winner%2?3:0);
      return Math.floor(thirds/3);
    });
    s.result={points};
  }
  return true;
}
// Integer half-points: a face is one, seven and a half is fifteen.
export function halfValue(hand) {
  let total=0;
  for(const c of hand)if(c!==9)total+=rankItalian(c)>7?1:2*rankItalian(c);
  if(!hand.includes(9))return total;
  if(hand.length===1)return 1;
  for(const wild of [14,12,10,8,6,4,2,1])if(total+wild<=15)return total+wild;
  return total+1;
}
function finishSeven(s,winner){
  const points=[0,0];
  const royal=s.hands[winner].length===2 && halfValue(s.hands[winner])===15;
  points[winner]=royal?2:1;
  s.result={points,winner,royal};
}

// Use only the seat's public snapshot, including after a reconnect. Never
// sort the game piles in place or send a second copy of the deck on the wire.
export function italianHandRows(board){
  if(!board?.result)return [];
  const {kind,you,players,result,totals}=board;
  const seven=kind==='sette',scopa=fishing(kind);
  const own=seven?you:you%2;
  const sides=result.points.map((_,i)=>i).filter(i=>i!==own);
  return [...sides,own].map(side=>{
    const seats=players.map((_,i)=>i).filter(i=>(seven?i:i%2)===side);
    if(seats[1]===you)seats.reverse();
    const row={side,seats,mine:side===own,points:result.points[side],total:totals[side]};
    if(seven){
      const hand=board.visibleHands[side];
      // Respect any face-down card in an older or incomplete snapshot.
      if(hand.includes(null))return {...row,cards:hand.map(id=>({id,units:null})),value:null};
      const value=halfValue(hand);
      const cards=hand.map(id=>({id,units:id===9?value-halfValue(hand.filter(c=>c!==9)):halfValue([id])}));
      return {...row,cards,value,bank:side===board.dealer,bust:value>15};
    }

    // Keep integers in the game's original units (thirds in Tressette).
    // Each suit is a short stack. The best card is fully exposed at its foot.
    const values=scopa?primiera:kind==='briscola'?brPoints:trThirds;
    const piles=[0,1,2,3].map(suit=>{
      const cards=board.taken[side].filter(id=>suitItalian(id)===suit)
        .map(id=>({id,units:values[rankItalian(id)]}))
        .sort((a,b)=>a.units-b.units||a.id-b.id);
      const units=scopa?(cards.at(-1)?.units??0):cards.reduce((sum,c)=>sum+c.units,0);
      return {suit,cards,units};
    });
    const last=kind==='tressette'&&board.last?.player%2===side;
    if(!scopa)return {...row,piles,last};
    const stats=result.stats[side],opponent=result.stats[1-side];
    const awards=scopaCategories.map(key=>({key,count:stats[key],award:Number(stats[key]>opponent[key])}));
    awards.push({key:'sweep',count:board.sweeps[side],award:board.sweeps[side]});
    return {...row,piles,awards,complete:stats.complete};
  });
}
// Four seats have three independent comparisons against the same bank.
// Use one virtual point per challenger, and settle each transfer once.
// A bust is final before the bank plays, even if it then makes a royal.
function settleBank(s){
  const bank=s.dealer,hands=s.hands,totals=hands.map(halfValue);
  const points=[0,0,0,0],royals=hands.map((hand,i)=>hand.length===2&&totals[i]===15);
  let nextDealer=bank;
  for(let d=1;d<4;d++){
    const i=(bank+d)%4;
    if(totals[i]>15)points[i]=-1;
    else if(totals[bank]>15||totals[i]>totals[bank]){
      points[i]=royals[i]?2:1;
      if(royals[i]&&nextDealer===bank)nextDealer=i;
    }else points[i]=royals[bank]?-2:-1;
    points[bank]-=points[i];
  }
  const winners=[0,1,2,3].filter(i=>points[i]>0);
  s.result={points,winners,royals,nextDealer};
}
function seven(s,p,type){
  if(type!=='hit' && type!=='stand')return false;
  if(type==='hit'){
    if(!s.stock.length || halfValue(s.hands[p])>=15)return false;
    s.hands[p].push(s.stock.pop());
  }
  const total=halfValue(s.hands[p]);
  if(type==='hit'&&total<15)return true;
  if(s.hands.length===4){
    s.stands[p]=total<=15;
    if(p===s.dealer)settleBank(s);
    else{
      s.turn=(p+1)%4;
      if(s.turn===s.dealer && !s.stands.some(Boolean))settleBank(s);
    }
  }else if(total>15)finishSeven(s,1-p);
  else if(p===s.dealer)finishSeven(s,total>=halfValue(s.hands[1-p])?p:1-p);
  else {s.stood=true;s.turn=s.dealer;}
  return true;
}
export function italianAction(s,action) {
  if(s.result)return false;
  const p=s.turn;
  if(s.kind==='sette')return seven(s,p,action.type);
  if(action.type!=='card' || !s.hands[p].includes(action.card))return false;
  return fishing(s.kind)?playScopa(s,p,action.card,action.take):playTrick(s,p,action.card);
}
function sevenCards(s,p){
  // Heads-up retains Lunaria's original reveal to the dealer on stand.
  // At four seats the bank must decide without private hole cards.
  const headsUp=s.hands.length===2;
  const visibleHands=s.hands.map((cards,i)=>{
    const publicHand=headsUp ? p===s.dealer&&s.stood :
      (i===s.dealer?s.turn===i:halfValue(cards)>=15);
    const reveal=i===p||s.result||publicHand;
    return cards.map((c,k)=>reveal||k>0?c:null);
  });
  return {visibleHands,bust:s.hands.map(h=>halfValue(h)>15),
    stands:s.stands?.slice()??s.hands.map((_,i)=>s.stood&&i!==s.dealer)};
}
export function italianView(s,p){
  const counts=s.hands.map(h=>h.length),size=counts.length,next=(p+1)%size;
  const seven=s.kind==='sette'?sevenCards(s,p):null;
  const tableSeats=seven||fishing(s.kind)?[]:s.table.map((_,i)=>(s.turn+size-s.table.length+i)%size);
  return {kind:s.kind,hand:s.hands[p].slice(),team:p%2,counts,otherCount:counts[next],
    other:seven?seven.visibleHands[next]:[],...seven,
    stockCount:s.stock.length,trump:s.trump,trumpOwner:s.trumpOwner??null,voids:s.voids?.slice(),
    table:s.table.slice(),tableSeats,last:s.last,dealer:s.dealer,
    // Captures were played face up. These are the only past cards an
    // opponent may count, including on resuming a saved match.
    taken:s.taken.map(cards=>cards.slice()),sweeps:s.sweeps.slice(),captured:s.taken.map(pile=>pile.length)};
}
function unseenItalian(v){
  const shown=new Set([...v.hand,...v.table,...(v.taken||[]).flat()]);
  if(v.trump!=null&&v.stockCount)shown.add(v.trump);
  for(const hand of v.visibleHands||[])for(const c of hand)if(c!=null)shown.add(c);
  return Array.from({length:40},(_,i)=>i).filter(x=>!shown.has(x));
}
// Compare standing and drawing one more card, without seeing the dealer's
// hole card. Enumerate faces by value, removing each one before continuing.
// Dealer ties and the two-card bonus are the same as in finishSeven.
function sevenChoice(v){
  const pool=unseenItalian(v);
  const values=[0,1,2,3,4,5,6,7,9]; // one representative for each point value and the matta
  const counts=values.map(()=>0);
  for(const x of pool)counts[x===9?8:Math.min(7,rankItalian(x)-1)]++;
  function average(cardsLeft,fn){
    let total=0;
    for(let i=0;i<counts.length;i++)if(counts[i]){
      const weight=counts[i]--;
      total+=weight*fn(values[i]);
      counts[i]++;
    }
    return total/cardsLeft;
  }
  function reward(cards,left){
    const target=halfValue(cards);
    if(target>15)return -1;
    const cache=new Map();
    function dealer(hand){
      const total=halfValue(hand);
      if(total>15)return target===15&&cards.length===2?2:1;
      if(total>=target)return total===15&&hand.length===2?-2:-1;
      const key=counts.join(',');
      if(!cache.has(key))cache.set(key,average(left-hand.length,x=>dealer([...hand,x])));
      return cache.get(key);
    }
    return dealer([]);
  }
  const stand=reward(v.hand,pool.length);
  const draw=average(pool.length,x=>reward([...v.hand,x],pool.length-1));
  return draw>stand?'hit':'stand';
}
// Keep each unexposed first card unknown. A player who has stood cannot
// already be bust or have 7½. Stronger standing hands are more likely.
function bankChoice(v,level){
  const total=halfValue(v.hand);
  const contenders=v.visibleHands.filter((_,seat)=>seat!==v.dealer&&!v.bust[seat]);
  if(!contenders.length||total>=15)return 'stand';
  if(contenders.every(h=>h[0]!=null))return 'hit'; // all have shown 7½
  if(level<2)return total>=(level===0?9:11)?'stand':'hit';
  const pool=unseenItalian(v);
  const targets=contenders.map(h=>{
    if(h[0]!=null)return {scores:[[15,1]],royal:h.length===2};
    const candidates=pool.map(c=>halfValue([c,...h.slice(1)])).filter(n=>n<15);
    const weights=candidates.map(n=>n>=10?1:n>=8?.4:.1);
    const sum=weights.reduce((a,b)=>a+b,0);
    return {scores:candidates.map((n,i)=>[n,weights[i]/sum])};
  });
  const utility=hand=>{
    const n=halfValue(hand),win=n===15&&hand.length===2?2:1;
    let value=0;
    for(const {scores,royal} of targets)for(const [target,weight] of scores)
      value+=weight*(n<=15&&n>=target?win:royal?-2:-1);
    return value;
  };
  // Look one card ahead and use the combined exposure to all three seats.
  // Never stand on a certain loss while still able to draw.
  const stand=utility(v.hand);
  const hit=pool.reduce((a,c)=>a+utility([...v.hand,c]),0)/pool.length;
  return hit>stand+1e-8?'hit':'stand';
}
function scopaRisk(v,card,take,unseen){
  const left=take.length?v.table.filter(x=>!take.includes(x)):[...v.table,card];
  const count=v.otherCount||(v.stockCount?3:0);
  if(!left.length||!count)return 0;
  const sum=left.reduce((n,x)=>n+rankItalian(x),0);
  let risk=0;
  if(sum<=10){
    const hits=unseen.filter(x=>rankItalian(x)===sum).length;
    let miss=1;
    for(let i=0;i<Math.min(count,unseen.length);i++)
      miss*=Math.max(0,unseen.length-i-hits)/(unseen.length-i);
    risk+=12*(1-miss);
  }
  if(left.includes(6)&&unseen.some(x=>rankItalian(x)===7))risk+=3;
  return risk;
}
// Once each remaining player has at most one card, consider every possible
// order of unseen cards. Partners optimise the same team differential.
// No peeking at the actual assignment of those cards.
function fishingEnd(v,p,unseen){
  const team=p%2;
  function value(table,taken,sweeps,last,seat,remaining){
    if(!remaining.length){
      if(table.length)taken=taken.map((pile,i)=>i===last?[...pile,...table]:pile);
      const points=scopaScores(taken,sweeps).points;
      return points[team]-points[1-team];
    }
    let sum=0;
    for(const card of remaining){
      const options=scopaCaptures(table,card);
      const rest=remaining.filter(c=>c!==card),ally=seat%2===team;
      let best=ally?-Infinity:Infinity;
      for(const take of options.length?options:[[]]){
        const next=scorePlay(table,taken,sweeps,last,seat,card,take,rest);
        best=ally?Math.max(best,next):Math.min(best,next);
      }
      sum+=best;
    }
    return sum/remaining.length;
  }
  function scorePlay(table,taken,sweeps,last,seat,card,take,rest){
    if(take.length){
      last=seat%2;
      table=table.filter(c=>!take.includes(c));
      taken=taken.map((pile,i)=>i===last?[...pile,card,...take]:pile);
      if(!table.length&&rest.length)sweeps=sweeps.map((n,i)=>n+Number(i===last));
    }else table=[...table,card];
    return value(table,taken,sweeps,last,seat+1,rest);
  }
  const card=v.hand[0],options=scopaCaptures(v.table,card);
  let high=-Infinity,take=[];
  for(const set of options){
    const score=scorePlay(v.table,v.taken,v.sweeps,null,p,card,set,unseen);
    if(score>high){take=set;high=score;}
  }
  return {type:'card',card,take};
}
// When the stock is empty, the unseen cards are exactly the other hand.
// Solve only the last three tricks (even on low-end phones).
function finalTricks(v,other){
  const points=v.kind==='briscola'?brPoints:trThirds;
  function best(mine,theirs,lead,us){
    const hand=us?mine:theirs;
    const legal=trickChoices(v.kind,hand,lead);
    let value=us?-Infinity:Infinity,card;
    for(const c of legal){
      const left=hand.filter(x=>x!==c);
      const a=us?left:mine,b=us?theirs:left;
      let score;
      if(lead==null)score=best(a,b,c,!us).value;
      else{
        const win=beats(v.kind,lead,c,v.trump)===us;
        score=(win?1:-1)*(points[rankItalian(lead)]+points[rankItalian(c)]+
          (v.kind==='tressette'&&!a.length?3:0));
        if(a.length)score+=best(a,b,null,win).value;
      }
      if(us?score>value:score<value){value=score;card=c}
    }
    return {value,card};
  }
  return best(v.hand,other,v.table[0],true).card;
}
// Two tricks left and no stock: at most six unseen cards, 90 possible
// allocations. Evaluate all allocations consistent with public information.
// At no point does the bot need to know who actually has a hidden card.
function teamEndgame(v,p,choices,unseen){
  const values=v.kind==='briscola'?brPoints:trThirds;
  const hands=[[],[],[],[]],scores=choices.map(()=>0);
  let allocations=0;
  function play(seat,table,card){
    const cards=[...table,card];
    if(cards.length<4)return solve((seat+1)%4,cards);
    const winner=(seat+1+winningIndex(v.kind,cards,v.trump))%4;
    const final=!hands[winner].length;
    const score=cards.reduce((sum,c)=>sum+values[rankItalian(c)],final&&v.kind==='tressette'?3:0);
    return (winner%2===p%2?score:-score)+(final?0:solve(winner,[]));
  }
  function solve(seat,table){
    const mine=seat%2===p%2,hand=hands[seat];
    let best=mine?-Infinity:Infinity;
    for(const c of trickChoices(v.kind,hand,table[0])){
      hands[seat]=hand.filter(x=>x!==c);
      const value=play(seat,table,c);
      hands[seat]=hand;
      best=mine?Math.max(best,value):Math.min(best,value);
    }
    return best;
  }
  function place(index){
    if(index===unseen.length){
      allocations++;
      for(let i=0;i<choices.length;i++){
        hands[p]=v.hand.filter(x=>x!==choices[i]);
        scores[i]+=play(p,v.table,choices[i]);
      }
      return;
    }
    const card=unseen[index];
    for(let i=0;i<4;i++){
      if(i===p||hands[i].length>=v.counts[i])continue;
      if(card===v.trump&&v.trumpOwner!=null&&v.trumpOwner!==i)continue;
      if(v.voids?.[i]&(1<<suitItalian(card)))continue;
      hands[i].push(card);
      place(index+1);
      hands[i].pop();
    }
  }
  place(0);
  return allocations?choices[scores.indexOf(Math.max(...scores))]:null;
}
// Four-player trick play. Public void suits in Tressette and the last
// face-up Briscola draw constrain which later seats could overtake a trick.
function partnerPlay(v,p,level,choices,unseen){
  const br=v.kind==='briscola',values=br?brPoints:trThirds,powers=br?brStrength:trStrength;
  const table=v.table,trump=v.trump,last=table.length===3;
  const points=c=>values[rankItalian(c)],strength=c=>powers[rankItalian(c)];
  const isTrump=c=>br&&suitItalian(c)===suitItalian(trump);
  const top=winningIndex(v.kind,table,trump),front=table[top];
  const partner=table.length-top===2;
  const wins=c=>front==null||beats(v.kind,front,c,trump);
  if(!level)return partner?choices[0]:choices.find(wins)??choices[0];
  const pot=table.reduce((a,c)=>a+points(c),0);
  let best=choices[0],high=-Infinity;
  for(const c of choices){
    const takes=wins(c),ours=partner||takes,leader=takes?c:front;
    // A high trump held back can decide a much larger pot once the stock runs out.
    const trumpCost=level===2?7+1.5*strength(c):1.7+.25*strength(c);
    const cost=isTrump(c)?trumpCost:!br&&level===2?Math.max(0,strength(c)-6)*.65:strength(c)*.065;
    let secure=last?1:.6;
    if(level===2&&!last){
      // Count unseen winners that can be held by the opponents yet to act.
      // The next seat is always an opponent, and the third one is too.
      secure=1;
      for(let d=1;d<4-table.length;d+=2){
        const seat=(p+d)%4;
        if(!br&&(v.voids?.[seat]&(1<<suitItalian(leader))))continue;
        if(v.trumpOwner===seat&&unseen.includes(trump)&&beats(v.kind,leader,trump,trump)){
          secure=0;break;
        }
        const higher=unseen.filter(x=>x!==trump&&beats(v.kind,leader,x,trump)).length;
        let miss=1;
        for(let i=0;i<v.counts[seat]&&i<unseen.length;i++)
          miss*=Math.max(0,unseen.length-higher-i)/(unseen.length-i);
        secure*=miss;
      }
    }
    // Save controls for a useful pot, feed points to a secure partner,
    // and avoid spending a trump to overtake an already won trick.
    let utility=(ours?secure*(2*pot+(br?1.7:1)):0)+points(c)*(ours?2*secure-1:-1)-cost;
    if(partner&&takes)utility-=isTrump(c)?3:.06;
    if(!table.length){
      if(br){
        utility=-(1-secure)*points(c)-cost;
        if(isTrump(c)&&!v.stockCount)utility+=secure*(points(c)+.5);
        if(level===2&&v.stockCount===4&&points(trump)>=10)utility-=strength(c)*.3;
      }else{
        utility=secure*(2+points(c))-(1-secure)*points(c)-cost;
        if(level===2&&secure===1)utility+=2;
      }
    }
    if(utility>high){high=utility;best=c;}
  }
  return best;
}
export function italianBot(v,p,level=1) {
  if(v.kind==='sette'){
    const points=halfValue(v.hand);
    if(p===v.dealer&&v.counts?.length===4)return {type:bankChoice(v,level)};
    if(p!==v.dealer&&level===2&&points<15)return {type:sevenChoice(v)};
    const target=p===v.dealer?halfValue(v.other):(level===0?9:11);
    return {type:points>=target || points===15?'stand':'hit'};
  }
  const unseen=level===2?unseenItalian(v):[];
  if(fishing(v.kind)){
    if(level===2&&!v.stockCount&&v.hand.length===1&&unseen.length<=3)return fishingEnd(v,p,unseen);
    let best=null,high=-Infinity;
    for(const card of v.hand){
      const options=scopaCaptures(v.table,card);
      for(const take of options.length?options:[[]]){
        const won=[card,...take];
        const score=level===0?take.length*3+Number(take.length>0&&take.length===v.table.length)*5:
          take.length?5+take.length+(take.length===v.table.length?12:0)+
          won.reduce((n,c)=>n+(c===6?8:0)+(suitItalian(c)===0?1:0)+primiera[rankItalian(c)]/24,0):
          -(card===6?10:0)-primiera[rankItalian(card)]/24;
        let utility=score;
        if(level===2){
          utility-=scopaRisk(v,card,take,unseen);
          if(take.length)for(const x of won){
            const owned=v.taken?.[p%2]?.filter(c=>suitItalian(c)===suitItalian(x))||[];
            const prime=Math.max(0,...owned.map(c=>primiera[rankItalian(c)]));
            utility+=Math.max(0,primiera[rankItalian(x)]-prime)/5;
          }
        }
        if(utility>high){high=utility;best={type:'card',card,take};}
      }
    }
    return best;
  }
  const lead=v.table[0],choices=trickChoices(v.kind,v.hand,lead);
  if(v.counts?.length===4){
    if(choices.length===1)return {type:'card',card:choices[0]};
    const end=level===2&&!v.stockCount&&v.hand.length===2&&unseen.length<=6;
    const solved=end?teamEndgame(v,p,choices,unseen):null;
    return {type:'card',card:solved??partnerPlay(v,p,level,choices,unseen)};
  }
  if(level===0)return {type:'card',card:choices.find(x=>lead!=null&&beats(v.kind,lead,x,v.trump))??choices[0]};
  if(level===2&&!v.stockCount&&v.hand.length<=3&&unseen.length===v.otherCount)
    return {type:'card',card:finalTricks(v,unseen)};
  const weights=v.kind==='briscola'?brPoints:trThirds;
  function cost(c){return weights[rankItalian(c)]+(v.kind==='briscola'&&suitItalian(c)===suitItalian(v.trump)?4:0)+rankItalian(c)*.012;}
  const winners=lead==null?[]:choices.filter(c=>beats(v.kind,lead,c,v.trump));
  if(level===2&&lead==null){
    const strength=v.kind==='briscola'?brStrength:trStrength;
    const order=c=>{
      const same=unseen.filter(x=>suitItalian(x)===suitItalian(c));
      const higher=same.filter(x=>strength[rankItalian(x)]>strength[rankItalian(c)]).length;
      // In Tressette, lead an established winner. In Briscola protect
      // valuable leads while the other seat can still trump.
      if(v.kind==='tressette'&&!higher)return -20-weights[rankItalian(c)];
      return cost(c)+higher*.27+(v.kind==='briscola'&&v.stockCount===2&&
        brPoints[rankItalian(v.trump)]>=10?strength[rankItalian(c)]*.7:0);
    };
    return {type:'card',card:choices.reduce((a,b)=>order(b)<order(a)?b:a)};
  }
  if(level===2&&v.kind==='briscola'&&lead!=null&&v.stockCount>2&&
     brPoints[rankItalian(lead)]===0&&suitItalian(lead)!==suitItalian(v.trump)&&
     winners.every(x=>suitItalian(x)===suitItalian(v.trump))){
    const spare=choices.find(x=>suitItalian(x)!==suitItalian(v.trump)&&!brPoints[rankItalian(x)]);
    if(spare!=null)return {type:'card',card:spare};
  }
  const options=winners.length?winners:choices;
  return {type:'card',card:options.reduce((a,c)=>cost(c)<cost(a)?c:a)};
}

