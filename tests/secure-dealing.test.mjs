import test from 'node:test';
import assert from 'node:assert/strict';
import {shuffleInPlace,randomIndex,secureUnit,shuffledDeck} from '../app/src/main/assets/www/deck.mjs';
import {startUno,viewUno} from '../app/src/main/assets/www/uno-core.mjs';
import {startCah,viewCah} from '../app/src/main/assets/www/cah-core.mjs';
import {localCah} from '../app/src/main/assets/www/cah-session.mjs';
import {localUno} from '../app/src/main/assets/www/uno-session.mjs';
import {pokerStart,pokerView} from '../app/src/main/assets/www/poker.mjs';
import {italianPokerStart,italianPokerView} from '../app/src/main/assets/www/italian-poker.mjs';
import {createBJ,nextBJ,viewBJ} from '../app/src/main/assets/www/blackjack.mjs';
import {canastaStart,canastaView} from '../app/src/main/assets/www/canasta.mjs';
import {startBurraco,burracoView} from '../app/src/main/assets/www/burraco.mjs';
import {rummyStart,rummyView} from '../app/src/main/assets/www/rummy.mjs';
import {startItalian,italianView} from '../app/src/main/assets/www/italian-cards.mjs';
import {dealPatience} from '../app/src/main/assets/www/patience-core.mjs';
import {newMatch,startTurn,starter} from '../app/src/main/assets/www/giri-core.mjs';

const ids=['p0','p1','p2','p3'], seats=ids.map(id=>({id}));
test('integer rejection discards the incomplete upper tail even for 2^31+1 and accepts exact divisors',async t=>{
  const d=await import('../app/src/main/assets/www/deck.mjs?forced-tail');
  let calls=0;
  t.mock.method(globalThis.crypto,'getRandomValues',arr=>{
    calls++;
    arr.set([0xffffffff,0xfffffffe,0xffffffff,0xfffffffa,19,0xffffffff,0x80000001,0x80000000,0xffffffff,0xffffffff]);
    return arr;
  });
  assert.equal(d.randomIndex(3),2);
  assert.equal(d.randomIndex(10),9);
  assert.equal(d.randomIndex(0x80000001),0x80000000);
  assert.equal(d.randomIndex(16),15);
  assert.equal(d.randomIndex(2**32),0xffffffff);
  assert.equal(calls,1);
  for(const n of [0,-1,Infinity,NaN,2**32+1,2.1])assert.throws(()=>randomIndex(n),/invalid_limit/);
  assert.throws(()=>shuffleInPlace([1,2],()=>2),/invalid_rng/);
  assert.deepEqual(shuffledDeck(1,0),[]);
});
test('native randomness unavailable never becomes a clock or Math.random shuffle',async t=>{
  const source=await import('../app/src/main/assets/www/deck.mjs?unavailable');
  t.mock.method(globalThis.crypto,'getRandomValues',()=>{throw Error('rng unavailable')});
  assert.throws(()=>source.shuffledDeck(),/rng unavailable/);
  assert.throws(()=>source.randomIndex(5),/rng unavailable/);
});
test('each possible sequence of Fisher–Yates choices gives a different permutation of 6 physical cards',()=>{
  const results=new Set();
  function visit(size,prefix){
    if(size===1){
      let step=0;
      const a=shuffleInPlace([0,1,2,3,4,5],limit=>{
        assert.equal(limit,6-step);return prefix[step++];
      });
      results.add(a.join(''));return;
    }
    for(let i=0;i<size;i++)visit(size-1,prefix.concat(i));
  }
  visit(6,[]);assert.equal(results.size,720);
});
test('real game starts and restored party engines never depend on Math.random',t=>{
  t.mock.method(Math,'random',()=>{throw Error('weak randomness')});
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage});
  const saved=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>saved.get(k)}});
  for(const [kind,init,resume] of [['cah',startCah,localCah],['uno',startUno,localUno]]){
    const board=init(seats);
    assert.equal(board.random,secureUnit);
    saved.set('lunaria.'+kind+'.local.v1',JSON.stringify({mode:'local',seats,board}));
    assert.equal(resume().board.random,secureUnit);
  }
  pokerStart(ids);italianPokerStart(ids);nextBJ(createBJ(ids));canastaStart(ids);startBurraco(ids);
  for(const game of ['ramino','scala40','machiavelli'])rummyStart(game,ids);
  for(const game of ['scopa','scopone','sette','briscola','tressette'])startItalian(game,2,4);
  dealPatience('spider');dealPatience('klondike');startTurn(newMatch(starter('it'),1100),0);
});
test('visible deals omit hidden stocks, other hands, reserves, random state and future prompts',()=>{
  const cases=[
    [startBurraco(ids),burracoView],[canastaStart(ids),canastaView],
    ...['scala40','ramino','machiavelli'].map(k=>[rummyStart(k,ids),rummyView])
  ];
  for(const [s,view] of cases)for(const [i,id] of ids.entries()){
    const v=view(s,id);
    assert.deepEqual(v.hand,s.hands[i]);
    for(const k of ['hands','reserves','random','seed','shoe','deck'])assert.ok(!(k in v));
    assert.ok(!Array.isArray(v.stock));
  }
  const poker=pokerStart(ids),short=italianPokerStart(ids),uno=startUno(seats),cah=startCah(seats);
  for(const [i,id] of ids.entries()){
    const p=pokerView(poker,id),d=italianPokerView(short,id),u=viewUno(uno,id),c=viewCah(cah,id);
    for(const v of [p,d,u,c])for(const k of ['stock','deck','random','seed','discard','hands','exchanges','dispute'])assert.ok(!(k in v));
    for(let j=0;j<4;j++)if(j!==i){
      assert.deepEqual(p.players[j].hole,[null,null]);
      assert.deepEqual(d.players[j].cards,[]);
      assert.equal(u.players[j].hand,undefined);
    }
    assert.ok(c.hand.every(x=>cah.players[i].hand.includes(x)));assert.deepEqual(c.entries,[]);
  }
  for(const kind of ['briscola','scopa','tressette','sette','scopone']){
    const s=startItalian(kind,0,4);
    for(let i=0;i<4;i++){
      const v=italianView(s,i);
      assert.deepEqual(v.hand,s.hands[i]);
      assert.ok(!('stock' in v)&&!('hands' in v));
      if(kind==='sette')for(let j=0;j<4;j++)if(j!==i)assert.equal(v.visibleHands[j][0],null);
    }
  }
  const b=createBJ(ids);b.shoe.splice(-10,10,9,10,11,12,8,7,6,5,4,3);
  nextBJ(b);
  const v=viewBJ(b,'p1');assert.equal(v.dealer[1],null);assert.ok(!('shoe' in v));
});
test('Blackjack decides to renew the shoe by count alone at every table size',()=>{
  for(let n=1;n<=8;n++){
    const names=Array.from({length:n},(_,i)=>'p'+i);
    const shoes=[createBJ(names),createBJ(names)];
    for(const [i,t] of shoes.entries()){
      // Same number of cards, maximally different pip totals within six copies per face.
      t.shoe.sort((a,b)=>(i?-1:1)*(a%13-b%13));
      t.shoe=t.shoe.slice(0,100);
      nextBJ(t);
    }
    assert.equal(shoes[0].shoeNo,shoes[1].shoeNo);
  }
});
