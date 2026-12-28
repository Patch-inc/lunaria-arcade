// A physical card has the index of its cell in the supplied 14 × 8 sheet.
// The two copies of a number have distinct IDs, including after a redraw.
export const unoColor=id=>id%14===13||id>=56&&id%14===0?-1:Math.floor(id/14)%4;
export const unoKind=id=>id%14===13?(id<56?13:14):id>=56&&id%14===0?(id===56?15:16):id%14;
export const unoValue=id=>{const k=unoKind(id);return k<10?k:k<=12?20:k<=14?50:40};
const colorOK=n=>Number.isInteger(n)&&n>=0&&n<=3;
const stamp=b=>[b.match,b.round,b.steps].join('.');
const randomIndex=(b,n)=>Math.floor(b.random()*n);
function shuffle(b,cards){
  for(let i=cards.length-1;i>0;i--){const j=randomIndex(b,i+1);[cards[i],cards[j]]=[cards[j],cards[i]]}
  return cards;
}
const player=(b,id)=>b.players.find(p=>p.id===id);
const partner=(b,id)=>b.options.teams?b.players[(b.players.indexOf(player(b,id))+2)%4].id:null;
function after(b,id,steps=1){
  const n=b.players.length,i=b.players.indexOf(player(b,id));
  return b.players[(i+steps*b.dir+n*2)%n].id;
}
function draw(b,id,n){
  const hand=player(b,id).hand,was=hand.length;
  for(let i=0;i<n;i++){
    if(!b.stock.length&&b.pile.length>1)b.stock=shuffle(b,b.pile.splice(0,b.pile.length-1));
    if(!b.stock.length)break;
    hand.push(b.stock.pop());
  }
  if(hand.length>1&&b.late===id)b.late=null;
  return hand.length-was;
}
function rules(cfg,n){
  if(n<2||n>10||cfg.teams&&n!==4)throw Error('seats');
  return {teams:!!cfg.teams,level:[0,1,2].includes(cfg.level)?cfg.level:1,
    target:[0,100,200,500].includes(cfg.target)?cfg.target:500,
    wild:['swap','mix'].includes(cfg.wild)?cfg.wild:'',
    extra:Array.isArray(cfg.extra)?cfg.extra.slice(0,3).map(v=>v==='all'?'all':'again'):[]};
}
export function unoDeck(options={}){
  return Array.from({length:112},(_,i)=>i).filter(i=>unoKind(i)<15||(i===56?!!options.wild:(options.extra?.length||0)>=i/14-4));
}
export function startUno(seats,options={},unused=null,random=Math.random,previous=null){
  const b={players:seats.map(p=>({id:p.id,hand:[],score:0,miss:null})),options:rules(options,seats.length),
    match:(previous?.match||0)+1,round:0,random,dealer:Math.floor(random()*seats.length)};
  if(new Set(seats.map(p=>p.id)).size!==seats.length)throw Error('seats');
  begin(b);
  return b;
}
function begin(b){
  Object.assign(b,{round:b.round+1,steps:0,dir:1,phase:'play',finished:false,winners:[],points:0,late:null,drawn:null,
    dispute:null,proof:null,passes:0,event:null,pile:[],stock:shuffle(b,unoDeck(b.options))});
  b.players.forEach(p=>{p.hand=[];p.miss=null});
  for(let i=0;i<7;i++)for(const p of b.players)draw(b,p.id,1);
  // Equivalently to repeated reshuffles, select uniformly among non +4 cards.
  const cards=b.stock.filter(i=>unoKind(i)!==14);
  const top=cards[randomIndex(b,cards.length)];
  b.stock.splice(b.stock.indexOf(top),1);b.pile=[top];b.color=unoColor(top);
  const dealer=b.players[b.dealer].id,first=after(b,dealer),kind=unoKind(top);
  b.turn=first;
  if(kind===11){b.dir=-1;b.turn=dealer}
  if(kind===10||kind===12){
    if(kind===12)draw(b,first,2);
    b.turn=after(b,first);
    b.event={type:kind===12?'draw2':'skip',target:first};
  }
  if(b.color===-1)b.phase='opening';
}
export const unoFits=(id,top,color)=>unoColor(id)===-1||unoColor(id)===color||unoKind(id)===unoKind(top);
function finish(b,id){
  b.phase='result';b.turn=b.players[0].id;b.late=null;
  b.winners=id?[id,partner(b,id)].filter(Boolean):[];
  b.points=id?b.players.reduce((sum,p)=>sum+(b.winners.includes(p.id)?0:p.hand.reduce((a,x)=>a+unoValue(x),0)),0):0;
  for(const key of b.winners)player(b,key).score+=b.points;
  b.finished=!!id&&player(b,id).score>=b.options.target;
}
function extra(b,id,card,other){
  const p=player(b,id);
  if(unoKind(card)===15){
    b.late=null;
    if(b.options.wild==='swap'){
      const q=player(b,other);
      [p.hand,q.hand]=[q.hand,p.hand];
      p.miss=q.miss=null;
      b.event={type:'swap',id,target:other};
    }else{
      const cards=shuffle(b,b.players.flatMap(p=>p.hand));
      b.players.forEach(p=>{p.hand=[];p.miss=null});
      const start=b.players.indexOf(p);
      cards.forEach((v,i)=>b.players[(start+i+1)%b.players.length].hand.push(v));
      b.event={type:'mix',id};
    }
  }else if(b.options.extra[card/14-5]==='all'){
    for(const q of b.players)if(q!==p)draw(b,q.id,2);
    b.event={type:'all',id};
  }else{b.turn=id;b.event={type:'again',id}}
}
function targetOK(b,id,card,other){
  return unoKind(card)!==15||b.options.wild!=='swap'||(id!==other&&!!player(b,other));
}
function play(b,p,m){
  const card=m.card,id=p.id,i=p.hand.indexOf(card),k=unoKind(card),col=unoColor(card);
  if(i<0||b.drawn!==null&&b.drawn!==card||!unoFits(card,b.pile.at(-1),b.color))return false;
  if(col<0&&(!colorOK(m.color)||p.hand.length>1&&!targetOK(b,id,card,m.other)))return false;
  const old=b.color,next=after(b,id);
  b.color=col<0?m.color:col;
  p.hand.splice(i,1);b.pile.push(card);b.drawn=null;b.passes=0;
  b.late=p.hand.length===1&&m.uno!==true?id:null;
  b.event={type:p.hand.length===1&&!b.late?'uno':'play',id};
  b.turn=next;
  if(k===11){
    b.dir*=-1;b.turn=b.players.length===2?id:after(b,id);
    b.event={type:b.players.length===2?'skip':'reverse',id,target:next};
  }
  if(k===10||k===12){
    if(k===12)draw(b,next,2);
    b.turn=after(b,next);b.event={type:k===12?'draw2':'skip',id,target:next};
  }
  if(k===14){
    b.phase='challenge';
    b.dispute={id,old,evidence:[...p.hand],illegal:p.hand.some(c=>unoColor(c)===old)};
  }else if(!p.hand.length){if(k===16)extra(b,id,card,m.other);finish(b,id)}
  else if(k>=15)extra(b,id,card,m.other);
  return true;
}
function settle(b){
  const from=b.dispute.id;
  b.proof=null;b.dispute=null;b.phase='play';
  if(!player(b,from).hand.length)finish(b,from);
}
export function moveUno(b,id,m){
  if(!b||!m||m.stamp!==stamp(b)||!player(b,id)||b.finished)return false;
  if(b.late&&(m.type==='uno'||m.type==='catch')){
    if((m.type==='uno')!==(id===b.late))return false;
    const target=b.late;
    if(id!==target)draw(b,target,2);
    b.event={type:m.type,id,target};b.late=null;b.steps++;return true;
  }
  if(id!==b.turn)return false;
  const p=player(b,id),card=b.pile.at(-1);
  if(b.phase==='result'){
    if(m.type!=='next')return false;
    b.dealer=(b.dealer+1)%b.players.length;begin(b);return true;
  }
  if(b.phase==='opening'){
    if(m.type!=='color'||!colorOK(m.color)||!targetOK(b,id,card,m.other))return false;
    b.color=m.color;b.phase='play';
    if(unoKind(card)===15&&b.options.wild==='swap'){extra(b,id,card,m.other);b.turn=after(b,id)}
  }else if(b.phase==='challenge'){
    if(!['accept','challenge'].includes(m.type))return false;
    const {id:from,illegal,evidence,old}=b.dispute;
    const called=m.type==='challenge',guilty=called&&illegal,target=guilty?from:id;
    const count=draw(b,target,called&&!guilty?6:4);
    b.event={type:called?guilty?'guilty':'fair':'accept',id:from,target,count};
    if(called){b.proof={viewer:id,old,hand:evidence,guilty};b.phase='proof'}
    else{b.turn=after(b,id);settle(b)}
    b.late=null;
  }else if(b.phase==='proof'){
    if(m.type!=='ok')return false;
    if(!b.proof.guilty)b.turn=after(b,id);
    settle(b);
  }else if(m.type==='play'){
    if(!play(b,p,m))return false;
  }else if(m.type==='draw'&&b.drawn===null){
    b.late=null;
    const n=draw(b,id,1),picked=p.hand.at(-1);
    b.event={type:'draw',id,count:n};p.miss=b.color;
    b.passes=n?0:b.passes+1;
    if(n&&unoFits(picked,card,b.color))b.drawn=picked;
    else if(b.passes>=b.players.length)finish(b,null);
    else b.turn=after(b,id);
  }else if(m.type==='pass'&&b.drawn!==null){
    b.turn=after(b,id);b.drawn=null;b.event={type:'pass',id};
  }else return false;
  b.steps++;return true;
}
export function unoWaiting(b){return b&&b.phase!=='result'?[b.turn]:[]}
export function viewUno(b,id){
  const result=b.phase==='result';
  return {turn:b.turn,stamp:stamp(b),round:b.round,match:b.match,phase:b.phase,options:b.options,
    top:b.pile.at(-1),color:b.color,dir:b.dir,remaining:b.stock.length||Math.max(0,b.pile.length-1),
    drawn:b.turn===id?b.drawn:null,late:b.late,event:b.event,points:b.points,finished:b.finished,winners:b.winners,
    from:b.dispute?.id,old:b.dispute?.old,...(b.proof?.viewer===id?{proof:b.proof}:{}),
    players:b.players.map(p=>({id:p.id,count:p.hand.length,score:p.score,miss:p.miss,
      ...(p.id===id||result?{hand:[...p.hand]}:{})}))};
}
// Bots use their private projection, public card counts and the last colour
// each neighbour drew on. They cannot read the evidence before challenging.
export function botUno(board,id){
  const b=viewUno(board,id),p=player(b,id),rand=board.random,level=b.options.level;
  const cmd=(type,extra={})=>({type,stamp:b.stamp,...extra});
  if(b.late&&id!==b.late&&rand()<[.25,.78,.97][level])return cmd('catch');
  if(b.phase==='proof')return cmd('ok');
  if(b.phase==='challenge'){
    const q=player(b,b.from);
    return cmd(q.count>0&&rand()<(q.miss===b.old ? .04:Math.min(.62,q.count*.075))?'challenge':'accept');
  }
  const next=player(b,after(b,id)),friend=partner(b,id),ally=next.id===friend;
  const targets=b.players.filter(q=>q.id!==id&&q.id!==friend).sort((a,z)=>a.count-z.count);
  const weights=[0,1,2,3].map(color=>({color,score:rand()+p.hand.filter(c=>unoColor(c)===color).length+
    (level===2&&next.miss===color?(ally?-1:1.2):0)}));
  const color=weights.sort((a,z)=>z.score-a.score)[0].color,other=targets[0].id;
  if(b.phase==='opening')return cmd('color',{color,other});
  const inColor=p.hand.some(c=>unoColor(c)===b.color);
  const possible=p.hand.filter(c=>(b.drawn===null||b.drawn===c)&&unoFits(c,b.top,b.color)&&(unoKind(c)!==14||!inColor));
  if(!possible.length)return cmd(b.drawn===null?'draw':'pass');
  function score(c){
    if(!level)return rand();
    const k=unoKind(c),urgent=next.count<=2&&!ally;
    let v=rand()*3+(unoColor(c)===color?3:0);
    if(k===15&&b.options.wild==='swap')return (p.hand.length-targets[0].count-1)*6;
    if(k>=10&&k<=12||k===14)v+=ally?-6:urgent?24:k===11?1:3;
    if(k>=13)v-=p.hand.length>2?9:0;
    if(level===2&&k<=9)v+=k*.36;
    return v;
  }
  const card=possible.map(card=>({card,score:score(card)})).sort((a,z)=>z.score-a.score)[0].card;
  return cmd('play',{card,color,other,uno:level!==0||rand()>.12});
}