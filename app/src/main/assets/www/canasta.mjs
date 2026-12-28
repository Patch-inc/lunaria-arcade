import {shuffledDeck,randomIndex} from './deck.mjs';

export const rank=x=>x%54>=52?0:x%54%13+1;
export const suit=x=>Math.floor(x%54/13);
export const wild=x=>[0,2].includes(rank(x));
const red=x=>rank(x)===3&&[1,2].includes(suit(x));
const natural=x=>rank(x)!==3&&!wild(x);
const value=x=>rank(x)===0?50:rank(x)<=2?20:rank(x)<8?5:10;
const sum=cards=>cards.reduce((n,x)=>n+value(x),0);
export const threshold=n=>n<0?15:n<1500?50:n<3000?90:120;
export const bonus=cards=>cards.length<7?0:cards.some(wild)?300:500;
const canastas=melds=>Object.values(melds).filter(bonus).length;
const target=n=>n===2?2:1;
const invalid=()=>{throw Error('invalid')};
const num=xs=>xs.filter(wild).length;
const groupsOf=melds=>Object.entries(melds).map(([k,cards])=>({rank:+k,cards}));
const channels=[1,4,5,6,7,8,9,10,11,12,13,3];
const pair=()=>[{},{}];

function deal(s,i,count){
  while(count&&s.stock.length){
    const x=s.stock.pop();
    if(red(x))s.reds[i%2].push(x);
    else{s.hands[i].push(x);count--}
  }
}
function begin(s){
  const k=s.turn%2;
  s.phase='draw';
  s.original=Object.keys(s.melds[k]).map(Number);
  s.concealed=!s.played[s.turn];
}

export function canastaStart(ids,previous=null){
  if(![2,4].includes(ids.length)||new Set(ids).size!==ids.length)throw Error('minSeats');
  const first=previous?(previous.first+1)%ids.length:randomIndex(ids.length);
  const s={players:[...ids],turn:first,first,number:(previous?.number||0)+1,
    stock:shuffledDeck(2,54),pile:[],hands:ids.map(()=>[]),melds:pair(),reds:[[],[]],
    played:ids.map(()=>false),totals:previous?[...previous.totals]:[0,0],matchDone:false,result:null,last:null};
  for(let n=0;n<(ids.length===2?15:11);n++)ids.forEach((_,i)=>s.hands[i].push(s.stock.pop()));
  do{s.pile.push(s.stock.pop())}while(red(s.pile.at(-1))||wild(s.pile.at(-1)));
  for(let i=0;i<ids.length;i++){
    const threes=s.hands[i].filter(red);
    s.reds[i%2].push(...threes);
    s.hands[i]=s.hands[i].filter(x=>!red(x));
    deal(s,i,threes.length);
  }
  begin(s);return s;
}
function finish(s,out){
  const details=s.melds.map((melds,i)=>{
    const cards=Object.values(melds),reds=s.reds[i].length;
    const redPoints=(reds===4?800:reds*100)*(cards.length?1:-1);
    const hand=s.hands.reduce((n,cards,j)=>n+(j%2===i?sum(cards):0),0);
    const close=out&&i===s.turn%2?100+Number(s.concealed&&groupsOf(melds).some(g=>bonus(g.cards)&&!s.original.includes(g.rank)))*100:0;
    return {hand,close,reds:redPoints,cards:sum(cards.flat()),bonus:cards.reduce((n,m)=>n+bonus(m),0)};
  });
  const points=details.map(d=>d.cards+d.bonus+d.reds+d.close-d.hand);
  s.totals=s.totals.map((n,i)=>n+points[i]);
  s.result={points,details,reason:out?'out':'stock'};
  s.matchDone=Math.max(...s.totals)>=5000&&s.totals[0]!==s.totals[1];
  s.phase='end';
}
export function canastaView(s,id){
  const i=s.players.indexOf(id);
  if(i<0)throw Error('wrong-seat');
  const team=i%2, own=s.melds[team];
  const top=s.pile.at(-1)??null;
  const pileFrozen=s.pile.some(x=>wild(x)||red(x));
  const frozen=!Object.keys(own).length||pileFrozen;
  return {players:[...s.players],you:i,team,turn:s.result?null:s.players[s.turn],phase:s.phase,
    hand:s.hands[i].slice(),counts:s.hands.map(h=>h.length),stockCount:s.stock.length,
    pileCount:s.pile.length,pileReds:s.pile.filter(red).length,top,frozen,pileFrozen,
    forced:!s.stock.length&&top!=null&&natural(top)&&!frozen&&!!own[rank(top)],
    melds:s.melds.map(m=>Object.fromEntries(Object.entries(m).map(([k,a])=>[k,a.slice()]))),
    reds:s.reds.map(r=>r.length),canastas:s.melds.map(canastas),need:target(s.players.length),
    min:Object.keys(own).length?0:threshold(s.totals[team]),totals:[...s.totals],last:s.last,
    number:s.number,result:s.result,matchDone:s.matchDone};
}

// A batch is checked as a single transaction. Only the exposed discard can
// contribute towards the opening requirement, never cards buried underneath.
export function legal(v,m){
  if(!m||v.turn!==v.players[v.you]||v.result)return false;
  const take=m.type==='take',own=v.melds[v.team],enough=v.canastas[v.team]>=v.need;
  if(m.type==='draw')return v.phase==='draw'&&!v.forced;
  if(m.type==='discard')return v.phase==='play'&&v.hand.includes(m.card)&&(v.hand.length>1||enough)&&
    (!own[3]||v.hand.length===1);
  if(take?(v.phase!=='draw'||v.top==null||!natural(v.top)):m.type!=='meld'||v.phase!=='play')return false;
  if(!Array.isArray(m.groups)||!m.groups.length||m.groups.length>12)return false;
  const available=new Set(v.hand),seen=new Set();
  let total=0,nCan=v.canastas[v.team],black=false,taken=false;
  for(const g of m.groups){
    if(!g||!channels.includes(g.rank)||seen.has(g.rank)||!Array.isArray(g.cards)||!g.cards.length||g.cards.length>11)return false;
    seen.add(g.rank);
    const prior=own[g.rank]||[];
    for(const x of g.cards){
      if(take&&x===v.top&&!taken)taken=true;
      else if(!available.delete(x))return false;
      if(!wild(x)&&rank(x)!==g.rank)return false;
    }
    const combined=prior.concat(g.cards),nw=num(combined);
    if(combined.length<3||nw>3||combined.length-nw<2)return false;
    if(g.rank===3){if(nw||combined.some(red))return false;black=true}
    if(take&&g.cards.includes(v.top)&&v.frozen&&g.cards.filter(natural).length<3)return false;
    total+=sum(g.cards);
    if(prior.length<7&&combined.length>=7)nCan++;
  }
  if(take&&!taken)return false;
  const left=available.size+(take?v.pileCount-1-v.pileReds:0);
  if(left<2&&nCan<v.need||black&&left>1||own[3]&&left>0)return false;
  if(total<v.min&&(take||left>1||nCan<v.need))return false;
  return true;
}
export function canastaMove(s,id,m){
  const v=canastaView(s,id);
  if(!legal(v,m))invalid();
  const i=s.turn,k=v.team,hand=s.hands[i];
  s.last={type:m.type,player:id};
  if(m.type==='draw'){
    const n=hand.length;
    deal(s,i,s.players.length===2?2:1);
    if(hand.length===n)finish(s,false);
    else s.phase='play';
  }else if(m.type==='discard'){
    hand.splice(hand.indexOf(m.card),1);
    s.pile.push(m.card);s.last.card=m.card;
    if(!hand.length)finish(s,true);
    else{s.turn=(i+1)%s.players.length;begin(s)}
  }else{
    if(m.type==='take')s.pile.pop();
    for(const g of m.groups){
      for(const x of g.cards)if(x!==v.top)hand.splice(hand.indexOf(x),1);
      const meld=s.melds[k][g.rank]??=[];
      meld.push(...g.cards);meld.sort((a,b)=>Number(wild(a))-Number(wild(b)));
      if(s.original.includes(g.rank))s.concealed=false;
    }
    s.played[i]=true;
    s.last.ranks=m.groups.map(g=>g.rank);
    if(m.type==='take'){
      for(const x of s.pile)(red(x)?s.reds[k]:hand).push(x);
      s.pile=[];
    }
    if(!hand.length)finish(s,true);else s.phase='play';
  }
  return s;
}

// Search by rank rather than by individual card permutations. Keeping the best
// allocation per (wild cards used, cards played, canastas, opening progress)
// also handles several simultaneous opening sets and a black-three finish.
export function plan(v,selection=null,targetRank=null){
  const take=v.phase==='draw',exact=selection!==null;
  if(v.turn!==v.players[v.you]||v.result||take&&(v.top==null||!natural(v.top)))return null;
  const hand=selection??v.hand, own=v.melds[v.team];
  const wilds=hand.filter(wild).sort((a,b)=>value(b)-value(a));
  const top=take?rank(v.top):null;
  const lead=take?[top,...channels.filter(k=>k!==top)]:channels;
  let choices=[{groups:[],used:0,n:0,sets:0,score:0,utility:0}];
  for(const k of lead){
    const required=top===k;
    const cards=hand.filter(x=>rank(x)===k);
    if(required)cards.unshift(v.top);
    const prev=own[k]||[];
    if(!cards.length&&(!prev.length||!wilds.length||targetRank!==null&&k!==targetRank))continue;
    if(take&&!v.min&&!required&&!exact)continue;
    const next=new Map();
    for(const c of choices){
      const min=required?(v.frozen?3:1):0;
      const start=exact?Math.max(min,cards.length):min;
      for(let n=start;n<=cards.length;n++){
        const count=prev.length+n;
        const max=k===3||targetRank!==null&&targetRank!==k?0:Math.min(wilds.length-c.used,3-num(prev));
        for(let w=0;w<=max;w++){
          if(n+w&&(count-num(prev)<2||count+w<3))continue;
          if(!exact&&n>0&&n<cards.length&&w>0&&count+w<7&&n+w<cards.length)continue;
          const add=cards.slice(0,n).concat(wilds.slice(c.used,c.used+w));
          const complete=Number(prev.length<7&&count+w>=7);
          const sets=c.sets+complete,score=c.score+sum(add);
          const size=c.n+add.length,used=c.used+w;
          const left=v.hand.length-size+(take?v.pileCount-v.pileReds:0);
          if(left<2&&sets+v.canastas[v.team]<v.need&&k===3)continue;
          if(k===3&&n>0&&left>1)continue;
          if(k===3&&n>0&&n<cards.length&&cards.length-n>1)continue;
          const clean=!(w||prev.some(wild));
          const spoil=prev.length>=7&&!prev.some(wild)&&w>0;
          let utility=c.utility+sum(add)+n*5+complete*(clean?500:300)-Number(spoil)*220;
          if(!exact){
            utility-=w*66;
            if(w&&!complete&&!v.min)utility-=w*45;
            if(n&&prev.length===0)utility+=count>=4?30:-6;
            if(take)utility-=add.length*18;
          }
          const key=[used,size,sets,Math.min(v.min,score)].join('/');
          if(!next.has(key)||next.get(key).utility<utility)next.set(key,{
            groups:add.length?c.groups.concat({rank:k,cards:add}):c.groups,used,n:size,sets,score,utility
          });
        }
      }
    }
    choices=[...next.values()];
    if(!choices.length)return null;
  }
  let best=null,high=-Infinity;
  for(const c of choices){
    if(exact&&c.n!==selection.length+Number(take))continue;
    const left=v.hand.length-c.n+(take?v.pileCount-v.pileReds:0);
    const action={type:take?'take':'meld',groups:c.groups};
    let utility=c.utility+(left<=1?1500:0);
    if(!take&&!exact&&!v.min&&utility<0)continue;
    if(utility>high&&legal(v,action)){high=utility;best=action}
  }
  return best;
}
export function canastaBot(v,level=2){
  if(v.result||v.turn!==v.players[v.you])return null;
  const own=v.melds[v.team],enemy=v.melds[1-v.team];
  if(v.phase==='draw'){
    const take=plan(v);
    if(take&&level===0&&!v.forced&&v.stockCount&&v.pileCount<4&&!own[rank(v.top)])return {type:'draw'};
    if(take&&(v.forced||v.pileCount>=3||v.min||!v.stockCount||own[rank(v.top)]||!take.groups.some(g=>g.cards.some(wild))))return take;
    return {type:'draw'};
  }
  const action=plan(v);
  if(action)return action;
  // A team which has opened may take a normal pile onto a meld even
  // if we haven't opened yet. A frozen pile always needs a natural pair.
  const frozen=!Object.keys(enemy).length||v.pileFrozen;
  const next=v.counts[(v.you+1)%v.players.length];
  const known=Array(14).fill(0),held=Array(14).fill(0);
  for(const x of v.hand)held[rank(x)]++;
  for(const x of [...v.hand,...Object.values(own).flat(),...Object.values(enemy).flat()])known[rank(x)]++;
  if(v.top!=null)known[rank(v.top)]++;
  const risk=x=>{
    const k=rank(x),e=enemy[k]||[];
    if(k===3)return v.pileCount>2||next<=3?-100:-12;
    if(wild(x))return 180;
    // At most eight naturals of any one rank exist. Don't assume the
    // opponent can produce two when at least seven are accounted for.
    if(level===0)return (held[k]>1?40:0)+(own[k]?20:0)-value(x);
    if(level===1)return (held[k]>1?45:0)+(own[k]?65:0)+(e.length&&!frozen?75:0)-value(x)*.25;
    const unseen=8-known[k];
    const exposed=e.length&&!frozen;
    const pairPossible=next>=2&&unseen>=2;
    const feed=exposed?110:pairPossible?Math.min(unseen,6)*2:0;
    const complete=(exposed&&e.length===6||frozen&&pairPossible&&e.length>=4&&e.length<7)?80:0;
    return feed+complete+(held[k]>1?45:0)+(own[k]?65:0)-
      (v.stockCount<8?value(x):0);
  };
  return {type:'discard',card:v.hand.reduce((a,b)=>risk(a)<=risk(b)?a:b)};
}
