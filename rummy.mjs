import {shuffledDeck,randomIndex} from './deck.mjs';

// Each pack has distinct physical IDs. The last four IDs are jokers.
export const rmRank=x=>x>=104?0:x%13+1;
export const rmSuit=x=>Math.floor(x%52/13);
const allowed=['ramino','scala40','machiavelli'];
const wild=x=>x>=104;
const cost=x=>wild(x)?25:rmRank(x)===1?11:Math.min(10,rmRank(x));
const numberOf=c=>c%52;
const assert=ok=>{if(!ok)throw Error('invalid')};
const invalid=()=>{throw Error('invalid')};

// The represented rank of a joker is part of the arrangement: a player
// cannot slide it along a straight when extending a previously laid meld.
export function rmMeld(cards,base=null){
  if(cards.length<3||cards.length>14||new Set(cards).size!==cards.length)return null;
  const natural=cards.filter(x=>!wild(x)),joker=cards.find(wild);
  if(cards.length-natural.length>1)return null;
  const r=rmRank(natural[0]);
  if(cards.length<=4&&natural.every(x=>rmRank(x)===r)&&new Set(natural.map(rmSuit)).size===natural.length){
    const ordered=natural.slice().sort((a,b)=>rmSuit(a)-rmSuit(b));
    if(joker!=null)ordered.push(joker);
    return {cards:ordered,value:cost(natural[0])*cards.length,set:true,as:r};
  }
  if(!natural.every(x=>rmSuit(x)===rmSuit(natural[0]))||new Set(natural.map(rmRank)).size!==natural.length)return null;
  // A full suit may be extended with a single joker at the other ace end.
  // Never allow the duplicate natural ace from the second pack instead.
  if(cards.length===14){
    if(joker==null||(base?.as&&base.as!==1&&base.as!==14))return null;
    const low=base?.as===1||(!base?.as&&cards[0]===joker);
    const sorted=natural.slice().sort((a,b)=>rmRank(a)-rmRank(b));
    if(low)sorted.push(sorted.shift());
    return {cards:low?[joker,...sorted]:[...sorted,joker],value:96,set:false,as:low?1:14};
  }
  const candidates=[];
  for(let first=1;first+cards.length<=15;first++){
    const row=Array.from({length:cards.length},(_,i)=>first+i);
    const arranged=row.map(n=>natural.find(x=>rmRank(x)===(n===14?1:n))??joker);
    if(arranged.includes(undefined)||new Set(arranged).size!==cards.length)continue;
    const as=row[arranged.indexOf(joker)];
    if(base&&base.as&&base.cards.includes(joker)&&as!==base.as)continue;
    const value=row.reduce((p,n)=>p+(n===14?11:Math.min(10,n)),0);
    candidates.push({cards:arranged,value,set:false,as});
  }
  if(base && candidates.length)return candidates[0];
  return candidates.find(g=>g.cards.every((x,i)=>x===cards[i]))||candidates.at(-1)||null;
}

export function rummyStart(kind,ids,previous=null){
  assert(allowed.includes(kind)&&ids.length>=2&&ids.length<=4&&new Set(ids).size===ids.length);
  const mach=kind==='machiavelli',stock=shuffledDeck(1,mach?104:108),hands=ids.map(()=>[]);
  for(let i=0;i<(kind==='ramino'?10:13);i++)for(const h of hands)h.push(stock.pop());
  const turn=previous?(previous.first+1)%ids.length:randomIndex(ids.length);
  return {kind,players:[...ids],turn,first:turn,hands,table:[],stock,pile:mach?[]:[stock.pop()],phase:mach?'play':'draw',
    opened:ids.map(()=>kind!=='scala40'),passes:0,turns:0,stale:0,number:(previous?.number||0)+1,result:null,matchDone:false,last:null};
}
export function rummyView(s,id){
  const you=s.players.indexOf(id);
  assert(you>=0);
  return {kind:s.kind,players:s.players.slice(),turn:s.result?null:s.players[s.turn],you,
    hand:s.hands[you].slice(),counts:s.hands.map(h=>h.length),stock:s.stock.length,top:s.pile.at(-1)??null,
    pile:s.pile.slice(),pileCount:s.pile.length,
    opened:s.opened.slice(),table:s.table.map(g=>g.slice()),phase:s.phase,turns:s.turns,number:s.number,result:s.result,last:s.last};
}

function pinned(old,added){
  const prev=rmMeld(old);
  const joker=old.find(wild);
  if(joker!=null&&!added.includes(joker)&&!prev.set){
    const rank=prev.as===14?1:prev.as;
    if(!added.some(x=>!wild(x)&&rmRank(x)===rank&&!old.includes(x)))return false;
  }
  if(joker!=null&&!added.includes(joker)&&!added.some(x=>!wild(x)&&!old.includes(x)))return false;
  return true;
}
export function rmExtend(old,extras,exchange=false){
  const prev=rmMeld(old);
  if(!prev)return null;
  const candidate=[...old.filter(x=>!exchange||!wild(x)),...extras];
  const next=rmMeld(candidate,prev);
  return next&&pinned(old,next.cards)?next.cards:null;
}
export function rmOpening(v,table){
  const existing=new Set(v.table.flat());
  return table.slice(v.table.length).filter(g=>g.every(x=>!existing.has(x)))
    .reduce((sum,g)=>sum+(rmMeld(g)?.value||0),0);
}

// Until opening in Scala 40, a discard cannot extend an existing meld.
// Keep the turn playable if every card in the hand would attach.
function discardChoices(v,hand,opening){
  if(v.kind!=='scala40'||v.opened[v.you]||opening||!v.table.length)return hand;
  const free=hand.filter(card=>!v.table.some(group=>rmExtend(group,[card])));
  return free.length?free:hand;
}

// A turn is one transaction. In Machiavelli an intermediate table may be
// incomplete in the editor but only a valid final arrangement is sent.
export function rmValidate(v,move){
  const mach=v.kind==='machiavelli',scala=v.kind==='scala40',pick=!!move.take;
  if(move.type!=='commit'||(pick?(mach||v.phase!=='draw'||v.top==null):v.phase!=='play'))return 'brInvalid';
  const table=move.table;
  if(!Array.isArray(table)||table.length>35||table.some(g=>!Array.isArray(g)||g.length<3||g.length>14))return 'brInvalid';
  const hand=pick?[...v.hand,v.top]:v.hand;
  const all=table.flat(),used=new Set(all);
  const prior=v.table.flat(),pool=new Set([...hand,...prior]);
  if(used.size!==all.length||all.some(x=>!pool.has(x)))return 'brInvalid';
  if(prior.some(x=>!used.has(x)))return prior.some(x=>wild(x)&&!used.has(x))?'rmJoker':'brInvalid';
  if(table.some(g=>!rmMeld(g)))return 'brInvalid';
  if(mach)return all.length>prior.length?null:'rmNeed';
  const unopened=scala&&!v.opened[v.you];
  const opening=unopened&&all.length>prior.length;
  if(opening){
    const fresh=table.slice(v.table.length).filter(g=>g.every(x=>hand.includes(x)));
    if(rmOpening(v,table)<40)return 'rmForty';
    if(pick&&!fresh.some(g=>g.includes(v.top)))return 'rmPickup';
  }
  if(scala&&pick&&!used.has(v.top))return 'rmPickup';
  for(let i=0;i<v.table.length;i++){
    const old=v.table[i],now=table[i];
    if(!now||old.some(x=>!wild(x)&&!now.includes(x))||!pinned(old,now))return 'brInvalid';
    const j=old.find(wild);
    if(j!=null&&now.includes(j)&&!rmMeld(old).set&&rmMeld(old).as!==rmMeld(now).as)return 'brInvalid';
  }
  const left=hand.filter(x=>!used.has(x));
  if(!left.includes(move.discard))return 'brKeep';
  if(pick&&move.discard===v.top)return 'brBlocked';
  if(!discardChoices(v,left,opening).includes(move.discard))return 'rmDiscardLocked';
  if(scala&&left.length===1&&(wild(move.discard)||v.turns<v.players.length))return 'rmClosing';
  return null;
}
function finish(s,winner){
  s.result={winner,points:s.hands.map(h=>s.kind==='machiavelli'?h.length:h.reduce((sum,c)=>sum+cost(c),0)),hands:s.hands.map(h=>h.slice())};
  s.phase='end';s.matchDone=true;
}
function rotate(s){
  const mach=s.kind==='machiavelli';
  if(!mach&&!s.stock.length&&s.pile.length>1){
    const top=s.pile.pop(),pool=s.pile;
    s.stock=shuffledDeck(1,pool.length).map(i=>pool[i]);s.pile=[top];
  }
  if(!s.stock.length&&(!mach||s.passes>=s.players.length)||s.stale>=s.players.length*48){
    finish(s,null);return;
  }
  s.turn=(s.turn+1)%s.players.length;s.turns++;s.phase=mach?'play':'draw';
}
export function rummyMove(s,id,m){
  assert(!s.result&&id===s.players[s.turn]&&m&&typeof m==='object');
  const mach=s.kind==='machiavelli',hand=s.hands[s.turn];
  if(m.type==='draw'){
    assert(mach||s.phase==='draw');
    if(s.stock.length)hand.push(s.stock.pop());else if(mach)s.passes++;else invalid();
    s.last={id,type:'draw'};
    if(mach)rotate(s);else s.phase='play';
    return s;
  }
  const why=rmValidate(rummyView(s,id),m);
  if(why)throw Error(why);
  const old=s.table.flat(),used=new Set(m.table.flat());
  if(m.take)hand.push(s.pile.pop());
  const added=hand.filter(x=>used.has(x));
  s.hands[s.turn]=hand.filter(x=>!used.has(x)&&x!==(!mach?m.discard:null));
  s.table=m.table.map(g=>rmMeld(g).cards);
  if(!mach)s.pile.push(m.discard);
  if(added.length)s.opened[s.turn]=true;
  s.last={id,type:'commit',added,discard:mach?null:m.discard};
  s.stale=used.size===old.length?s.stale+1:0;s.passes=0;
  if(!s.hands[s.turn].length)finish(s,id);else rotate(s);
  return s;
}

// Enumerate shape candidates instead of scanning the power set of a long hand.
function candidates(hand){
  const cards=[...new Map(hand.filter(x=>!wild(x)).map(x=>[numberOf(x),x])).values()];
  const joker=hand.find(wild),groups=new Map();
  function add(row){
    const g=rmMeld(row);
    if(g)groups.set(g.cards.slice().sort((a,b)=>a-b).join(','),g);
  }
  for(let n=1;n<=13;n++){
    const set=cards.filter(x=>rmRank(x)===n);
    if(set.length>=3)add(set);
    if(set.length===4)for(const x of set)add(set.filter(y=>y!==x));
    if(joker!=null)for(let i=0;i<set.length;i++)for(let j=i+1;j<set.length;j++)add([set[i],set[j],joker]);
  }
  for(let suit=0;suit<4;suit++){
    const byRank=cards.filter(x=>rmSuit(x)===suit);
    if(byRank.length<2)continue;
    for(let i=1;i<=12;i++){
      const row=[];
      for(let j=i;j<=14&&row.length<13;j++){
        const card=byRank.find(x=>rmRank(x)===(j===14?1:j))??joker;
        if(card==null||row.includes(card))break;
        row.push(card);if(row.length>=3)add(row);
      }
    }
  }
  return [...groups.values()].sort((a,b)=>b.value-a.value||b.cards.length-a.cards.length);
}
function subsets(hand,save,opening,mandatory,level,scala){
  let best=[],value=0,budget=[10,65,240][level];
  // The same layout can be reached in several meld orders. Spend the
  // extra search on different hands, not permutations of the same plays.
  const visited=new Map();
  function scan(left,sets,points,weight){
    if(level===2){
      const key=left.join(',');
      if((visited.get(key)??-1)>=points)return;
      visited.set(key,points);
    }
    if(--budget<0)return;
    const valid=!(scala&&left.length===1&&wild(left[0]))&&(!opening||points>=40)&&(mandatory==null||!left.includes(mandatory));
    if(valid&&weight>value){best=sets;value=weight}
    if(left.length<save+3||level===0&&valid&&sets.length)return;
    for(const g of candidates(left)){
      if(budget<=0)break;
      if(left.length<save+g.cards.length)continue;
      scan(left.filter(x=>!g.cards.includes(x)),[...sets,g.cards],points+g.value,weight+100*g.cards.length+g.value);
    }
  }
  scan(hand,[],0,0);
  return best;
}
function attach(hand,table,save,required){
  let changed=true;
  while(changed&&hand.length>save){
    changed=false;
    const cards=hand.slice().sort((a,b)=>(b===required)-(a===required)||cost(b)-cost(a));
    outer:for(const x of cards)for(let i=0;i<table.length;i++){
      const next=rmExtend(table[i],[x]);
      if(next){table[i]=next;hand.splice(hand.indexOf(x),1);changed=true;break outer}
    }
  }
}
// Borrow an exposed end card, split a long run, or combine a pair of
// table cards with a card in hand, retaining every original card.
function rearrange(hand,table,level){
  const available=[];
  table.forEach((g,i)=>g.forEach(x=>{
    const others=g.filter(y=>y!==x);
    if(rmMeld(others)){available.push({x,i,rest:[rmMeld(others).cards]});return}
    const k=g.indexOf(x),a=g.slice(0,k),b=g.slice(k+1);
    if(level===2&&rmMeld(a)&&rmMeld(b))available.push({x,i,rest:[a,b]});
  }));
  function apply(a,b,row){
    const group=rmMeld(row);if(!group)return false;
    table[a.i]=a.rest[0];table.push(...a.rest.slice(1));
    if(b){table[b.i]=b.rest[0];table.push(...b.rest.slice(1))}
    table.push(group.cards);
    for(const x of row)if(hand.includes(x))hand.splice(hand.indexOf(x),1);
    return true;
  }
  for(const a of available){
    for(let i=1;i<hand.length;i++)for(let j=0;j<i;j++)if(apply(a,null,[a.x,hand[i],hand[j]]))return true;
    if(level===2)for(const b of available)if(a.i<b.i)for(const x of hand)if(apply(a,b,[a.x,b.x,x]))return true;
  }
  return false;
}
function unwanted(x,hand){
  if(wild(x))return -100;
  let score=cost(x);
  for(const y of hand)if(y!==x&&!wild(y)){
    if(rmRank(x)===rmRank(y)&&rmSuit(x)!==rmSuit(y))score-=10;
    if(rmSuit(x)===rmSuit(y)){
      const d=Math.abs(rmRank(x)-rmRank(y));
      if(d===1||d===12)score-=8;
      if(d===2||d===11&&(rmRank(x)===1||rmRank(y)===1))score-=4;
    }
  }
  return score;
}

// Estimate the number of unaccounted-for natural pairs that could combine
// with this discard. Both copies matter. A can be low or high, never K-A-2.
function waysToMeld(x,remaining){
  const rank=rmRank(x),suit=rmSuit(x);
  let ways=0;
  for(let i=0;i<4;i++)if(i!==suit)for(let j=0;j<i;j++)if(j!==suit)
    ways+=remaining[i*13+rank-1]*remaining[j*13+rank-1];
  const count=n=>remaining[suit*13+(n-1)%13];
  for(const r of rank===1?[1,14]:[rank]){
    if(r>=3)ways+=count(r-2)*count(r-1);
    if(r>=2&&r<=13)ways+=count(r-1)*count(r+1);
    if(r<=12)ways+=count(r+1)*count(r+2);
  }
  return ways;
}
function chooseDiscard(v,hand,table,opening,level){
  const options=discardChoices(v,hand,opening);
  if(options.length<=1)return options[0];
  if(level===0){
    // A beginner looks after pairs but misses some partial runs.
    const loss=x=>wild(x)?-100:cost(x)-(hand.some(y=>y!==x&&rmRank(y)===rmRank(x)&&rmSuit(y)!==rmSuit(x))?6:0);
    return options.reduce((a,b)=>loss(a)>=loss(b)?a:b);
  }
  const remaining=Array(52).fill(2);
  const known=new Set([...hand,...table.flat(),...(v.pile??(v.top==null?[]:[v.top]))]);
  for(const x of known)if(!wild(x))remaining[numberOf(x)]--;
  const next=(v.you+1)%v.players.length;
  const close=v.counts?.[next]<=4;
  let best,score=-Infinity;
  for(const x of options){
    let value=unwanted(x,hand);
    if(!wild(x)){
      if(level===2)value-=waysToMeld(x,remaining)*(close ? .35 : .15);
      // Avoid donating an immediate attachment or the exact replacement
      // for an exposed joker. The next player may then reuse it at once.
      if(v.opened[next]&&table.some(g=>rmExtend(g,[x])||
        (g.some(wild)&&rmExtend(g,[x],true))))value-=level===2?(close?48:26):12;
    }
    if(value>score){best=x;score=value}
  }
  return best;
}

export function rummyBot(v,level=2){
  const mach=v.kind==='machiavelli',take=v.phase==='draw';
  if(take&&v.top==null)return {type:'draw'};
  const hand=take?[...v.hand,v.top]:v.hand.slice(),table=v.table.map(g=>g.slice());
  const save=mach?0:v.kind==='scala40'&&v.turns<v.players.length?2:1,opening=!v.opened[v.you];
  const newGroups=subsets(hand,save,opening,opening&&take?v.top:null,level,v.kind==='scala40');
  for(const g of newGroups){table.push(g);for(const x of g)hand.splice(hand.indexOf(x),1)}
  if(newGroups.length||!opening){
    attach(hand,table,save,take?v.top:null);
    if(mach&&level>0){
      // A regular opponent can borrow one end card. An expert also
      // splits runs and chains rearrangements from different groups.
      while(hand.length&&rearrange(hand,table,level)){
        attach(hand,table,0,null);
        if(level===1)break;
      }
    }
    if(!mach&&level===2&&hand.length>save){
      // A joker is only recovered if we can immediately reuse it.
      for(let i=0;i<v.table.length;i++){
        const joker=table[i].find(wild);if(joker==null)continue;
        for(const x of hand){
          const exchanged=rmExtend(table[i],[x],true);if(!exchanged)continue;
          const possible=candidates(hand.filter(y=>y!==x).concat(joker)).find(g=>g.cards.includes(joker)&&hand.length-g.cards.length>=save);
          if(possible){
            table[i]=exchanged;table.push(possible.cards);
            for(const y of [x,...possible.cards.filter(z=>z!==joker)])hand.splice(hand.indexOf(y),1);
            break;
          }
        }
      }
    }
  }
  if(take&&hand.includes(v.top))return {type:'draw'};
  if(mach)return hand.length===v.hand.length?{type:'draw'}:{type:'commit',table};
  const discard=chooseDiscard(v,hand,table,newGroups.length>0,level);
  const pick={type:'commit',table,take,discard};
  if(!rmValidate(v,pick))return pick;
  if(take)return {type:'draw'};
  return {type:'commit',table:v.table,discard:chooseDiscard(v,v.hand,v.table,false,level)};
}
