import test from 'node:test';
import assert from 'node:assert/strict';
import {
  italianPokerStart as start,italianPokerMove as move,italianPokerView as view,
  italianPokerBot as bot,italianRank as score,italianCompare,italianCanOpen
} from '../app/src/main/assets/www/italian-poker.mjs';

const cards=s=>s.split(' ').map(str=>'A23456789TJQK'.indexOf(str[0])+'cdhs'.indexOf(str[1])*13);
const ids=n=>Array.from({length:n},(_,i)=>'p'+i);
const total=list=>list.reduce((a,b)=>a+b,0);
const play=(s,type,extra={})=>move(s,s.players[s.turn],{type,...extra});
function verify(s){
  const all=[...s.deck,...s.hands.flat(),...s.discard];
  assert.equal(new Set(all).size,all.length);
  assert.equal(all.length,(15-s.low)*4);
  const current=s.result&&!s.result.unopened?0:total(s.paid)+s.carry;
  assert.equal(current+total(s.stacks),s.players.length*500);
  if(!s.result)assert.ok(Number.isInteger(s.turn));
}
test('Italian draw uses a 24 to 40 card deck and private five-card hands',()=>{
  for(let n=2;n<=6;n++){
    const s=start(ids(n));verify(s);
    assert.equal(s.low,11-n);
    assert.equal(s.deck.length+5*n,16+4*n);
    const v=view(s,'p0');
    assert.equal(v.players[0].cards.length,5);
    assert.ok(v.players.slice(1).every(p=>!p.cards.length&&p.score===null));
    assert.ok(!('deck' in v));
    v.players[0].cards.pop();
    assert.equal(s.hands[0].length,5);
  }
  assert.throws(()=>start(ids(1)));assert.throws(()=>start(ids(7)));
});
test('Italian ranks respect the low ace, flush above full, suit ties and low straight flush exception',()=>{
  const wins=(a,b)=>assert.ok(italianCompare(score(cards(a),7),score(cards(b),7),7)>0);
  wins('7c Jc Tc 8c Ac','9d 9c 9s As Ad');
  wins('7h Jh Th 8h Kh','As Ks Js 9s Ts');
  wins('As 7s 8s 9s Ts','Ah Kh Qh Jh Th');
  wins('Ah Kh Qh Jh Th','Ac 7c 8c 9c Tc');
  wins('Ad Kd Qd Jd Td','As 7s 8s 9s Ts');
  wins('8d 9d Td Jd Qd','As 7s 8s 9s Ts');
  wins('Ah Kh Qh Jh Th','8d 9d Td Jd Qd');
  wins('8d 9d Td Jd Qd','8c 9c Tc Jc Qc');
  wins('Jh Ts 9s 8s 7d','Ac 7s 8s 9c Td');
  wins('7c 7s 8d 8h Ah','7h 7d 8c 8s Ad');
  assert.equal(score(cards('Ac 9c Tc Jh Qh'),9)[0],4);
});
test('The spade exception tracks the lowest card from heads-up to six players',()=>{
  for(let low=5;low<=9;low++){
    const minimum=score([39,39+low-1,39+low,39+low+1,39+low+2],low);
    const maximum=score(cards('Ah Kh Qh Jh Th'),low);
    assert.ok(italianCompare(minimum,maximum,low)>0);
    assert.ok(italianCompare(maximum,minimum,low)<0);
  }
});
const minimum='As 7s 8s 9s Ts',medium='8d 9d Td Jd Qd',maximum='Ah Kh Qh Jh Th';
const ordinary='7c 8c 9c Qc Kc';
function showdown(hands,{paid=[30,30,30,30],folded=[],dealer=0}={}){
  const s=start(ids(4));
  const deck=[...s.deck,...s.hands.flat()];
  s.hands=hands.map(cards);
  s.deck=deck.filter(c=>!s.hands.flat().includes(c));
  s.dealer=dealer;s.paid=paid;
  s.stacks=paid.map(n=>n<30?0:500-n);
  // A short ante is all-in. The remaining chips belong to an active player.
  const last=s.stacks.findIndex((n,i)=>n>0&&!folded.includes(i));
  s.stacks[last]+=2000-total(s.stacks)-total(paid);
  for(const i of folded)s.folded[i]=true;
  s.phase='last';s.pending=[last];s.turn=last;
  verify(s);play(s,'check');verify(s);
  return s.result.wins;
}
test('Three conflicting straight flushes split independently of seating order',()=>{
  for(const [a,b,c] of [[minimum,medium,maximum],[medium,maximum,minimum],[maximum,minimum,medium]]){
    for(const seats of [[a,b,c],[a,c,b]]){
      assert.deepEqual(showdown([...seats,ordinary]),[40,40,40,0]);
    }
  }
  assert.deepEqual(showdown([minimum,medium,maximum,'7c 8c 9c Tc Jc']),[40,40,40,0]);
  assert.deepEqual(showdown([minimum,medium,maximum,ordinary],{folded:[1]}),[120,0,0,0]);
});
test('Side pots resolve the cycle afresh and odd chips go left of the dealer',()=>{
  const hands=[minimum,medium,maximum,ordinary];
  assert.deepEqual(showdown(hands,{paid:[10,30,30,30]}),[13,14,73,0]);
  assert.deepEqual(showdown(hands,{paid:[30,10,30,30],dealer:2}),[74,13,13,0]);
  assert.deepEqual(showdown(hands,{paid:[30,30,10,30],dealer:1}),[13,73,14,0]);
});
test('Opening escalates J Q K after a passed hand and the pot survives',()=>{
  const good=(str,min)=>italianCanOpen(cards(str),7,min);
  assert.ok(good('Jd Jh Ts 9s Ad',11));
  assert.ok(!good('Jd Jh Ts 9s Ad',12));
  assert.ok(good('7h 8h 9h Th 9d',13));
  assert.ok(!good('Ah Kh Qh Jh 8c',11));
  let s=start(ids(4));
  for(let i=0;i<4;i++){
    assert.equal(s.minimum,Math.min(11+i,13));
    for(let n=0;n<4;n++)play(s,'check');
    assert.ok(s.result.unopened);
    verify(s);s=start(ids(4),s);
    assert.equal(s.carry,(i+1)*40);verify(s);
  }
});
test('Italian exchanges reject foreign cards, changing five, duplicates and extra actions',()=>{
  const s=start(ids(6));s.phase='draw';
  const original=s.hands.map(h=>h.slice());
  for(const drop of [s.hands[s.turn],[s.hands[s.turn][0],s.hands[s.turn][0]],[-1]]){
    const pre=structuredClone(s);
    assert.throws(()=>play(s,'draw',{cards:drop}));assert.deepEqual(s,pre);
  }
  for(let i=0;i<6;i++)play(s,'draw',{cards:s.hands[s.turn].slice(0,4)});
  assert.equal(s.phase,'last');verify(s);
  for(const [i,hand] of s.hands.entries()){
    assert.equal(hand.length,5);assert.equal(hand.filter(c=>original[i].includes(c)).length,1);
  }
  assert.throws(()=>play(s,'draw',{cards:[]}));
  for(let i=0;i<6;i++)play(s,'check');
  assert.ok(s.result.show);verify(s);
});
test('Side pots, folded hands and short all-ins retain chip ownership',()=>{
  const s=start(ids(3));
  s.phase='last';s.pending=[0];s.turn=0;
  s.hands=[cards('Ah Kh Qh Jh Th'),cards('Jc Jd Js Ac As'),cards('Td Tc 8c Qs Ks')];
  s.stacks=[0,1250,0];s.paid=[50,100,100];
  play(s,'check');
  assert.deepEqual(s.result.wins,[150,100,0]);
  assert.equal(s.matchDone,false);
  const s2=start(ids(2));s2.phase='last';
  play(s2,'raise');play(s2,'fold');
  assert.equal(s2.result.show,false);
  assert.deepEqual(view(s2,'p0').players[1].cards,[]);verify(s2);
});
test('Bots draw sensibly and every simulated turn is legal through a complete tournament',()=>{
  const sample=str=>bot({actions:{draw:true},low:7,me:0,players:[{cards:cards(str)}]}).cards;
  assert.equal(sample('Ad Ah Ac As 8s').length,0);
  assert.deepEqual(sample('Ad Ah Ac Js 8s'),cards('Js 8s'));
  assert.equal(sample('Ad Ah Qc Qs 8s').length,1);
  for(const n of [2,3,4,5,6]){
    let s=start(ids(n));
    for(let step=0;step<5000&&!s.matchDone;step++){
      if(s.result)s=start(ids(n),s);
      const id=s.players[s.turn],v=view(s,id);
      const action=bot(v);
      move(s,id,action);verify(s);
    }
    assert.ok(s.matchDone);assert.equal(Math.max(...s.stacks),500*n);
  }
});
