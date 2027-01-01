// Tournament Italian draw poker. A round uses a single physical short deck.
// Suit numbers match card-faces.mjs: clubs, diamonds, hearts, spades.
import {randomIndex,shuffleInPlace} from './deck.mjs';

const rank=c=>c%13===0?14:c%13+1;
const suit=c=>[2,3,4,1][Math.floor(c/13)];
const desc=(a,b)=>b-a;
const sort=(a,b)=>rank(b)-rank(a)||suit(b)-suit(a);
const sum=list=>list.reduce((a,b)=>a+b,0);
const indices=s=>s.players.map((_,i)=>i);
const active=(s,i)=>s.hands[i].length>0&&!s.folded[i];
const alive=s=>indices(s).filter(i=>active(s,i));
const inMoney=s=>alive(s).filter(i=>s.stacks[i]>0);
const cycle=(s,after)=>indices(s).map(i=>(i+after+1)%s.players.length);
const totalPot=s=>sum(s.paid)+s.carry;
const minRank=players=>11-players;
export function italianDeck(players){
  if(!Number.isInteger(players)||players<2||players>6)throw Error('minSeats');
  const low=minRank(players),cards=[];
  for(let id=0;id<52;id++)if(rank(id)>=low)cards.push(id);
  return shuffleInPlace(cards);
}
const fail=()=>{throw Error('invalid')};

function groups(cards){
  const map=new Map();
  for(const card of cards){
    const r=rank(card);
    if(!map.has(r))map.set(r,[]);
    map.get(r).push(card);
  }
  return [...map.values()].sort((a,b)=>b.length-a.length||sort(a[0],b[0]));
}

// Category order is Italian: a flush beats a full house. All rank values
// precede kicker suits except in flushes, where suit takes precedence.
export function italianRank(cards,low){
  if(cards.length!==5)return null;
  const byRank=groups(cards),ranks=byRank.map(g=>rank(g[0]));
  const [a,b]=byRank.map(g=>g.length),flush=cards.every(c=>suit(c)===suit(cards[0]));
  const wheel=ranks.length===5&&ranks[0]===14&&ranks[1]===low+3&&ranks[4]===low;
  const straight=ranks.length===5&&(wheel||ranks[0]-ranks[4]===4);
  const category=straight&&flush?8:a===4?7:flush?6:a===3&&b===2?5:straight?4:
    a===3?3:a===2&&b===2?2:a===2?1:0;
  if(straight){
    const top=wheel?1:0;
    return [category,ranks[top],suit(byRank[top][0])];
  }
  if(flush)return [category,suit(cards[0]),...ranks];
  return [category,...ranks,...byRank.filter(g=>g.length===1).map(g=>suit(g[0]))];
}
const minimumSpades=(a,low)=>a[0]===8&&a[1]===low+3&&a[2]===1;
const maximumHearts=a=>a[0]===8&&a[1]===14&&a[2]===4;
export function italianCompare(a,b,low){
  // The exception at this table is specifically the minimum in spades
  // against the maximum in hearts. Other straight flushes rank by high card.
  if(minimumSpades(a,low)&&maximumHearts(b))return 1;
  if(minimumSpades(b,low)&&maximumHearts(a))return -1;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
  return 0;
}
function drawRun(cards,low){
  for(let start=low;start<=10;start++){
    const run=cards.filter(c=>rank(c)>=start&&rank(c)<start+4);
    if(run.length===4&&new Set(run.map(rank)).size===4)return run;
  }
  return [];
}
export function italianCanOpen(cards,low,minimum){
  const score=italianRank(cards,low);
  if(!score)return false;
  if(score[0]>1||score[0]===1&&score[1]>=minimum)return true;
  return cards.some(c=>drawRun(cards.filter(other=>suit(c)===suit(other)),low).length===4);
}

export function italianPokerStart(ids,previous=null){
  if(ids.length<2||ids.length>6||new Set(ids).size!==ids.length)throw Error('minSeats');
  if(previous&&(!previous.result||previous.matchDone))fail();
  const stacks=ids.map(id=>previous?previous.stacks[previous.players.indexOf(id)]:500);
  if(stacks.some(n=>!Number.isInteger(n)||n<0))fail();
  const number=previous?previous.number+1:1;
  const playing=stacks.filter(n=>n>0).length;
  if(playing<2)throw Error('minSeats');
  const low=minRank(playing),ante=Math.min(500,10*2**Math.floor((number-1)/8));
  const deck=italianDeck(playing);
  const s={players:[...ids],number,low,ante,stacks,deck,discard:[],
    minimum:previous?.result.unopened?Math.min(13,previous.minimum+1):11,
    carry:previous?.result.unopened?totalPot(previous):0,
    phase:'first',dealer:0,turn:null,opener:null,aggressor:null,price:0,raises:0,
    hands:ids.map(()=>[]),folded:ids.map(()=>false),pending:[],paid:ids.map(()=>0),
    bets:ids.map(()=>0),exchanges:ids.map(()=>null),changed:ids.map(()=>null),
    result:null,matchDone:false};
  s.dealer=previous?cycle(s,ids.indexOf(previous.players[previous.dealer])).find(i=>stacks[i]>0):randomIndex(ids.length);
  const order=cycle(s,s.dealer).filter(i=>stacks[i]>0);
  for(let k=0;k<5;k++)for(const i of order)s.hands[i].push(deck.pop());
  for(const i of order){
    s.hands[i].sort(sort);
    const value=Math.min(stacks[i],ante);
    s.paid[i]=value;stacks[i]-=value;
  }
  s.pending=order.filter(i=>stacks[i]>0);
  if(s.pending.length<2)beginDraw(s);
  s.turn=s.pending[0]??null;
  return s;
}

function beginDraw(s){
  s.phase='draw';
  s.pending=cycle(s,s.dealer).filter(i=>active(s,i));
  s.bets.fill(0);s.price=0;s.raises=0;
}

function exchange(s){
  // Resolve together after the final declaration. A fourth card is dealt
  // only after every other draw. Recycled cards cannot return to their owner.
  const order=cycle(s,s.dealer).filter(i=>active(s,i));
  const muck=[],slots=[];
  for(const i of order){
    const drop=s.exchanges[i];
    for(const card of drop)muck.push({card,owner:i});
    for(let n=0;n<Math.min(3,drop.length);n++)slots.push(i);
  }
  for(const i of order)if(s.exchanges[i].length===4)slots.push(i);
  // All discards are already committed. Keep the deal order and exhaust
  // the fresh deck first. Condition the entire recycled assignment on
  // nobody getting their own card back. A greedy draw would bias later seats.
  const recycle=slots.slice(s.deck.length);
  if(recycle.length){
    // A legal round always starts the exchange with >=10 undealt cards
    // and <=4 discards per seat. Closed or damaged saves must fail safely.
    if(recycle.some(i=>muck.filter(c=>c.owner!==i).length<recycle.filter(j=>j===i).length))fail();
    do{shuffleInPlace(muck)}while(recycle.some((i,k)=>muck[k].owner===i));
  }
  for(const i of order)s.hands[i]=s.hands[i].filter(c=>!s.exchanges[i].includes(c));
  let used=0;
  for(const i of slots)s.hands[i].push(s.deck.length?s.deck.pop():muck[used++].card);
  for(const i of order)s.hands[i].sort(sort);
  s.discard=muck.slice(used).map(d=>d.card);
  s.exchanges.fill(null);
  s.phase='last';
  const after=s.aggressor==null?s.dealer:s.aggressor-1;
  s.pending=cycle(s,after).filter(i=>active(s,i)&&s.stacks[i]>0);
  if(s.pending.length<2)settle(s);
}

function potWinners(s,eligible,scores){
  const best=seats=>seats.reduce((a,b)=>italianCompare(scores[a],scores[b],s.low)>0?a:b);
  const minimum=eligible.find(i=>minimumSpades(scores[i],s.low));
  const maximum=eligible.find(i=>maximumHearts(scores[i]));
  if(minimum===undefined||maximum===undefined)return [best(eligible)];
  const others=eligible.filter(i=>i!==minimum&&i!==maximum&&scores[i][0]===8);
  if(!others.length)return [minimum];
  // Each beats one of the other two. Resolve the cycle as a three-way split
  // for this pot alone. Odd chips go clockwise from the dealer's left.
  const tied=[minimum,maximum,best(others)];
  return cycle(s,s.dealer).filter(i=>tied.includes(i));
}

function settle(s){
  const contestants=alive(s),show=contestants.length>1;
  const scores=s.hands.map(hand=>italianRank(hand,s.low));
  const wins=s.players.map(()=>0),tiers=[...new Set(s.paid)].filter(Boolean).sort((a,b)=>a-b);
  let prev=0;
  for(const tier of tiers){
    const eligible=contestants.filter(i=>s.paid[i]>=tier);
    const contributors=indices(s).filter(i=>s.paid[i]>=tier);
    const amount=(tier-prev)*contributors.length+(prev?0:s.carry);
    const winners=potWinners(s,eligible.length?eligible:contestants,scores);
    const share=Math.floor(amount/winners.length),extra=amount%winners.length;
    for(const [j,i] of winners.entries())wins[i]+=share+(j<extra?1:0);
    prev=tier;
  }
  for(const [i,n] of wins.entries())s.stacks[i]+=n;
  s.result={show,wins,unopened:false};
  s.matchDone=s.stacks.filter(n=>n>0).length===1;
  s.pending=[];s.phase='result';
}
function actions(s){
  if(s.result)return {};
  const i=s.turn;
  if(s.phase==='draw')return {draw:true};
  const due=s.price-s.bets[i],a=due?{call:Math.min(due,s.stacks[i]),fold:true}:{check:true};
  const step=s.ante*(s.phase==='first'?2:4);
  const opponent=inMoney(s).some(j=>j!==i&&s.stacks[j]+s.bets[j]>s.price);
  const canOpen=s.phase!=='first'||s.price>0||italianCanOpen(s.hands[i],s.low,s.minimum);
  if(canOpen&&opponent&&s.raises<4&&s.stacks[i]>due){
    a.raise=Math.min(s.price+step,s.stacks[i]+s.bets[i]);
  }
  return a;
}
export function italianPokerMove(s,id,m){
  if(!m||s.result||s.players[s.turn]!==id||!id)fail();
  const a=actions(s),i=s.turn;
  if(!Object.hasOwn(a,m.type)||typeof m.type!=='string')fail();
  if(m.type==='draw'){
    const cards=m.cards;
    if(!Array.isArray(cards)||cards.length>4||new Set(cards).size!==cards.length||
       cards.some(c=>!s.hands[i].includes(c)))fail();
    s.exchanges[i]=[...cards];s.changed[i]=cards.length;
  }
  s.pending.shift();
  if(m.type==='fold')s.folded[i]=true;
  if(m.type==='call'||m.type==='raise'){
    const debit=m.type==='call'?a.call:a.raise-s.bets[i];
    s.paid[i]+=debit;s.stacks[i]-=debit;s.bets[i]+=debit;
    if(m.type==='raise'){
      if(s.opener==null)s.opener=i;
      s.aggressor=i;s.price=a.raise;s.raises++;
      s.pending=cycle(s,i).filter(j=>j!==i&&active(s,j)&&s.stacks[j]>0&&s.bets[j]<s.price);
    }
  }
  if(alive(s).length===1)settle(s);
  else if(!s.pending.length){
    if(s.phase==='draw')exchange(s);
    else if(s.phase==='last')settle(s);
    else if(s.price>0||alive(s).some(j=>!s.stacks[j]))beginDraw(s);
    else{
      s.result={unopened:true,show:false,wins:s.players.map(()=>0)};
      s.phase='result';
    }
  }
  s.turn=s.pending[0]??null;
  return s;
}
export function italianPokerView(s,id){
  const me=s.players.indexOf(id);
  if(me<0)throw Error('wrong-seat');
  const players=s.players.map((pid,i)=>{
    const visible=i===me||!!s.result?.show&&active(s,i);
    return {id:pid,stack:s.stacks[i],paid:s.paid[i],bet:s.bets[i],folded:s.folded[i],
      out:!s.hands[i].length,changed:s.changed[i],cards:visible?s.hands[i].slice():[],
      score:visible?italianRank(s.hands[i],s.low)?.[0]??null:null};
  });
  return {players,me,turn:s.players[s.turn]??null,number:s.number,phase:s.phase,
    dealer:s.dealer,opener:s.opener,minimum:s.minimum,low:s.low,ante:s.ante,price:s.price,
    pot:totalPot(s),carry:s.carry,matchDone:s.matchDone,
    result:s.result?{...s.result,wins:[...s.result.wins]}:null,
    actions:s.turn===me?actions(s):{},selected:s.exchanges[me]?.slice()||[]};
}

function discardPlan(cards,low){
  const [category]=italianRank(cards,low);
  if(category>=4)return [];
  const sorted=groups(cards);
  const loose=sorted.filter(g=>g.length===1).flat();
  if(category===2||category===3)return loose;
  const flush=cards.map(c=>cards.filter(v=>suit(v)===suit(c))).find(g=>g.length===4);
  const run=drawRun(cards,low);
  if(flush&&(!category||drawRun(flush,low).length===4))return cards.filter(c=>!flush.includes(c));
  if(category===1)return loose;
  if(run.length===4)return cards.filter(c=>!run.includes(c));
  return cards.slice(1);
}

// Sample a plausible showdown from public information alone. Opponents who
// opened must have qualified, and a stand-pat hand warrants more caution.
function equity(v,mine,others,level){
  const unseen=Array.from({length:52},(_,i)=>i).filter(c=>rank(c)>=v.low&&!mine.cards.includes(c));
  const own=italianRank(mine.cards,v.low);
  const post=v.phase==='last';
  const drop=post?[]:discardPlan(mine.cards,v.low);
  const samples=[32,88,168][level];
  let wins=0;
  for(let trial=0;trial<samples;trial++){
    const pool=unseen.slice();
    const draw=()=>{const i=randomIndex(pool.length),c=pool[i];pool[i]=pool.at(-1);pool.pop();return c};
    const hero=drop.length?italianRank(mine.cards.map(c=>drop.includes(c)?draw():c),v.low):own;
    let ahead=true;
    for(const other of others){
      let hand,plan;
      for(let attempt=0;attempt<7;attempt++){
        hand=[draw(),draw(),draw(),draw(),draw()].sort(sort);
        plan=discardPlan(hand,v.low);
        const qualified=other!==v.players[v.opener]||italianCanOpen(hand,v.low,v.minimum);
        if(attempt===6||level===0||qualified&&(level<2||!post||plan.length===other.changed))break;
        pool.push(...hand);
      }
      const improved=hand.map(c=>plan.includes(c)?draw():c);
      if(italianCompare(hero,italianRank(improved,v.low),v.low)<0){ahead=false;break}
      pool.push(...hand,...improved.filter(c=>!hand.includes(c)));
    }
    if(ahead)wins++;
  }
  return wins/samples;
}
export function italianPokerBot(v,level=2){
  const a=v.actions,mine=v.players[v.me],others=v.players.filter(p=>p!==mine&&!p.out&&!p.folded);
  if(a.draw)return {type:'draw',cards:discardPlan(mine.cards,v.low)};
  if(!a.raise&&!a.call)return {type:'check'};
  const chance=equity(v,mine,others,level),post=v.phase==='last';
  const standPat=level>0&&others.some(p=>p.changed===0);
  const premium=mine.score>=5;
  const headsUp=others.length===1;
  const value=chance>(a.call ? .73 : post ? .62 : .87/(others.length+1));
  const steal=level===2&&headsUp&&post&&!standPat&&!v.price&&mine.score<2&&mine.changed<=1&&
    others[0].changed>=2&&v.pot>v.ante*4&&randomIndex(10)===0;
  if(a.raise&&(premium||value&&(level>0||chance>.75)||steal))return {type:'raise'};
  if(a.call){
    const potOdds=a.call/(v.pot+a.call);
    const caution=level===0 ? .045 : (post&&standPat ? .10 : .025)+(v.price>v.ante*4 ? .045 : 0);
    return {type:premium||chance>=potOdds+caution?'call':'fold'};
  }
  return {type:'check'};
}
