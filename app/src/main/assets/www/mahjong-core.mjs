import {shuffledDeck,randomIndex} from './deck.mjs';

// Lunaria's introductory four-player table. No flowers, minimum fan or
// point multipliers. Each hand scores one win and East rotates one seat.
const types=Array.from({length:34},(_,i)=>i);
const orphans=[0,8,9,17,18,26,27,28,29,30,31,32,33];
const order=(a,b)=>a-b;
const valid=t=>Number.isInteger(t)&&t>=0&&t<34;
const canStart=t=>t>=0&&t<27&&t%9<7;
const count=hand=>{
  const c=Array(34).fill(0);
  for(const t of hand)c[t]++;
  return c;
};
const fail=()=>{throw Error('invalid-move');};
const runs=t=>[t,t+1,t+2];
const copies=(t,n)=>Array(n).fill(t);

// The lowest remaining tile can only start a chow or be part of a pung.
// Try both, including cases with overlapping runs and triplets.
function partition(c,out){
  const t=c.findIndex(n=>n>0);
  if(t===-1)return true;
  if(c[t]>=3){
    c[t]-=3;out.push(copies(t,3));
    if(partition(c,out))return true;
    c[t]+=3;out.pop();
  }
  if(canStart(t)&&c[t+1]&&c[t+2]){
    c[t]--;c[t+1]--;c[t+2]--;out.push(runs(t));
    if(partition(c,out))return true;
    c[t]++;c[t+1]++;c[t+2]++;out.pop();
  }
  return false;
}
export function mahjongWin(hand,melds=[]){
  if(!Array.isArray(hand)||!Array.isArray(melds)||hand.length!==14-3*melds.length||melds.length>4)return null;
  const exposed=melds.map(m=>m.tiles);
  if(exposed.some(g=>!Array.isArray(g)||(g.length!==3&&g.length!==4)||
    !(g.every(t=>t===g[0])||(g.length===3&&canStart(g[0])&&g[1]===g[0]+1&&g[2]===g[0]+2))))return null;
  const all=hand.concat(...exposed);
  if(!all.every(valid)||count(all).some(n=>n>4))return null;
  const c=count(hand);
  if(!melds.length){
    if(orphans.every(t=>c[t])&&orphans.some(t=>c[t]===2)){
      const pair=orphans.find(t=>c[t]===2);
      return {kind:'orphans',groups:[...orphans.filter(t=>t!==pair).map(t=>[t]),[pair,pair]]};
    }
    const pairs=types.filter(t=>c[t]===2);
    if(pairs.length===7)return {kind:'pairs',groups:pairs.map(t=>[t,t])};
  }
  for(const t of types)if(c[t]>=2){
    c[t]-=2;
    const groups=exposed.map(g=>g.slice());
    if(partition(c,groups))return {kind:'standard',groups:[...groups,[t,t]]};
    c[t]+=2;
  }
  return null;
}

function take(hand,t){
  const index=hand.indexOf(t);
  if(index<0)fail();
  hand.splice(index,1);
}
function receive(s,i,t){
  s.turn=i;s.drawn=t;s.pending=null;s.phase='discard';
  s.hands[i].push(t);s.hands[i].sort(order);
}
function finish(s,winner=null){
  const p=s.pending;
  let result={kind:'draw',groups:[],tile:null,winner:null,from:null,rob:false};
  if(winner!==null){
    const hand=s.hands[winner];
    if(p){
      if(p.rob)take(s.hands[p.index],p.tile);
      else s.discards[p.index].pop();
      hand.push(p.tile);hand.sort(order);
      s.last=null;
    }
    result={...mahjongWin(hand,s.melds[winner]),winner:s.players[winner],
      from:p?.from??null,tile:p?.tile??s.drawn,rob:!!p?.rob};
    s.scores[winner]++;
  }
  s.result=result;s.turn=null;s.drawn=null;s.pending=null;s.phase='finished';
}

export function mahjongStart(ids,previous=null){
  if(!Array.isArray(ids)||ids.length!==4||new Set(ids).size!==4||ids.some(id=>!id))throw Error('minSeats');
  const same=previous?.players?.every((id,i)=>id===ids[i])&&previous.players.length===4;
  const dealer=same?(previous.dealer+1)%4:randomIndex(4);
  // Shuffle physical IDs before mapping four interchangeable copies to their faces.
  // Popping the front of play, shifting the replacement end, reserves no dead wall.
  const wall=shuffledDeck(4,34).map(n=>n%34);
  const piles=()=>Array.from({length:4},()=>[]);
  const s={players:[...ids],dealer,number:same?previous.number+1:1,wall,
    scores:same?previous.scores.slice():[0,0,0,0],hands:piles(),discards:piles(),melds:piles(),
    result:null,matchDone:false,last:null};
  for(let round=0;round<4;round++)for(let j=0;j<4;j++){
    const hand=s.hands[(dealer+j)%4];
    for(let n=0;n<(round===3?1:4);n++)hand.push(wall.pop());
  }
  for(const hand of s.hands)hand.sort(order);
  receive(s,dealer,wall.pop());
  return s;
}

function discardOptions(s){
  const i=s.turn,hand=s.hands[i],melds=s.melds[i],c=count(hand);
  const options=[];
  if(s.drawn!==null){
    if(mahjongWin(hand,melds))options.push({type:'win'});
    if(s.wall.length){
      for(const tile of types)if(c[tile]===4)options.push({type:'kong',tile});
      for(const m of melds)if(m.kind==='pung'&&c[m.tiles[0]])options.push({type:'add',tile:m.tiles[0]});
    }
  }
  for(const tile of types)if(c[tile])options.push({type:'discard',tile});
  return options;
}
function claimOptions(s,i){
  const {tile,rob,index}=s.pending;
  const hand=s.hands[i],c=count(hand);
  const options=[];
  if(mahjongWin([...hand,tile],s.melds[i]))options.push({type:'win'});
  if(!rob&&s.wall.length){
    if(c[tile]===3)options.push({type:'kong',tile});
    if(c[tile]>=2)options.push({type:'pung'});
    if(i===(index+1)%4)for(let start=tile-2;start<=tile;start++){
      if(canStart(start)&&runs(start).every(t=>t===tile||c[t]))options.push({type:'chow',tile:start});
    }
  }
  return options;
}
const priority={win:3,pung:2,kong:2,chow:1,pass:0};
function actions(s){
  if(s.result)return [];
  if(!s.pending)return discardOptions(s);
  const p=s.pending;
  return [...claimOptions(s,s.turn).filter(a=>priority[a.type]>(p.offer?.rank??0)),{type:'pass'}];
}
function resolveClaim(s){
  const p=s.pending, {tile,index,from,offer}=p;
  if(offer){
    const i=offer.seat;
    if(offer.move.type==='win'){finish(s,i);return;}
    s.discards[index].pop();
    const kind=offer.move.type;
    const tiles=kind==='chow'?runs(offer.move.tile):copies(tile,kind==='kong'?4:3);
    const needed=tiles.slice();take(needed,tile);
    for(const n of needed)take(s.hands[i],n);
    s.melds[i].push({kind,tiles,concealed:false,from});
    s.pending=null;s.phase='discard';s.turn=i;s.last=null;
    if(kind==='kong')receive(s,i,s.wall.shift());
  }else if(p.rob){
    const pung=s.melds[index].find(m=>m.kind==='pung'&&m.tiles[0]===tile);
    take(s.hands[index],tile);pung.kind='kong';pung.tiles.push(tile);
    receive(s,index,s.wall.shift());
  }else if(!s.wall.length)finish(s);
  else receive(s,(index+1)%4,s.wall.pop());
}

// Ask only seats with a legal claim, by strongest available declaration and
// then by turn order. A weaker declaration waits if another seat can still win.
function askNext(s){
  const p=s.pending;
  const next=p.queue.findIndex(q=>q.rank>(p.offer?.rank??0));
  if(next<0){resolveClaim(s);return;}
  s.turn=p.queue.splice(next,1)[0].seat;
}
function offerTile(s,tile,rob){
  const index=s.turn,from=s.players[index];
  s.drawn=null;s.phase='claim';
  const p=s.pending={index,from,tile,rob,queue:[],offer:null};
  s.last=rob?null:{from,tile};
  if(!rob){
    take(s.hands[index],tile);s.discards[index].push(tile);
  }
  for(let distance=1;distance<4;distance++){
    const seat=(index+distance)%4;
    const options=claimOptions(s,seat);
    if(options.length)p.queue.push({seat,distance,rank:priority[options[0].type]});
  }
  p.queue.sort((a,b)=>b.rank-a.rank||a.distance-b.distance);
  askNext(s);
}
export function mahjongMove(s,id,m){
  if(s.result||s.players[s.turn]!==id||!id||!m||typeof m.type!=='string')fail();
  // Never apply user-provided arrays or meld contents.
  const action=actions(s).find(a=>a.type===m.type&&a.tile===m.tile);
  if(!action)fail();
  const i=s.turn,{type,tile}=action;
  if(s.pending){
    if(type!=='pass')s.pending.offer={seat:i,move:action,rank:priority[type]};
    askNext(s);
  }else if(type==='win')finish(s,i);
  else if(type==='kong'){
    for(let n=0;n<4;n++)take(s.hands[i],tile);
    s.melds[i].push({kind:'kong',tiles:copies(tile,4),from:null,concealed:true});
    s.last=null;receive(s,i,s.wall.shift());
  }else offerTile(s,tile,type==='add');
  return s;
}

export function mahjongView(s,id){
  const me=s.players.indexOf(id);
  if(me<0)throw Error('wrong-seat');
  const players=s.players.map((pid,i)=>{
    const visible=i===me||!!s.result;
    return {id:pid,wind:(i-s.dealer+4)%4,hand:visible?s.hands[i].slice():[],count:s.hands[i].length,
      melds:s.melds[i].map(m=>({...m,tiles:!visible&&m.concealed?copies(null,4):m.tiles.slice()})),
      discards:s.discards[i].slice()};
  });
  const p=s.pending;
  return {players,me,turn:s.players[s.turn]??null,number:s.number,phase:s.phase,
    matchDone:s.matchDone,dealer:s.dealer,scores:s.scores.slice(),wall:s.wall.length,
    last:s.last?{...s.last}:null,drawn:s.turn===me?s.drawn:null,
    pending:p?{tile:p.tile,from:p.from,rob:p.rob}:null,
    result:s.result?{...s.result,groups:s.result.groups.map(g=>g.slice())}:null,
    actions:s.turn===me?actions(s):[]};
}

// Waits use only the seat's own tiles and publicly visible information.
// Optional discard supports an in-hand preview without revealing the wall.
export function mahjongWaits(v,discard){
  if(v.result)return [];
  const {hand,melds}=v.players[v.me],held=hand.slice();
  if(discard!==undefined&&discard!==null){
    if(!held.includes(discard))return [];
    take(held,discard);
  }
  if(held.length!==13-3*melds.length)return [];
  const seen=known(v);
  return types.filter(t=>(seen[t]<4||v.pending?.tile===t)&&mahjongWin([...held,t],melds));
}
function known(v){
  const c=count(v.players[v.me].hand);
  for(const p of v.players){
    for(const t of p.discards)c[t]++;
    for(const m of p.melds)for(const t of m.tiles)if(t!==null)c[t]++;
  }
  if(v.pending?.rob)c[v.pending.tile]++;
  return c;
}

// For one suit, keep the maximum number of partial groups for each
// (completed groups, pair reserved) combination. These are functions of
// visible tile counts only. The bounded cache never stores a player's hand.
const cache=new Map();
const empty=[{sets:0,eye:0,part:0}];
function profiles(c,base,limit){
  let key=limit,t=-1;
  for(let i=base;i<base+limit;i++){
    key=key*5+c[i];if(c[i]&&t<0)t=i;
  }
  if(t===-1)return empty;
  const memo=cache.get(key);
  if(memo)return memo;
  const best=[];
  function append(set,pair,part){
    for(const p of profiles(c,base,limit)){
      const sets=p.sets+set,eye=p.eye+pair;
      if(eye>1||sets>4)continue;
      const i=sets*2+eye;
      if(!best[i]||best[i].part<p.part+part)best[i]={sets,eye,part:p.part+part};
    }
  }
  c[t]--;append(0,0,0);
  if(c[t]){
    c[t]--;append(0,1,0);append(0,0,1);
    if(c[t]){c[t]--;append(1,0,0);c[t]++;}
    c[t]++;
  }
  if(limit===9){
    if(canStart(t)&&c[t+1]&&c[t+2]){
      c[t+1]--;c[t+2]--;append(1,0,0);c[t+1]++;c[t+2]++;
    }
    for(let n=t+1;n<=Math.min(t+2,base+8);n++){
      if(c[n]){c[n]--;append(0,0,1);c[n]++;}
    }
  }
  c[t]++;
  const results=best.filter(Boolean);
  if(cache.size>=6144)cache.clear();
  cache.set(key,results);
  return results;
}
function distance(c,open){
  let best=8;
  if(!open){
    let pairs=0,distinct=0,edges=0,double=0;
    for(const n of c){if(n)distinct++;if(n>=2)pairs++;}
    for(const i of orphans){if(c[i])edges++;if(c[i]>=2)double=1;}
    best=Math.min(6-pairs+Math.max(0,7-distinct),13-edges-double);
  }
  const groups=[profiles(c,0,9),profiles(c,9,9),profiles(c,18,9),profiles(c,27,7)];
  function combine(i,sets,eye,part){
    if(i===4){
      best=Math.min(best,8-sets*2-eye-Math.min(4-sets,part));return;
    }
    for(const p of groups[i]){
      if(eye+p.eye<=1&&sets+p.sets<=4)combine(i+1,sets+p.sets,eye+p.eye,part+p.part);
    }
  }
  combine(0,open,0,0);
  return best;
}
function improvement(c,open,before,seen){
  let available=0;
  for(const t of types)if(seen[t]<4){
    c[t]++;
    if(distance(c,open)<before)available+=4-seen[t];
    c[t]--;
  }
  return available;
}
function disposal(t,c,seen){
  // Lower cost protects pairs and open-ended runs and drops isolated honors.
  const neighbors=n=>t<27&&Math.floor(t/9)===Math.floor((t+n)/9)?c[t+n]:0;
  const center=t>=27?0:4-Math.abs(t%9-4);
  return (c[t]===4?8:(c[t]-1)*6)+3*(neighbors(-1)+neighbors(1))+
    (neighbors(-2)+neighbors(2))+center*.26+(4-seen[t])*.27;
}
function danger(v,t,seen){
  // Discards don't confer permanent safety in Chinese mahjong. Use them
  // only as clues, and discount tiles already out of circulation.
  const suited=t<27;
  let risk=0;
  for(const p of v.players)if(p!==v.players[v.me]){
    const recent=p.discards.slice(-5).includes(t);
    const sameSuit=suited&&p.melds.filter(m=>m.tiles[0]!==null&&
      Math.floor(m.tiles[0]/9)===Math.floor(t/9)).length;
    risk+=(recent ? .23 : 1)*(1+sameSuit*.36+p.melds.length*.5);
  }
  return risk*(suited ? .55 : .1)+(4-seen[t])*1.15;
}
function chooseBest(list){
  const high=Math.max(...list.map(x=>x.score));
  const top=list.filter(x=>x.score===high);
  return top[top.length===1?0:randomIndex(top.length)].move;
}
function evaluateDiscards(v,c,open,seen,level){
  const ranked=[];
  let min=Infinity;
  for(const tile of types)if(c[tile]){
    const cost=disposal(tile,c,seen);
    c[tile]--;
    const steps=level?distance(c,open):0;
    c[tile]++;
    min=Math.min(min,steps);
    ranked.push({tile,steps,cost});
  }
  const options=[];
  for(const {tile,steps,cost} of ranked)if(steps===min){
    let score=-1000*steps-cost*.12;
    if(level===2||steps===0&&level===1){
      c[tile]--;
      score+=improvement(c,open,steps,seen)*2;
      c[tile]++;
    }
    if(level===2)score-=danger(v,tile,seen)*(v.wall<18?1:.18);
    options.push({move:{type:'discard',tile},score});
  }
  return options;
}
export function mahjongBot(v,level=1){
  const {actions:opts,me,players,pending}=v;
  if(!opts.length)return null;
  const win=opts.find(a=>a.type==='win');
  if(win)return win;
  const {hand,melds}=players[me],open=melds.length;
  const c=count(hand),seen=known(v);
  if(pending){
    const choices=opts.filter(a=>a.type!=='pass');
    if(level===0)return choices.length&&randomIndex(3)?choices[randomIndex(choices.length)]:{type:'pass'};
    const before=distance(c,open);
    const value=-1000*before+(level===2?2*improvement(c,open,before,seen):0);
    const ranked=[{move:{type:'pass'},score:value}];
    for(const move of choices){
      const next=c.slice(),t=pending.tile;
      if(move.type==='kong'){
        next[t]-=3;
        const steps=distance(next,open+1);
        ranked.push({move,score:-1000*steps+(level===2?2*improvement(next,open+1,steps,seen):0)+.5});
        continue;
      }
      if(move.type==='chow'){for(const tile of runs(move.tile))if(tile!==t)next[tile]--;}
      else if(move.type==='pung')next[t]-=2;
      const outcomes=evaluateDiscards(v,next,open+1,seen,level);
      if(outcomes.length)ranked.push({move,score:Math.max(...outcomes.map(a=>a.score))-1});
    }
    return chooseBest(ranked);
  }
  const ranked=evaluateDiscards(v,c,open,seen,level);
  for(const move of opts)if(move.type==='kong'||move.type==='add'){
    const next=c.slice(),n=open+(move.type==='kong'?1:0);
    next[move.tile]-=move.type==='kong'?4:1;
    const steps=level?distance(next,n):0;
    const chances=level===2||level===1&&steps===0?2*improvement(next,n,steps,seen):0;
    ranked.push({move,score:-1000*steps+chances+.1});
  }
  return chooseBest(ranked);
}
