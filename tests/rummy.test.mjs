import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rummyStart,rummyView,rummyMove,rummyBot,
  rmValidate,rmMeld,rmExtend,rmOpening
} from '../app/src/main/assets/www/rummy.mjs';

const seats=['a','b'];
const view=(hand,opts={})=>({
  kind:'scala40',hand,you:0,opened:[false,true],phase:'play',
  players:seats,turns:3,top:null,table:[],...opts
});
const commit=(table,discard,take=false)=>({type:'commit',table,discard,take});
const checkCards=s=>{
  const cards=[...s.stock,...s.pile,...s.hands.flat(),...s.table.flat()];
  assert.equal(cards.length,s.kind==='machiavelli'?104:108);
  assert.equal(new Set(cards).size,cards.length);
};

for(const kind of ['ramino','scala40','machiavelli']){
  test(kind+' deals distinct physical cards and hides the other hands',()=>{
    const s=rummyStart(kind,seats),v=rummyView(s,'a');
    checkCards(s);
    assert.deepEqual(v.counts,kind==='ramino'?[10,10]:[13,13]);
    assert.deepEqual(v.hand,s.hands[0]);
    assert.equal('hands' in v,false);
    assert.equal(typeof v.stock,'number');
    assert.equal(v.top===null,kind==='machiavelli');
    v.hand.pop();
    assert.equal(s.hands[0].length,v.counts[0]);
    assert.throws(()=>rummyMove(s,seats[1-s.turn],{type:'draw'}));
    assert.throws(()=>rummyView(s,'x'));
    const next=rummyStart(kind,seats,s);
    assert.equal(next.first,1-s.first);
    assert.equal(next.number,2);
  });
  test(kind+' bot moves conserve every card from deal to result',()=>{
    for(let n=2;n<=4;n++){
      const s=rummyStart(kind,['a','b','c','d'].slice(0,n));
      for(let i=0;!s.result&&i<1000;i++){
        const id=s.players[s.turn],v=rummyView(s,id),move=rummyBot(v);
        if(move.type==='commit')assert.equal(rmValidate(v,move),null);
        rummyMove(s,id,move);
        checkCards(s);
      }
      assert.equal(s.phase,'end');
      assert.ok(s.matchDone);
      assert.throws(()=>rummyMove(s,s.players[s.turn],{type:'draw'}));
    }
  });
}

test('runs allow low or high aces but not a wraparound, repeated suit or duplicate physical card',()=>{
  assert.equal(rmMeld([0,1,2]).value,6);
  assert.equal(rmMeld([11,12,0]).value,31);
  assert.equal(rmMeld([12,0,1]),null);
  assert.equal(rmMeld([0,13,26]).value,33);
  for(const g of [[0,52,13],[0,0,13],[0,1,15],[104,105,6]])assert.equal(rmMeld(g),null);
});
test('a full run has a single natural ace and a joker at the opposite end',()=>{
  const suit=Array.from({length:13},(_,i)=>i);
  assert.equal(rmMeld([...suit,52]),null);
  assert.equal(rmMeld([...suit,104]).value,96);
  assert.equal(rmMeld([104,...suit]).as,1);
  assert.equal(rmMeld([...suit,104]).as,14);
  assert.equal(rmExtend([4,104,6],suit.filter(x=>x!==4&&x!==6)),null);
});
test('Scala 40 requires at least forty points from new melds, including a picked discard',()=>{
  const thirtyNine=[[5,6,7],[18,31,44]],forty=[[9,22,35,48]];
  const v=view([...thirtyNine.flat(),...forty.flat(),11,12]);
  assert.equal(rmOpening(v,thirtyNine),39);
  assert.equal(rmValidate(v,commit(thirtyNine,11)),'rmForty');
  assert.equal(rmValidate(v,commit(forty,11)),null);
  const draw=view([9,22,35,11,12],{phase:'draw',top:48});
  assert.equal(rmValidate(draw,commit(forty,11,true)),null);
  assert.equal(rmValidate({...draw,hand:v.hand,top:4},commit(forty,11,true)),'rmPickup');
  assert.equal(rmValidate({...draw,opened:[true,true]},commit([],11,true)),'rmPickup');
});
test('before opening, a playable discard is blocked when another choice exists',()=>{
  const v=view([5,23],{table:[[2,3,4]]});
  assert.equal(rmValidate(v,commit(v.table,5)),'rmDiscardLocked');
  assert.equal(rmValidate(v,commit(v.table,23)),null);
  assert.equal(rmValidate({...v,hand:[1,5]},commit(v.table,5)),null);
  assert.equal(rmValidate({...v,opened:[true,true]},commit(v.table,5)),null);
  assert.equal(rummyBot(v).discard,23);
});
test('an exchanged joker is pinned, cannot be kept and does not count towards opening',()=>{
  const old=[4,104,6],next=[4,5,6];
  assert.deepEqual(rmExtend(old,[5],true),next);
  assert.equal(rmExtend(old,[7],true),null);
  const v=view([5,8,21,11,0,13,26],{table:[old],opened:[true,true]});
  assert.equal(rmValidate(v,commit([next],11)),'rmJoker');
  const played=[next,[8,21,104],[0,13,26]];
  assert.equal(rmValidate(v,commit(played,11)),null);
  assert.equal(rmOpening(v,played),33);
  assert.equal(rmValidate({...v,opened:[false,true]},commit(played,11)),'rmForty');
});
test('Scala 40 closure needs a natural discard after the first round',()=>{
  const table=[[9,22,35,48]],v=view([...table[0],11]);
  assert.equal(rmValidate({...v,turns:1},commit(table,11)),'rmClosing');
  assert.equal(rmValidate(view([...table[0],104]),commit(table,104)),'rmClosing');
  assert.equal(rmValidate(v,commit(table,11)),null);
  assert.equal(rmValidate(v,commit(table,9)),'brKeep');
});
test('Ramino draw cannot be repeated and a picked card cannot be discarded immediately',()=>{
  const s=rummyStart('ramino',seats),id=seats[s.turn],v=rummyView(s,id);
  assert.equal(rmValidate(v,commit([],v.top,true)),'brBlocked');
  rummyMove(s,id,{type:'draw'});
  assert.throws(()=>rummyMove(s,id,{type:'draw'}));
  rummyMove(s,id,commit([],v.hand[0]));
  assert.equal(s.pile.at(-1),v.hand[0]);
  checkCards(s);
});
test('Machiavelli can split runs but cannot return any original table card to a hand',()=>{
  const s=rummyStart('machiavelli',seats);
  Object.assign(s,{turn:0,table:[[0,1,2,3,4,5,6]],hands:[[16,29],[12,17,45]]});
  const v=rummyView(s,'a');
  assert.equal(rmValidate(v,commit(v.table)),'rmNeed');
  assert.equal(rmValidate(v,commit([[0,1,2],[4,5,6]])),'brInvalid');
  assert.equal(rmValidate(v,commit([[0,1,2,3],[4,5,6],[3,16,29]])),'brInvalid');
  const split=[[0,1,2],[4,5,6],[3,16,29]];
  rummyMove(s,'a',commit(split));
  assert.equal(s.result.winner,'a');
  assert.deepEqual(s.result.points,[0,3]);
});
test('Machiavelli stalemate requires everyone to pass with no stock left',()=>{
  const s=rummyStart('machiavelli',seats);
  s.stock=[];
  rummyMove(s,seats[s.turn],{type:'draw'});
  assert.equal(s.result,null);
  rummyMove(s,seats[s.turn],{type:'draw'});
  assert.equal(s.result.winner,null);
});
