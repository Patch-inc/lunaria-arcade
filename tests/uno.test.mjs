import test from 'node:test';
import assert from 'node:assert/strict';
import {
  unoColor,unoKind,unoValue,unoDeck,unoFits,startUno,viewUno,moveUno,unoWaiting,botUno
} from '../app/src/main/assets/www/uno-core.mjs';
import {unoSession} from '../app/src/main/assets/www/uno-session.mjs';

const seats=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Test '+i}));
function random(seed=87){
  let x=seed;
  return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
}
const hands=b=>b.players.map(p=>p.hand);
const counts=b=>hands(b).map(h=>h.length);
const stamp=b=>viewUno(b,'p0').stamp;
const act=(b,id,type,data={})=>moveUno(b,id,{stamp:stamp(b),type,...data});
const play=(b,card,props={})=>act(b,b.turn,'play',{card,...props});
const full={wild:'swap',extra:['again','all','again']};
function conserved(b){
  const cards=[...b.stock,...b.pile,...hands(b).flat()];
  assert.deepEqual(cards.sort((x,y)=>x-y),unoDeck(b.options));
}
// Stack only the specified cards. Keep the rest of the physical deck
// intact so draws, penalties, and scores can be checked exactly.
function table(cards,{top=5,stock=[],options={},dir=1}={}){
  const b=startUno(seats(cards.length),options,null,random());
  b.players.forEach((p,i)=>{p.hand=[...cards[i]]});
  const visible=new Set([...cards.flat(),top,...stock]);
  Object.assign(b,{turn:'p0',phase:'play',dir,color:unoColor(top),event:null,pile:[top],
    stock:[...unoDeck(b.options).filter(c=>!visible.has(c)),...stock.slice().reverse()]});
  conserved(b);
  return b;
}
// This shuffle makes only self-swaps. Pick the opening card uniformly
// from non-+4 cards left in stock by addressing one of its possible slots.
function openingRandom(n,card,options={}){
  const deck=unoDeck(options),pool=deck.slice(0,-7*n).filter(id=>unoKind(id)!==14);
  assert.ok(pool.includes(card));
  let i=0;
  return ()=>++i===1?0:i<=deck.length?.999999:(pool.indexOf(card)+.5)/pool.length;
}
const openOn=(card,options={})=>startUno(seats(4),options,null,openingRandom(4,card,options));

test('UNO decks retain physical duplicates, four colours, exact wild counts and point values',()=>{
  const deck=unoDeck();
  assert.equal(deck.length,108);
  for(let col=0;col<4;col++){
    const cards=deck.filter(id=>unoColor(id)===col);
    assert.equal(cards.length,25);
    for(let k=0;k<=12;k++)assert.equal(cards.filter(id=>unoKind(id)===k).length,k===0?1:2);
  }
  for(const k of [13,14])assert.equal(deck.filter(id=>unoKind(id)===k).length,4);
  for(let i=0;i<4;i++){
    const extra=full.extra.slice(0,i);
    assert.equal(unoDeck({extra}).length,108+i);
    for(const wild of ['swap','mix'])assert.equal(unoDeck({extra,wild}).length,109+i);
  }
  assert.deepEqual([0,5,9,10,11,12,13,69,56,70,84,98].map(unoValue),[0,5,9,20,20,20,50,50,40,40,40,40]);
  for(const opts of [{},full]){
    for(const n of [2,4,8,10]){
      const b=startUno(seats(n),opts,null,random());
      assert.equal(b.options.target,500);
      assert.equal(b.pile.length,1);
      assert.notEqual(unoKind(b.pile[0]),14);
      assert.equal(counts(b).reduce((a,c)=>a+c),7*n+(unoKind(b.pile[0])===12?2:0));
      conserved(b);
    }
  }
  assert.throws(()=>startUno(seats(1)),/seats/);
  assert.throws(()=>startUno(seats(11)),/seats/);
  assert.throws(()=>startUno(seats(3),{teams:true}),/seats/);
  assert.throws(()=>startUno([{id:'a'},{id:'a'}]),/seats/);
});

test('UNO initial skip, reverse, +2, plain wild, swap, shuffle and custom wild',()=>{
  assert.equal(openOn(3).turn,'p1');
  assert.equal(openOn(10).turn,'p2');
  const reverse=openOn(11);
  assert.equal(reverse.dir,-1);
  assert.equal(reverse.turn,'p0');
  const draw=openOn(12);
  assert.equal(draw.turn,'p2');
  assert.deepEqual(counts(draw),[7,9,7,7]);
  for(const [card,options] of [[13,{}],[56,{wild:'mix'}],[70,{extra:['all']}]]){
    const b=openOn(card,options),original=structuredClone(hands(b));
    assert.equal(b.phase,'opening');
    assert.equal(act(b,'p0','color',{color:3}),false);
    assert.equal(act(b,'p1','color',{color:4}),false);
    assert.equal(act(b,'p1','color',{color:2}),true);
    assert.equal(b.phase,'play');
    assert.equal(b.turn,'p1');
    assert.equal(b.color,2);
    assert.deepEqual(hands(b),original);
    conserved(b);
  }
  const b=openOn(56,{wild:'swap'}),before=structuredClone(hands(b));
  assert.equal(act(b,'p1','color',{color:2,other:'p1'}),false);
  assert.ok(act(b,'p1','color',{color:2,other:'p3'}));
  assert.deepEqual(hands(b),[before[0],before[3],before[2],before[1]]);
  assert.equal(b.turn,'p2');
  assert.equal(b.color,2);
  conserved(b);
});

test('UNO checks card identity, colour, number or symbol, timing and one action per stamp',()=>{
  assert.equal(unoFits(19,5,0),true);
  assert.equal(unoFits(21,5,0),false);
  assert.equal(unoFits(21,13,1),true);
  assert.equal(unoFits(24,10,0),true);
  const b=table([[19,21,13],[22,3],[2,1]]);
  const old=stamp(b),before=JSON.stringify(b);
  assert.equal(act(b,'p1','play',{card:3}),false);
  assert.equal(play(b,3),false);
  assert.equal(play(b,21),false);
  assert.equal(play(b,[19,13]),false);
  assert.equal(play(b,13,{color:'2'}),false);
  assert.equal(act(b,'p0','pass'),false);
  assert.equal(JSON.stringify(b),before);
  assert.ok(play(b,19));
  assert.equal(b.color,1);
  assert.equal(b.turn,'p1');
  assert.equal(act(b,'p1','play',{stamp:old,card:22}),false);
  assert.ok(play(b,22,{uno:true}));
  assert.equal(b.late,null);
  conserved(b);
});

test('UNO voluntary draw allows only that physical card, then play or pass; no playable draw ends turn',()=>{
  for(const type of ['play','pass']){
    const b=table([[6,7],[20,21]],{stock:[62]});
    assert.ok(act(b,'p0','draw'));
    assert.equal(viewUno(b,'p0').drawn,62);
    assert.equal(viewUno(b,'p1').drawn,null);
    assert.equal(act(b,'p0','draw'),false);
    assert.equal(play(b,6),false);
    assert.ok(act(b,'p0',type,{card:62}));
    assert.equal(b.turn,'p1');
    assert.equal(b.drawn,null);
    assert.deepEqual(hands(b)[0],type==='play'?[6,7]:[6,7,62]);
    conserved(b);
  }
  const b=table([[6],[20]],{stock:[31]});
  assert.ok(act(b,'p0','draw'));
  assert.equal(b.turn,'p1');
  assert.deepEqual(hands(b)[0],[6,31]);
});

test('UNO two-seat action cards return the turn, force penalties and prohibit stacking',()=>{
  for(const card of [10,11,12,69]){
    const b=table([[card,20],[26,83]],{stock:[1,2,3,4]});
    assert.ok(play(b,card,{uno:true,color:2}));
    if(card===69){
      assert.equal(play(b,83,{color:1}),false);
      assert.ok(act(b,'p1','accept'));
    }
    assert.equal(b.turn,'p0');
    assert.equal(act(b,'p1','play',{card:26}),false);
    assert.equal(hands(b)[1].length,card===12?4:card===69?6:2);
    conserved(b);
  }
  const b=table([[11,4],[12],[13],[3]]);
  assert.ok(play(b,11,{uno:true}));
  assert.equal(b.dir,-1);
  assert.equal(b.turn,'p3');
});

test('UNO +4 compares the previous colour only; the hand is disclosed solely to the challenger',()=>{
  for(const guilty of [true,false]){
    // 19 matches the number on top, but not its colour. A plain wild
    // also does not invalidate +4. The red 6 does.
    const extra=guilty?6:13;
    const b=table([[69,19,extra],[17,18],[3,4]],{stock:[21,22,23,24,25,26]});
    assert.ok(play(b,69,{color:1}));
    assert.equal(b.phase,'challenge');
    for(const {id} of b.players){
      const v=viewUno(b,id);
      for(const field of ['dispute','proof','evidence','stock','pile'])assert.equal(field in v,false);
      assert.deepEqual(v.players.filter(p=>p.hand).map(p=>p.id),[id]);
    }
    assert.equal(act(b,'p2','challenge'),false);
    assert.ok(act(b,'p1','challenge'));
    assert.equal(b.phase,'proof');
    const proof=viewUno(b,'p1').proof;
    assert.equal(proof.guilty,guilty);
    assert.equal(proof.old,0);
    assert.deepEqual(proof.hand,[19,extra]);
    assert.equal(viewUno(b,'p2').proof,undefined);
    assert.equal(viewUno(b,'p0').proof,undefined);
    assert.deepEqual(counts(b),guilty?[6,2,2]:[2,8,2]);
    assert.equal(act(b,'p2','ok'),false);
    assert.ok(act(b,'p1','ok'));
    assert.equal(b.phase,'play');
    assert.equal(b.turn,guilty?'p1':'p2');
    assert.equal(viewUno(b,'p1').proof,undefined);
    conserved(b);
  }
});

test('UNO call is repeatable and penalty window closes at the next move',()=>{
  const b=table([[6,8],[9,21],[4,2]],{stock:[7,3]});
  assert.ok(play(b,6));
  assert.equal(b.late,'p0');
  assert.equal(act(b,'p0','catch'),false);
  assert.equal(act(b,'p1','uno'),false);
  assert.ok(act(b,'p2','catch'));
  assert.deepEqual(hands(b)[0],[8,7,3]);
  assert.equal(act(b,'p1','catch'),false);
  assert.ok(play(b,9));
  assert.ok(act(b,'p1','uno'));
  assert.equal(b.late,null);
  assert.ok(play(b,4));
  assert.equal(b.late,'p2');
  assert.ok(act(b,'p0','draw'));
  assert.equal(act(b,'p1','catch'),false);
  conserved(b);
  const again=table([[8],[23]],{stock:[6]});
  assert.ok(act(again,'p0','draw'));
  assert.ok(play(again,6));
  assert.equal(again.late,'p0');
});

test('UNO hand exchange and shuffle: skip further plays, redistribute clockwise even in reverse, win when last',()=>{
  const b=table([[56,8,7],[20],[21,22]],{options:{wild:'swap'}});
  for(const other of [null,'p0','outside'])assert.equal(play(b,56,{color:3,other}),false);
  assert.ok(play(b,56,{color:3,other:'p1'}));
  assert.equal(b.turn,'p1');
  assert.equal(b.color,3);
  assert.deepEqual(hands(b),[[20],[8,7],[21,22]]);
  conserved(b);
  const mix=table([[56,8,7],[20],[21,22,23],[30,31,32,33,34]],{options:{wild:'mix'},dir:-1});
  assert.ok(play(mix,56,{color:2}));
  assert.deepEqual(counts(mix),[2,3,3,3]);
  assert.equal(mix.turn,'p3');
  assert.equal(mix.dir,-1);
  conserved(mix);
  for(const wild of ['swap','mix']){
    const last=table([[56],[20],[21,22]],{options:{wild}});
    assert.ok(play(last,56,{color:1}));
    assert.equal(last.phase,'result');
    assert.deepEqual(hands(last),[[],[20],[21,22]]);
    assert.equal(last.points,21);
    conserved(last);
  }
});

test('UNO custom cards retain separate effects and include the final draw penalty',()=>{
  const b=table([[70,84,8],[9],[29]],{options:full,stock:[1,2,3,4]});
  assert.ok(play(b,70,{color:2}));
  assert.equal(b.turn,'p0');
  assert.equal(b.color,2);
  assert.ok(play(b,84,{color:3,uno:true}));
  assert.equal(b.turn,'p1');
  assert.deepEqual(hands(b),[[8],[9,1,2],[29,3,4]]);
  conserved(b);
  const last=table([[84],[9],[29]],{options:full,stock:[1,2,3,4]});
  assert.ok(play(last,84,{color:2}));
  assert.equal(last.phase,'result');
  assert.equal(last.points,20);
  assert.deepEqual(counts(last),[0,3,3]);
  conserved(last);
});

test('UNO scoring includes final +2, +4 and a failed last-card challenge before showing the result',()=>{
  for(const [card,response,points] of [[12,null,12],[69,'accept',19],[69,'challenge',32]]){
    const b=table([[card],[9]],{options:{target:0},stock:[1,2,3,4,6,7]});
    assert.ok(play(b,card,{color:2}));
    if(response){
      assert.equal(b.phase,'challenge');
      assert.ok(act(b,'p1',response));
      if(response==='challenge')assert.ok(act(b,'p1','ok'));
    }
    assert.equal(b.phase,'result');
    assert.equal(b.points,points);
    assert.equal(b.finished,true);
    assert.equal(b.players[0].score,points);
    assert.deepEqual(unoWaiting(b),[]);
    assert.ok(viewUno(b,'p0').players.every(p=>p.hand));
    assert.equal(act(b,'p0','next'),false);
    conserved(b);
  }
});

test('UNO opposite partners share only rival points, one next-round command, one match award',()=>{
  const b=table([[6],[9,13,10],[14,27,83],[69,7]],{options:{teams:true,target:500}});
  assert.ok(play(b,6));
  assert.equal(b.points,136);
  assert.deepEqual(b.winners,['p0','p2']);
  assert.deepEqual(b.players.map(p=>p.score),[136,0,136,0]);
  assert.equal(b.finished,false);
  const dealer=b.dealer,old=stamp(b);
  assert.equal(act(b,'p1','next'),false);
  assert.ok(act(b,'p0','next'));
  assert.equal(b.dealer,(dealer+1)%4);
  assert.equal(b.round,2);
  assert.equal(act(b,'p0','next',{stamp:old}),false);
  assert.deepEqual(b.players.map(p=>p.score),[136,0,136,0]);
  conserved(b);
  const won=table([[6],[9,13,10],[14,27,83],[69,7]],{options:{teams:true,target:100}});
  assert.ok(play(won,6));
  assert.equal(won.finished,true);
  const next=startUno(seats(4),won.options,null,random(),won);
  assert.equal(next.match,won.match+1);
  assert.deepEqual(next.players.map(p=>p.score),[0,0,0,0]);
  assert.equal(act(next,next.turn,'draw',{stamp:stamp(won)}),false);
});

test('UNO recycling leaves the top discard in place, honours partial penalties and resolves exhausted stock',()=>{
  const b=table([[6,7],[9]]);
  b.pile=[...b.stock,5];
  b.stock=[];
  assert.ok(act(b,'p0','draw'));
  assert.deepEqual(b.pile,[5]);
  assert.deepEqual(counts(b),[3,1]);
  conserved(b);
  const dry=table([[12,7],[9]]);
  dry.players[1].hand.push(...dry.stock.splice(0));
  assert.ok(play(dry,12,{uno:true}));
  assert.equal(hands(dry)[1].at(-1),5);
  assert.equal(dry.pile.at(-1),12);
  assert.equal(dry.turn,'p0');
  conserved(dry);
  assert.ok(act(dry,'p0','draw'));
  assert.ok(act(dry,'p1','draw'));
  assert.equal(dry.phase,'result');
  assert.equal(dry.points,0);
  assert.deepEqual(dry.winners,[]);
  conserved(dry);
});

test('UNO bots use public information and complete 2, 4, 8 and 10-seat rounds at every level',()=>{
  const a=table([[69,6,20],[3,4],[12,17]],{options:{level:2}});
  const z=table([[69,6,20],[8,18],[19,27]],{options:{level:2}});
  assert.deepEqual(botUno(a,'p0'),botUno(z,'p0'));
  assert.equal(botUno(a,'p0').card,6);
  for(let level=0;level<3;level++)for(const n of [2,4,8,10]){
    for(const [index,config] of [{},full,{...full,wild:'mix'}].entries()){
      const opts={...config,teams:n===4,level,target:0};
      const b=startUno(seats(n),opts,null,random(100*level+10*n+index));
      for(let i=0;i<2000&&b.phase!=='result';i++){
        const [id]=unoWaiting(b);
        const command=botUno(b,id);
        assert.ok(moveUno(b,id,command),JSON.stringify({n,level,index,id,phase:b.phase,command}));
        if(i%20===0)conserved(b);
      }
      assert.equal(b.phase,'result');
      assert.equal(b.finished,true);
      assert.equal(b.winners.length,n===4?2:1);
      conserved(b);
    }
  }
});
