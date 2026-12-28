import test from 'node:test';
import assert from 'node:assert/strict';
import {bjValue, createBJ, nextBJ, actBJ, viewBJ, restoreBJ, blackjackBot} from '../app/src/main/assets/www/blackjack.mjs';

const ids = ['Ada', 'Bea'];
const first = t => t.seats[0].hands[0];
let seed = 715827;
function random(limit) {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  return Math.floor(seed / 4294967296 * limit);
}
function deal(sequence, who = ['Ada']) {
  const t = createBJ(who,random);
  const deck = t.shoe.slice();
  for (const card of sequence) {
    const pos = deck.indexOf(card);
    assert.notEqual(pos, -1);
    deck.splice(pos, 1);
  }
  t.shoe = [...deck, ...sequence.slice().reverse()];
  return nextBJ(t);
}
test('one to eight distinct seats', () => {
  for (const invalid of [[], ['x','x'], Array.from({length:9},(_,i)=>String(i))]) assert.throws(()=>createBJ(invalid,random));
  assert.equal(createBJ(Array.from({length:8},(_,i)=>String(i)), random).seats.length, 8);
});
test('six standard packs; production RNG survives a JSON round trip', () => {
  const t = createBJ(ids); assert.equal(t.shoe.length, 312);
  for (let c=0; c<52; c++) assert.equal(t.shoe.filter(v=>v===c).length, 6);
  const saved = JSON.parse(JSON.stringify(t)); saved.shoe = saved.shoe.slice(0,78);
  assert.ok(nextBJ(saved).shoeNo === 2);
});
test('multiple aces count as one or eleven without a false bust', () => {
  assert.deepEqual(bjValue([0,13,8]), {total:21,soft:true});
  assert.deepEqual(bjValue([0,13,8,10]), {total:21,soft:false});
});
test('initial deal follows seat order; view reveals only the upcard', () => {
  const t=deal([1,2,3,4,5,6],ids), v=viewBJ(t,'Bea');
  assert.deepEqual(v.actions,[]); assert.deepEqual(v.dealer,[3,null]);
  assert.deepEqual(v.dealerValue,{total:4,soft:false}); assert.ok(!('shoe' in v));
  assert.deepEqual(v.seats.map(s=>s.hands[0].cards),[[1,4],[2,5]]);
  v.seats[0].hands[0].cards[0]=51; assert.equal(first(t).cards[0],1);
  const before=JSON.stringify(t); assert.throws(()=>actBJ(t,'Bea','hit')); assert.equal(JSON.stringify(t),before);
});
test('natural against ordinary hand scores one and a half',()=>{
  const t=deal([0,8,9,7]); assert.equal(t.phase,'result'); assert.equal(first(t).result,'blackjack'); assert.equal(t.seats[0].score,1.5);
});
test('dealer peek settles a natural and a tied natural before any action',()=>{
  const loss=deal([8,0,7,12]), tie=deal([0,13,9,12]);
  assert.equal(first(loss).result,'loss'); assert.deepEqual(viewBJ(loss,'Ada').actions,[]);
  assert.equal(first(tie).result,'push'); assert.equal(tie.seats[0].score,0);
});
test('bank stands on soft 17',()=>{
  const t=deal([9,0,8,5,12]); actBJ(t,'Ada','stand');
  assert.deepEqual(t.dealer,[0,5]); assert.equal(first(t).result,'win');
});
test('no double after a hit; two aces stay live',()=>{
  const t=deal([0,8,13,5,4]); actBJ(t,'Ada','hit'); assert.equal(bjValue(first(t).cards).total,17);
  assert.ok(!viewBJ(t,'Ada').actions.includes('double')); assert.throws(()=>actBJ(t,'Ada','double'));
});
test('split aces get one card each; split 21 is an ordinary win',()=>{
  const t=deal([0,8,13,7,9,12]); actBJ(t,'Ada','split'); assert.equal(t.phase,'result');
  assert.deepEqual(t.seats[0].hands.map(h=>[h.cards.length,h.result,h.points]),[[2,'win',1],[2,'win',1]]);
  assert.equal(t.seats[0].score,2); assert.throws(()=>actBJ(t,'Ada','stand'));
});
test('split deals both hands, then a double draws only for the active hand',()=>{
  const t=deal([7,8,20,7,33,1,2]); actBJ(t,'Ada','split');
  assert.deepEqual(t.seats[0].hands.map(h=>h.cards),[[7,33],[20,1]]);
  actBJ(t,'Ada','double',0); assert.equal(t.hi,1);
  assert.deepEqual(t.seats[0].hands.map(h=>h.cards),[[7,33,2],[20,1]]);
  assert.throws(()=>actBJ(t,'Ada','hit',0));
  actBJ(t,'Ada','stand',1); assert.equal(t.seats[0].delta,1);
});
test('a hit reaching 21 or going bust never adds a card to the waiting hand',()=>{
  for(const draw of [4,9]) {
    const t=deal([7,8,20,7,33,1,draw,3]); actBJ(t,'Ada','split',0);
    const second=[...t.seats[0].hands[1].cards]; actBJ(t,'Ada','hit',0);
    assert.deepEqual(t.seats[0].hands[1].cards,second); assert.equal(t.hi,1);
    assert.throws(()=>actBJ(t,'Ada','hit',0)); actBJ(t,'Ada','hit',1);
    assert.equal(t.seats[0].hands[0].cards.length,3); assert.equal(t.seats[0].hands[1].cards.length,3);
  }
});
test('saved 1.4 split hands are repaired exactly once',()=>{
  const t=deal([7,8,20,7,33,1]); actBJ(t,'Ada','split');
  t.shoe.push(t.seats[0].hands[1].cards.pop());const count=t.shoe.length;
  assert.ok(restoreBJ(t));assert.equal(t.shoe.length,count-1);assert.equal(restoreBJ(t),false);
  assert.equal(t.hi,0);assert.deepEqual(t.seats[0].hands[1].cards,[20,1]);
});
test('next round retains current shoe and scores, allows a new seat',()=>{
  const t=deal([9,7,8,8,4,5,6,2,3,4]); assert.throws(()=>nextBJ(t)); actBJ(t,'Ada','stand');
  const points=t.seats[0].score, n=t.shoe.length, shoeNo=t.shoeNo;
  nextBJ(t,['Ada','Bea']); assert.equal(t.shoeNo,shoeNo); assert.ok(t.shoe.length<=n-6); assert.equal(t.seats[0].score,points);
});
test('cut card reshuffles before a new round',()=>{
  const t=deal([9,7,8,8]); actBJ(t,'Ada','stand'); const no=t.shoeNo;
  t.shoe=t.shoe.slice(0,t.cut); nextBJ(t); assert.equal(t.shoeNo,no+1);
});
test('400 full-table rounds never exhaust the shoe or reveal the hole card during play',()=>{
  const who=Array.from({length:8},(_,i)=>'p'+i), t=createBJ(who,random);
  for(let i=0;i<400;i++) {
    nextBJ(t); const number=t.shoeNo; let turns=0;
    while(t.phase==='playing') {
      const v=viewBJ(t,t.seats[t.si].id), h=t.seats[t.si].hands[t.hi];
      assert.equal(v.dealer[1],null);
      const move=v.actions.includes('split')?'split':bjValue(h.cards).total<12?(v.actions.includes('double')&&random(3)===0?'double':'hit'):'stand';
      actBJ(t,v.turn,move); assert.ok(++turns<100); assert.equal(t.shoeNo,number);
    }
    assert.ok(t.shoe.every(Number.isInteger));
    for(const s of t.seats) for(const h of s.hands) {assert.ok(h.cards.every(Number.isInteger));assert.ok(h.done&&h.result);}
  }
  assert.ok(t.shoeNo>1);
});

test('three successive splits produce four independent hands and no fifth',()=>{
  const t=deal([7,5,20,8,33,1,46,2,7,3,4]);
  for(let i=0;i<3;i++){
    assert.ok(viewBJ(t,'Ada').actions.includes('split'));
    actBJ(t,'Ada','split',0);
  }
  const v=viewBJ(t,'Ada');
  assert.equal(v.seats[0].hands.length,4);
  assert.equal(v.handIndex,0);
  assert.ok(!v.actions.includes('split'));
  const waiting=v.seats[0].hands.slice(1).map(h=>h.cards);
  actBJ(t,'Ada','hit',0);
  assert.deepEqual(viewBJ(t,'Ada').seats[0].hands.slice(1).map(h=>h.cards),waiting);
  assert.throws(()=>actBJ(t,'Ada','hit',2));
});
test('split aces stop after one card each even when an ace is dealt again',()=>{
  const t=deal([0,5,13,8,26,39]);
  actBJ(t,'Ada','split',0);
  assert.equal(t.phase,'result');
  assert.deepEqual(t.seats[0].hands.map(h=>h.cards),[[0,26],[13,39]]);
});
test('blackjack bot acts on its own active hand against the public upcard',()=>{
  for(const [seq,type] of [[[7,9,20,5],'split'],[[4,5,5,3],'double'],[[0,6,6,2],'stand']]){
    const v=viewBJ(deal(seq),'Ada');
    assert.deepEqual(blackjackBot(v),{type,handIndex:0});
  }
});
