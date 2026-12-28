import {cahSelection,cahPick,cahPrompt,cahWord,haiku} from './cah-format.mjs';

// The engine runs on the host. A remote action carries the round, phase and
// the sender's own hand revision. Players can therefore submit concurrently
// without making each other's actions stale.
export const cahDefaults=Object.freeze({
  packs:['base'],target:5,judge:'classic',first:0,heat:false,trade:false,
  explain:false,happy:false,gamble:true,rando:false
});
export const cahRules=['classic','vote','last','rank'];
export const cahFlags=['heat','trade','explain','happy','gamble','rando'];
const pool=arr=>[...arr];
function shuffle(list,rng){
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
function draw(b,kind){
  const cards=b.stock[kind],discard=b.discard[kind];
  if(!cards.length){
    shuffle(discard,b.random);
    // When the whole pack was exhausted, don't immediately repeat the last prompt.
    if(kind==='black'&&discard.length>1&&discard.at(-1)===b.black)discard.unshift(discard.pop());
    cards.push(...discard.splice(0));
  }
  if(!cards.length)throw Error('deck-empty');
  return cards.pop();
}
function deal(b,p,size){while(p.hand.length<size)p.hand.push(draw(b,'white'))}
const regular=b=>b.players.filter(p=>!p.rando);
const participant=(b,id)=>b.players.find(p=>p.id===id);
const withJudge=b=>b.options.judge==='classic'||b.options.judge==='rank';
const entrants=b=>b.players.filter(p=>b.czar!==p.id);
const voters=b=>regular(b);
const hasOwn=(o,key)=>Object.prototype.hasOwnProperty.call(o,key);

function settings(options){
  const o={...cahDefaults,...options};
  if(!Array.isArray(o.packs)||!cahRules.includes(o.judge)||![0,3,5,7,10].includes(o.target))throw Error('settings');
  return {packs:[...new Set(o.packs.filter(id=>['base','after','chat','custom'].includes(id)))],
    target:o.target,judge:o.judge,first:Number.isInteger(o.first)?o.first:0,
    ...Object.fromEntries(cahFlags.map(flag=>[flag,!!o[flag]&&
      (flag!=='happy'||o.packs.includes('base'))&&(flag!=='gamble'||o.judge==='classic')]))};
}

export function startCah(seats,options={},custom={},random=Math.random,previous=null){
  const rules=settings(options);
  if(seats.length<2||seats.length+Number(rules.rando)<3||seats.length>8||
    new Set(seats.map(p=>p.id)).size!==seats.length||
    seats.some(p=>!/^([pb]\d+)$/.test(p.id)))throw Error('seats');
  const cards=cahSelection(rules.packs,custom);
  // Enough cards for every hand, the largest possible draw, a blind player,
  // and a full exchange even before any discards have become available.
  if(!cards.black.length||cards.white.length<seats.length*12+15)throw Error('deck-empty');
  if(rules.happy)cards.black=cards.black.filter(c=>c!==haiku);
  const players=seats.map(({id})=>({id,points:0,hand:[],revision:0}));
  if(rules.rando)players.push({id:'rand',points:0,hand:[],revision:0,rando:true});
  const first=Math.min(seats.length-1,Math.max(0,rules.first));
  const b={players,options:rules,round:0,match:(previous?.match||0)+1,first,random,
    stock:{},discard:{black:[],white:[]},phase:'new',black:null,entries:[],finished:false};
  for(const kind of ['black','white']){
    // A rematch continues through unused cards before returning to old ones.
    if(previous&&JSON.stringify(previous.options.packs)===JSON.stringify(rules.packs)){
      const remaining=new Set(cards[kind]);
      b.stock[kind]=previous.stock[kind].filter(c=>remaining.delete(c));
      b.discard[kind]=[...remaining];
      if(kind==='black')b.black=previous.black;
    }else b.stock[kind]=shuffle(pool(cards[kind]),random);
  }
  begin(b,false);
  return b;
}

function begin(b,finale){
  if(b.round){
    if(!b.finale)b.discard.black.push(b.black);
    for(const entry of b.entries)b.discard.white.push(...entry.cards);
    for(const p of regular(b))if(p.hand.length>10)b.discard.white.push(...p.hand.splice(10));
  }
  b.black=finale?haiku:draw(b,'black');
  b.round++;b.phase='play';b.finale=finale;b.pick=cahPick(b.black);
  b.lead=regular(b)[(b.first+b.round-1)%regular(b).length].id;
  b.czar=withJudge(b)?b.lead:null;
  b.entries=[];b.votes={};b.knocked=[];b.prizes=[];b.pot=0;b.revealCount=0;
  b.exchangeLog=[];b.winners=[];b.finished=false;
  for(const p of regular(b)){
    p.revision=0;p.sent=false;p.explained=false;p.bet=false;
    deal(b,p,10+(p.id===b.czar?0:b.pick===3?2:b.pick===2&&b.options.heat?1:0));
  }
  if(b.options.rando){
    const cards=Array.from({length:b.pick},()=>draw(b,'white'));
    b.entries.push({owner:'rand',cards});
  }
}

function pending(b){
  if(b.phase==='play')return entrants(b).filter(p=>!p.sent&&!p.rando);
  if(b.phase==='judge'){
    if(b.czar)return [participant(b,b.czar)];
    if(b.options.judge==='vote')return voters(b).filter(p=>!hasOwn(b.votes,p.id));
    const ps=voters(b);
    return [ps[(b.first+b.round-1+b.knocked.length)%ps.length]];
  }
  return [];
}
export function cahWaiting(b){return pending(b).map(p=>p.id)}
export function cahStamp(b,id){
  return [b.match,b.round,b.phase,participant(b,id)?.revision,b.knocked.length].join('.');
}
function validIndexes(arr,size,min,max=min){
  return Array.isArray(arr)&&arr.length>=min&&arr.length<=max&&new Set(arr).size===arr.length&&
    arr.every(i=>Number.isSafeInteger(i)&&i>=0&&i<size);
}

function play(b,p,cmd){
  const n=cmd.bet?2*b.pick:b.pick;
  if(cmd.bet&&(b.pick!==1||!b.options.gamble||!p.points))return false;
  if(!validIndexes(cmd.cards,p.hand.length,n))return false;
  const cards=cmd.cards.map(i=>p.hand[i]);
  p.hand=p.hand.filter((_,i)=>!cmd.cards.includes(i));
  p.sent=true;p.revision++;
  b.entries.push({owner:p.id,cards:cards.slice(0,b.pick)});
  if(cmd.bet){
    p.bet=true;p.points--;b.pot++;
    b.entries.push({owner:p.id,cards:cards.slice(b.pick)});
  }
  if(!pending(b).length){
    shuffle(b.entries,b.random);
    b.phase='judge';
  }
  return true;
}

function exchange(b,p,cmd){
  const explain=cmd.type==='explain';
  if(explain?(!b.options.explain||p.explained):(!b.options.trade||!p.points))return false;
  if(!validIndexes(cmd.cards,p.hand.length,1,explain?1:p.hand.length))return false;
  if(explain){p.explained=true;b.exchangeLog.push({id:p.id,card:p.hand[cmd.cards[0]]})}
  else p.points--;
  const old=cmd.cards.map(i=>p.hand[i]);
  for(const index of cmd.cards)p.hand[index]=draw(b,'white');
  b.discard.white.push(...old);
  p.revision++;
  return true;
}

function award(b,wins){
  b.prizes=wins.map((index,k)=>{
    const points=b.options.judge==='rank'?3-k:1+b.pot;
    const owner=b.entries[index].owner;
    participant(b,owner).points+=points;
    return {index,owner,points};
  });
  const best=Math.max(...b.players.map(p=>p.points));
  b.phase='result';
  if(b.finale||b.options.target&&best>=b.options.target)finish(b);
}
function finish(b){
  const best=Math.max(...b.players.map(p=>p.points));
  b.winners=b.players.filter(p=>p.points===best).map(p=>p.id);
  b.finished=true;
}
function judge(b,p,cmd){
  const rule=b.options.judge,entries=b.entries;
  if(!validIndexes(cmd.cards,entries.length,rule==='rank'?Math.min(3,entries.length):1))return false;
  const index=cmd.cards[0];
  if(rule==='vote'){
    if(entries[index].owner===p.id)return false;
    b.votes[p.id]=index;
    if(!pending(b).length){
      const counts=entries.map((_,i)=>Object.values(b.votes).filter(v=>v===i).length);
      const best=Math.max(...counts);
      const tied=counts.flatMap((n,i)=>n===best?[i]:[]);
      award(b,[tied[Math.floor(b.random()*tied.length)]]);
    }
  }else if(rule==='last'){
    if(b.knocked.includes(index))return false;
    b.knocked.push(index);
    if(b.knocked.length===entries.length-1)award(b,[entries.findIndex((_,i)=>!b.knocked.includes(i))]);
  }else award(b,cmd.cards);
  return true;
}

export function moveCah(b,id,cmd){
  const p=participant(b,id);
  if(!p||p.rando||b.finished||!cmd||cmd.stamp!==cahStamp(b,id))return false;
  if(b.phase==='result'){
    if(id!==b.players[0].id)return false;
    if(cmd.type==='finish'){finish(b);return true}
    if(cmd.type==='next'||(cmd.type==='finale'&&b.options.happy)){
      begin(b,cmd.type==='finale');return true;
    }
    return false;
  }
  if(!pending(b).includes(p))return false;
  if(b.phase==='play'){
    if(cmd.type==='exchange'||cmd.type==='explain')return exchange(b,p,cmd);
    return cmd.type==='play'&&play(b,p,cmd);
  }
  if(b.phase==='judge')return cmd.type==='judge'&&judge(b,p,cmd);
  return false;
}

// A fresh per-recipient projection, with no stock, discard, other hands,
// unrevealed answers, ownership markers or private votes in the response.
export function viewCah(b,id){
  const p=participant(b,id),active=cahWaiting(b);
  const result=b.phase==='result',judging=b.phase==='judge';
  const canAct=active.includes(id);
  const score=Object.fromEntries(b.players.map(pl=>[pl.id,pl.points+(!result&&pl.id!==id&&pl.bet?1:0)]));
  const done=b.phase==='play'?entrants(b).filter(p=>p.sent||p.rando).length:
    b.options.judge==='vote'?Object.keys(b.votes).length:b.knocked.length;
  return {phase:b.phase,stamp:cahStamp(b,id),round:b.round,match:b.match,turn:canAct?id:null,
    czar:b.czar,lead:b.lead,score,done,total:b.phase==='play'?entrants(b).length:regular(b).length,
    finale:b.finale,black:b.black,pick:b.pick,
    hand:b.phase==='play'&&canAct?pool(p.hand):[],
    canExplain:!!(canAct&&b.phase==='play'&&b.options.explain&&!p.explained),
    sent:!!p?.sent,log:b.exchangeLog.map(row=>({...row})),
    entries:judging||result?b.entries.map(({cards,owner},i)=>({cards:pool(cards),
      ...(result?{owner}:{}),...(b.options.judge==='vote'&&owner===id?{mine:true}:{}),
      ...(b.knocked.includes(i)?{out:true}:{}),
      ...(result&&b.options.judge==='vote'?{votes:Object.values(b.votes).filter(v=>v===i).length}:{})})):[],
    prizes:result?b.prizes.map(prize=>({...prize})):[],finished:b.finished,winners:pool(b.winners),
    ...(judging&&b.options.judge==='last'?{eliminator:active[0]}:{})};
}

// Bot tastes are stable per seat. Only a public question and the bot's own
// options are examined. A judge receives the same shuffled list as a person.
const topics=[
  /\b(food|eat|taste|chef|lunch|dinner|cook|cake|chocolate|restaurant|mangi\w*|cen[ae]|pranzo|cuoc\w*|cucin\w*|cibo|ristorante|torta|pizza|pasta)\b/i,
  /\b(sex\w*|kiss\w*|bed|wedding|naked|date|lover|wife|husband|lov\w*|sesso|baci\w*|lett[oi]|nozz\w*|matrimonio|amor\w*|amante|moglie|marito|appuntamento)\b/i,
  /\b(family|grand\w*|dad\w*|mom\w*|brother|sister|mother|parents|famigli\w*|nonn[aoie]|papà|mamma|madre|padre|fratello|sorella|genitori)\b/i,
  /\b(boss|office|work|company|tax\w*|job|money|business|company|soldi|capo|denaro|lavor\w*|ufficio|tasse|azienda\w*|paga\w*|euro)\b/i,
  /\b(chat|text|computer|phone|online|internet|app|video|email|bot|photo|digital|foto|telefon\w*|messagg\w*|schermo|microfono|digitale)\b/i,
  /\b(doctor|blood|pain|hurt|sick|die|dead|death|hospital|clin\w*|therapy|medic\w*|salute|sangue|morte|morto|dolore|ospedale|terapia)\b/i,
  /\b(god|pope|church|faith|priest|pray\w*|christ\w*|holy|bible|dio|papa|prete|suora|gesù|chiesa|preghier\w*|sant\w*|bibbia)\b/i,
  /\b(crime|law\w*|police|judge|civil|country|president|court|legge|paese|presidente|giudice|polizia|tribunale|reato|avvocat\w*)\b/i
];
function humor(black,words,id,lang,rng){
  const q=cahPrompt(black,lang),answer=words.map(word=>cahWord(word,lang)).join(' ');
  const taste=Number(id.slice(1))%3;
  const topic=topics.some(r=>r.test(q)&&r.test(answer));
  const size=answer.length/words.length;
  const echo=answer.toLowerCase().split(/\s+/).some(word=>word.length>5&&q.toLowerCase().includes(word));
  return .85*rng()+.44*topic-.45*echo+
    (taste===0?.34*(size<=32):taste===1?.36*(size>42):.35*/\d|[“”«»]|[,!?]/.test(answer));
}
export function botCah(b,id,lang='en',rng=b.random){
  const v=viewCah(b,id);
  if(!v.turn)return null;
  const choosing=b.phase==='play';
  const actions=(choosing?v.hand.map(card=>({cards:[card]})):v.entries).map((row,i)=>({
    i,valid:!row.mine&&!row.out,score:humor(v.black,row.cards,id,lang,rng)
  })).filter(u=>u.valid).sort((a,c)=>c.score-a.score);
  if(!choosing&&b.options.judge==='last')actions.reverse();
  const count=choosing?v.pick:b.options.judge==='rank'?3:1;
  const cards=actions.slice(0,count).map(a=>a.i);
  return {type:choosing?'play':'judge',cards,stamp:v.stamp};
}
