import test from 'node:test';
import assert from 'node:assert/strict';
import {burracoBot} from '../app/src/main/assets/www/burraco-bot.mjs';
import {canPlay,makeMeld} from '../app/src/main/assets/www/burraco.mjs';
import {canastaStart,canastaView,canastaBot,canastaMove,legal} from '../app/src/main/assets/www/canasta.mjs';
import {rummyStart,rummyView,rummyBot,rmValidate,rmExtend} from '../app/src/main/assets/www/rummy.mjs';

const cards=s=>s?s.split(' ').map(c=>c==='*'?104:
  'A23456789TJQK'.indexOf(c[0])+13*'cdhs'.indexOf(c[1])+(c[2]?52:0)):[];
function discard(hand,pile,opponents,variant='classic',pairs=false){
  const players=pairs?['a','b','c','d']:['a','b'],you=pairs?3:0;
  const melds=[[],[]],mine=cards(hand);
  melds[1-you%2]=opponents.map(g=>makeMeld(cards(g),variant));
  const counts=players.map(()=>6);counts[you]=mine.length;
  const v={variant,players,you,team:you%2,turn:players[you],phase:'play',hand:mine,
    melds,pile:cards(pile),counts,stockCount:30,pots:[true,true],blocked:null,required:false};
  const before=structuredClone(v),move=burracoBot(v);
  assert.deepEqual(v,before);
  assert.ok(canPlay(v,move));
  assert.equal(move.type,'discard');
  return move.card;
}

test('Burraco protects against a seventh card completed via the public pile, in singles and pairs',()=>{
  for(const variant of ['classic','international'])for(const pairs of [false,true]){
    const hand='9h 7d 8d',nine=cards('9h')[0];
    assert.equal(discard(hand,'8h',[],variant,pairs),nine);
    const enemy=['3h 4h 5h 6h 7h'];
    assert.equal(makeMeld(cards('8h 9h'),variant,makeMeld(cards(enemy[0]),variant)).bonus,200);
    assert.notEqual(discard(hand,'8h',enemy,variant,pairs),nine);
  }
});
test('Burraco prefers giving up a small extension to giving the other team a clean run',()=>{
  const enemy=['3h 4h 5h 6h','5d 6d 7d'];
  for(const pile of ['8h 7h','7h 8h'])assert.equal(discard('9h 8d',pile,enemy),cards('8d')[0]);
});
test('Burraco avoids creating a new set from the pile only where that set is legal',()=>{
  const king=cards('Ks')[0];
  assert.notEqual(discard('Ks 4d 5d','Kc Kd',[],'classic'),king);
  assert.equal(discard('Ks 4d 5d','Kc Kd',[],'international'),king);
});
test('Burraco detects a high ace completing a sequence from two discards',()=>{
  assert.notEqual(discard('As 4d 5d','Qs Ks',[]),cards('As')[0]);
});

// Canasta numbers each pack separately, with two jokers at the end of each pack.
function canasta(pile,tens){
  const s=canastaStart(['a','b']);
  return Object.assign(s,{turn:0,phase:'play',hands:[[9,8],[6,5,4,0]],stock:[23,44,74,7,13,51,21,26],
    reds:[[],[]],pile,original:[],melds:[{},{10:tens}]});
}
test('Canasta evaluates pickup for the other team when only they have opened',()=>{
  const s=canasta([3],[22,35,48]),v=canastaView(s,'a');
  assert.equal(v.frozen,true);assert.equal(v.pileFrozen,false);
  assert.deepEqual(canastaBot(v),{type:'discard',card:8});
  canastaMove(s,'a',{type:'discard',card:9});
  assert.ok(legal(canastaView(s,'b'),{type:'take',groups:[{rank:10,cards:[9]}]}));
});
test('Canasta counts printed ranks, not wilds, to rule out a frozen-pile pickup',()=>{
  const safe=canastaView(canasta([1,3],[22,35,48,63,76,89]),'a');
  assert.equal(safe.pileFrozen,true);
  assert.equal(safe.pile,undefined);
  assert.equal(canastaBot(safe).card,9);
  const unsafe=canastaView(canasta([1,3],[22,35,48,63,14,27]),'a');
  assert.equal(canastaBot(unsafe).card,8);
});
for(const kind of ['ramino','scala40']){
  test(kind+' avoids donating a card that can replace an exposed joker',()=>{
    const s=Object.assign(rummyStart(kind,['a','b']),{turn:0,turns:4,phase:'play',pile:[],
      hands:[cards('Jh 3c 8c'),cards('3s 7d 7c')],table:[cards('Th * Qh')],opened:[true,true]});
    const v=rummyView(s,'a'),m=rummyBot(v);
    assert.ok(rmExtend(v.table[0],cards('Jh'),true));
    assert.equal(rmValidate(v,m),null);
    assert.equal(m.discard,cards('8c')[0]);
  });
  test(kind+' tracks both copies in the discard pile and never consults the next hand',()=>{
    const s=Object.assign(rummyStart(kind,['a','b']),{turn:0,turns:4,phase:'play',
      hands:[cards('Jc Js'),cards('3s 7d 7c')],pile:[],opened:[true,true]});
    assert.equal(rummyBot(rummyView(s,'a')).discard,cards('Jc')[0]);
    s.pile=cards('Qs Qs+ Ts Ts+');
    const v=rummyView(s,'a'),m=rummyBot(v);
    assert.equal(v.pileCount,4);assert.equal(v.top,s.pile.at(-1));
    assert.equal(rmValidate(v,m),null);assert.equal(m.discard,cards('Js')[0]);
    s.hands[1]=cards('Qc Tc 3d');
    assert.deepEqual(rummyBot(rummyView(s,'a')),m);
    v.pile.pop();assert.equal(s.pile.length,4);
  });
}
